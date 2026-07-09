"""playwright-cli 会话封装：驱动真实浏览器，逐步操作并收集生成的 TS 代码。

核心机制（已实测验证）：playwright-cli 每次交互动作都会输出对应的 Playwright
TypeScript 代码，且用 ref 操作时会**自动生成消歧的语义 locator**（如多条同名
checkbox 会输出 ``getByRole('listitem').filter({ hasText: '...' }).getByLabel(...)``）。
因此 agentic 流程只需每步选对 ref，收集它输出的代码即可——每个 locator 都经真实定位验证。

一个 BrowserSession = 一次 ``open`` 到 ``close`` 的常驻会话；期间多次 snapshot/action。
"""
from __future__ import annotations

import re
import subprocess
from dataclasses import dataclass
from pathlib import Path

from ..config import settings
from ..core.exceptions import ExplorationError

CLI_BIN = settings.test_runner_dir / "node_modules" / ".bin" / "playwright-cli"

# 匹配 "### Ran Playwright code\n```js\n...\n```" 代码块
_TS_RE = re.compile(
    r"### Ran Playwright code\s*\n```(?:js|javascript|ts|typescript)?\s*\n(.*?)```",
    re.DOTALL,
)
_SNAPSHOT_LINK_RE = re.compile(r"\[Snapshot\]\(([^)]+)\)")
_SNAPSHOT_INLINE_RE = re.compile(r"### Snapshot\s*\n```(?:yaml)?\n(.*?)```", re.DOTALL)


@dataclass
class ActionResult:
    """一次动作的解析结果。ts_code 是收集进测试脚本的那段代码。"""

    ts_code: str = ""
    raw_output: str = ""
    url: str = ""
    snapshot_path: Path | None = None
    inline_snapshot: str = ""

    @property
    def snapshot_yaml(self) -> str:
        if self.inline_snapshot:
            return self.inline_snapshot
        if self.snapshot_path and self.snapshot_path.exists():
            return self.snapshot_path.read_text(encoding="utf-8")
        return ""


def extract_ts_code(output: str) -> str:
    """从 playwright-cli 输出中提取第一段 Ran Playwright 代码块。"""
    m = _TS_RE.search(output)
    return m.group(1).strip() if m else ""


class BrowserSession:
    """一次 playwright-cli 会话：open → 多次 snapshot/action → close。

    用法：
        with BrowserSession() as s:
            s.open(url)
            snap = s.snapshot()
            r = s.action("fill", ref, "Buy milk")
            collected.append(r.ts_code)
    """

    def __init__(self, browser: str | None = None):
        self.browser = browser or settings.playwright_browser
        self._opened = False

    def __enter__(self) -> "BrowserSession":
        return self

    def __exit__(self, *exc) -> None:
        self.close()

    # ---- 底层 ----
    def _run(self, args: list[str], timeout: int = 90) -> str:
        if not CLI_BIN.exists():
            raise ExplorationError(
                f"找不到 playwright-cli（{CLI_BIN}），请先在 test-runner/ 下 npm install"
            )
        proc = subprocess.run(
            [str(CLI_BIN), *args],
            capture_output=True,
            text=True,
            timeout=timeout,
            cwd=str(settings.test_runner_dir),
        )
        if proc.returncode != 0:
            raise ExplorationError(
                f"playwright-cli {' '.join(args)} 失败 (rc={proc.returncode})；"
                f"stderr: {proc.stderr[:400]}"
            )
        return proc.stdout

    def _parse(self, output: str) -> ActionResult:
        r = ActionResult(raw_output=output, ts_code=extract_ts_code(output))
        if m := re.search(r"Page URL:\s*(.+)", output):
            r.url = m.group(1).strip()
        if m := _SNAPSHOT_LINK_RE.search(output):
            r.snapshot_path = (settings.test_runner_dir / m.group(1).strip()).resolve()
        elif m := _SNAPSHOT_INLINE_RE.search(output, re.DOTALL):
            r.inline_snapshot = m.group(1)
        return r

    # ---- 会话生命周期 ----
    def open(self, url: str) -> ActionResult:
        """打开浏览器并导航到 url。先 kill-all 防止残留 daemon。"""
        try:
            self._run(["kill-all"], timeout=30)
        except ExplorationError:
            pass
        r = self._parse(self._run(["open", "--browser", self.browser, url]))
        self._opened = True
        return r

    def close(self) -> None:
        if self._opened:
            try:
                self._run(["close"], timeout=60)
            except ExplorationError:
                pass
            self._opened = False

    # ---- 探查 ----
    def snapshot(self) -> str:
        """返回当前页面 accessibility 快照（YAML 文本）。"""
        return self._run(["--raw", "snapshot"])

    def generate_locator(self, ref: str) -> str:
        """为 ref 生成 Playwright locator 表达式（--raw 纯文本）。"""
        return self._run(["--raw", "generate-locator", ref]).strip()

    def eval_element(self, ref: str, expr: str = "el => el.textContent") -> str:
        """在元素上执行 JS 表达式，返回结果（去掉首尾引号）。"""
        out = self._run(["--raw", "eval", expr, ref]).strip()
        return out.strip('"')

    # ---- 交互 ----
    def action(self, action: str, ref: str = "", value: str = "") -> ActionResult:
        """执行一个交互动作，返回含 ts_code 的结果。

        - fill: 用 --submit 自动回车提交（todomvc 等回车提交场景）
        - click/dblclick/check/uncheck/hover: 仅 ref
        - select: ref + value
        - press: 全局按键（value 为键名，如 Enter）
        """
        if action == "fill":
            args = ["fill", ref, value, "--submit"]
        elif action in ("click", "dblclick", "check", "uncheck", "hover"):
            args = [action, ref]
        elif action == "select":
            args = ["select", ref, value]
        elif action == "press":
            args = ["press", value]
        else:
            args = [action] + ([ref] if ref else []) + ([value] if value else [])
        return self._parse(self._run(args))
