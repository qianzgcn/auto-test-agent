"""生成 + 运行的编排（agentic 探测驱动 + 保存脚本直跑）。

两种模式，由 ``run_pipeline`` 按用例状态自动判定：
- **生成模式**（``_do_generate_pipeline``）：explore → plan → 逐步探测 → 拼装 → run。
  生成成功后把脚本保存到 ``saved/case-{id}.spec.ts``，并置 ``need_generate=False``
  （脚本有了 → 默认下次不再生成）。记录 generate_duration_ms 与 run_duration_ms。
- **保存模式**（``_do_saved_run``）：``need_generate=False`` 且有保存脚本时，直接跑保存脚本，
  跳过 LLM，秒级完成。source=saved，仅记 run_duration_ms。

判定：``not need_generate and saved_script_path`` → 保存模式；否则生成模式。
``regenerate`` 端点用 ``force_generate=True`` 强制生成模式（刷新脚本，置 need_generate=False）。
"""
from __future__ import annotations

import logging
import time
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlparse

from sqlalchemy.orm import Session

from ..agents import locator_agent, planner, test_assembler
from ..config import settings
from ..core.exceptions import (
    AgentError,
    ExplorationError,
    GenerationError,
    NotFoundError,
)
from ..db.models import Run, TestCase
from ..db.session import SessionLocal
from ..playwright.session import BrowserSession
from ..runner import executor, reporter
from ..runner.reporter import RunResult
from ..schemas.plan import Plan
from ..schemas.run import RunSource, RunStatus
from .case_service import get_case, saved_script_abspath

logger = logging.getLogger(__name__)


def create_run(db: Session, case_id: int) -> Run:
    """创建一条 pending 的 run 记录（先校验用例存在）。"""
    get_case(db, case_id)
    run = Run(test_case_id=case_id, status=RunStatus.PENDING)
    db.add(run)
    db.commit()
    db.refresh(run)
    return run


def get_run(db: Session, run_id: int) -> Run:
    run = db.get(Run, run_id)
    if run is None:
        raise NotFoundError(f"运行 {run_id} 不存在")
    return run


def run_pipeline(run_id: int, case_id: int, *, force_generate: bool = False) -> None:
    """后台执行。有保存脚本且不需生成 → 保存直跑；否则生成。force_generate 强制生成。"""
    with SessionLocal() as db:
        run = db.get(Run, run_id)
        case = db.get(TestCase, case_id)
        if run is None or case is None:
            logger.error("run %s / case %s 不存在，放弃", run_id, case_id)
            return
        try:
            if (
                not case.need_generate
                and case.saved_script_path
                and not force_generate
            ):
                _do_saved_run(db, run, case)
            else:
                _do_generate_pipeline(db, run, case)
        except AgentError as e:
            _mark_error(db, run, str(e))
        except Exception as e:
            logger.exception("pipeline 未预期错误")
            _mark_error(db, run, f"未预期错误: {e}")


# --------------------------------------------------------------------------- #
# 保存模式：直接跑保存的脚本
# --------------------------------------------------------------------------- #

def _do_saved_run(db: Session, run: Run, case: TestCase) -> None:
    run.source = RunSource.SAVED
    script_path = saved_script_abspath(case)
    if not script_path.exists():
        raise GenerationError(f"保存的脚本不存在: {script_path}")
    run.script_path = case.saved_script_path
    db.commit()

    t0 = time.monotonic()
    _set_status(db, run, RunStatus.RUNNING)
    proc = executor.run_spec(script_path)
    run.run_duration_ms = int((time.monotonic() - t0) * 1000)
    _apply_result(db, run, _resolve_result(proc))


# --------------------------------------------------------------------------- #
# 生成模式：agentic 探测驱动
# --------------------------------------------------------------------------- #

