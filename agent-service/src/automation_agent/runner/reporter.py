"""解析 Playwright JSON reporter 输出，提取结果、错误、trace、截图。

results.json 顶层结构：{config, suites, errors, stats}
- stats.unexpected / flaky 为 0 且 expected>0 → 整体通过；
- 单个 result 的 status 非 passed/skipped 时收集其 error；
- trace/screenshot 在 result.attachments 里（name='trace'/'screenshot'）。

suite 树可嵌套（suite.suites），故递归遍历。
"""
from __future__ import annotations

import json
from pathlib import Path

from pydantic import BaseModel


class RunResult(BaseModel):
    """一次执行的解析结果。"""

    passed: bool
    error: str | None = None
    trace_path: str | None = None
    screenshot_path: str | None = None


def parse_results(results_path: Path) -> RunResult:
    """解析 results.json，返回结构化结果。"""
    data = json.loads(results_path.read_text(encoding="utf-8"))

    stats = data.get("stats") or {}
    unexpected = stats.get("unexpected", 0) or 0
    expected = stats.get("expected", 0) or 0
    flaky = stats.get("flaky", 0) or 0
    passed = unexpected == 0 and flaky == 0 and expected > 0

    errors: list[str] = []
    trace_path: str | None = None
    screenshot_path: str | None = None

    for suite in data.get("suites", []) or []:
        for result in _iter_results(suite):
            status = result.get("status", "")
            if status not in ("passed", "skipped"):
                err = result.get("error")
                if err:
                    errors.append(_clean_error(err))
            for att in result.get("attachments", []) or []:
                name = att.get("name", "")
                path = att.get("path")
                if not path:
                    continue
                if name == "trace" and not trace_path:
                    trace_path = path
                elif name == "screenshot" and not screenshot_path:
                    screenshot_path = path

    # 顶层 errors：编译错误、setup 失败等全局问题
    for e in data.get("errors", []) or []:
        msg = e.get("message") if isinstance(e, dict) else str(e)
        if msg:
            errors.append(msg)

    return RunResult(
        passed=passed,
        error="\n".join(errors)[:2000] or None,
        trace_path=trace_path,
        screenshot_path=screenshot_path,
    )


def _iter_results(suite: dict):
    """递归产出 suite 树里所有 test result（suite 可嵌套 suite）。"""
    for sub in suite.get("suites", []) or []:
        yield from _iter_results(sub)
    for spec in suite.get("specs", []) or []:
        for test in spec.get("tests", []) or []:
            for r in test.get("results", []) or []:
                yield r


def _clean_error(err: object) -> str:
    if isinstance(err, dict):
        return (err.get("message") or str(err))[:500]
    return str(err)[:500]
