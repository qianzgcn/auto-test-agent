"""生成 + 运行的编排（agentic 探测驱动 + 固化脚本直跑）。

两种模式，由 ``run_pipeline`` 按用例固化状态自动判定：
- **生成模式**（``_do_generate_pipeline``）：explore → plan → 逐步探测 → 拼装 → run。
  生成成功后自动把脚本刷新到「固化位」（``case.pinned_script_path``），供日后固化用。
- **固化模式**（``_do_pinned_run``）：用例已固化时直接跑固化脚本，跳过 LLM，秒级完成。

``regenerate`` 端点用 ``force_generate=True`` 强制走生成模式（即使已固化），刷新固化脚本。
"""
from __future__ import annotations

import logging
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
from .case_service import get_case, pinned_script_abspath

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
    """后台执行。pinned 用例走固化直跑，否则生成；force_generate 强制生成。"""
    with SessionLocal() as db:
        run = db.get(Run, run_id)
        case = db.get(TestCase, case_id)
        if run is None or case is None:
            logger.error("run %s / case %s 不存在，放弃", run_id, case_id)
            return
        try:
            if case.pinned and case.pinned_script_path and not force_generate:
                _do_pinned_run(db, run, case)
            else:
                _do_generate_pipeline(db, run, case)
        except AgentError as e:
            _mark_error(db, run, str(e))
        except Exception as e:
            logger.exception("pipeline 未预期错误")
            _mark_error(db, run, f"未预期错误: {e}")


# --------------------------------------------------------------------------- #
# 固化模式：直接跑固化脚本
# --------------------------------------------------------------------------- #

def _do_pinned_run(db: Session, run: Run, case: TestCase) -> None:
    run.source = RunSource.PINNED
    script_path = pinned_script_abspath(case)
    if not script_path.exists():
        raise GenerationError(f"固化脚本不存在: {script_path}")
    run.script_path = case.pinned_script_path
    db.commit()

    _set_status(db, run, RunStatus.RUNNING)
    proc = executor.run_spec(script_path)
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

    # 4. 拼装脚本（session 已关闭）
    script = test_assembler.assemble(case.name, goto_path, collected)

    # 5. 写本次运行脚本
    script_path = _write_script(run.id, script)
    run.script_path = _relpath(script_path)
    db.commit()

    # 6. 刷新「最新脚本」到固化位（生成即存，不改变 pinned 状态）
    _refresh_pinned_script(db, case, script)

    # 7. 运行
    _set_status(db, run, RunStatus.RUNNING)
    proc = executor.run_spec(script_path)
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


def _refresh_pinned_script(db: Session, case: TestCase, script: str) -> None:
    """把最新生成的脚本写到固化位（generated/pinned/case-{id}.spec.ts）。"""
    pinned_dir = settings.generated_dir / "pinned"
    pinned_dir.mkdir(parents=True, exist_ok=True)
    path = pinned_dir / f"case-{case.id}.spec.ts"
    path.write_text(script + "\n", encoding="utf-8")
    case.pinned_script_path = _relpath(path)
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