def _do_generate_pipeline(db: Session, run: Run, case: TestCase) -> None:
    run.source = RunSource.GENERATED
    db.commit()

    target_url = case.project.base_url
    goto_path = _to_goto_path(target_url)
    collected: list[str] = []
    gen_t0 = time.monotonic()  # 探索 + 规划 + 生成 阶段计时起点

    with BrowserSession() as session:
        # 1. 打开页面 + 初始快照
        _set_status(db, run, RunStatus.EXPLORING)
        open_result = session.open(target_url)
        initial_snapshot = open_result.snapshot_yaml or session.snapshot()
        if not initial_snapshot:
            raise ExplorationError("未拿到页面 accessibility 快照")

        # 2. 规划步骤
        _set_status(db, run, RunStatus.PLANNING)
        plan: Plan = planner.plan_steps(
            target_url, case.natural_language, initial_snapshot
        )

        # 3. agentic 逐步探测执行
        _set_status(db, run, RunStatus.GENERATING)
        decisions_log: list[dict] = []
        for idx, step in enumerate(plan.steps, 1):
            snap = session.snapshot()
            decision = locator_agent.decide(step, snap)
            decisions_log.append(
                {"step": idx, "intent": step.intent, "decision": decision.model_dump()}
            )
            if decision.kind == "interact":
                try:
                    result = session.action(step.action, decision.ref, step.value)
                except ExplorationError as e:
                    raise GenerationError(f"步骤 {idx}「{step.intent}」执行失败: {e}") from e
                if not result.ts_code:
                    raise GenerationError(
                        f"步骤 {idx}「{step.intent}」未生成代码（ref={decision.ref} 可能无效）"
                    )
                collected.append(result.ts_code)
            elif decision.kind == "assert":
                collected.append(test_assembler.assert_line(decision))
            # skip：跳过该步

        run.steps_plan = {"plan": plan.model_dump(), "decisions": decisions_log}
        db.commit()

    # 生成阶段耗时（探索+规划+生成）
    run.generate_duration_ms = int((time.monotonic() - gen_t0) * 1000)
    db.commit()

    # 4. 拼装脚本（session 已关闭）
    script = test_assembler.assemble(case.name, goto_path, collected)

    # 5. 写本次运行脚本
    script_path = _write_script(run.id, script)
    run.script_path = _relpath(script_path)
    db.commit()

    # 6. 保存脚本（生成即存）+ 置 need_generate=False
    _refresh_saved_script(db, case, script)

    # 7. 运行
    run_t0 = time.monotonic()
    _set_status(db, run, RunStatus.RUNNING)
    proc = executor.run_spec(script_path)
    run.run_duration_ms = int((time.monotonic() - run_t0) * 1000)
    _apply_result(db, run, _resolve_result(proc))


def _apply_result(db: Session, run: Run, result: RunResult) -> None:
    """把执行结果落到 run 记录。"""
    run.passed = result.passed
    run.error = result.error
    run.trace_path = result.trace_path
    run.screenshot_path = result.screenshot_path
    run.status = RunStatus.PASSED if result.passed else RunStatus.FAILED
    run.finished_at = datetime.now(UTC)
    db.commit()


def _refresh_saved_script(db: Session, case: TestCase, script: str) -> None:
    """把最新生成的脚本保存到 saved/case-{id}.spec.ts，并置 need_generate=False。"""
    saved_dir = settings.generated_dir / "saved"
    saved_dir.mkdir(parents=True, exist_ok=True)
    path = saved_dir / f"case-{case.id}.spec.ts"
    path.write_text(script + "\n", encoding="utf-8")
    case.saved_script_path = _relpath(path)
    case.saved_at = datetime.now(UTC)
    case.need_generate = False  # 脚本已存，默认下次不再生成
    db.commit()


def _resolve_result(proc: object) -> RunResult:
    """优先解析 results.json；若未生成（脚本错误等）则用进程输出。"""
    results_path = settings.test_runner_dir / "results.json"
    if results_path.exists():
        return reporter.parse_results(results_path)
    return RunResult(
        passed=False,
        error=(getattr(proc, "stderr", "") or getattr(proc, "stdout", ""))[:2000],
    )


def _to_goto_path(url: str) -> str:
    """从绝对 url 取相对 baseURL 的路径（含 hash），如 /todomvc/#/。"""
    p = urlparse(url)
    path = p.path or "/"
    if p.fragment:
        path = f"{path}#{p.fragment}"
    return path


def _write_script(run_id: int, script: str) -> Path:
    settings.generated_dir.mkdir(parents=True, exist_ok=True)
    path = settings.generated_dir / f"run-{run_id}.spec.ts"
    path.write_text(script + "\n", encoding="utf-8")
    return path


def _set_status(db: Session, run: Run, status: str) -> None:
    run.status = status
    db.commit()


def _mark_error(db: Session, run: Run, message: str) -> None:
    run.status = RunStatus.ERROR
    run.error = message[:2000]
    run.finished_at = datetime.now(UTC)
    db.commit()


def _relpath(path: Path) -> str:
    repo_root = settings.test_runner_dir.parent
    try:
        return str(path.relative_to(repo_root))
    except ValueError:
        return str(path)
