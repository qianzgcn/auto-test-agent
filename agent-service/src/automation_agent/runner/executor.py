"""测试执行：subprocess 调用 npx playwright test 跑生成的脚本。

不传 --reporter，沿用 test-runner/playwright.config.ts 的配置
（json → results.json + list），trace/screenshot/baseURL 等都由 config 控制。

playwright test 即使有用例失败也会返回 rc=1，这不代表执行器崩溃，
因此不按 returncode 抛异常，交由 reporter 解析 results.json 判断。
"""
from __future__ import annotations

import subprocess
from pathlib import Path

from ..config import settings
from ..core.exceptions import RunnerError

# 单个 spec 的执行超时（秒）。todomvc 很快，留足余量应对首次启动。
_TIMEOUT = 600


def run_spec(script_path: Path) -> subprocess.CompletedProcess:
    """跑单个 spec，返回完成结果（含 stdout/stderr/returncode）。"""
    if not script_path.exists():
        raise RunnerError(f"脚本不存在: {script_path}")

    cmd = ["npx", "playwright", "test", str(script_path)]
    try:
        return subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            cwd=str(settings.test_runner_dir),
            timeout=_TIMEOUT,
        )
    except subprocess.TimeoutExpired as e:
        raise RunnerError(f"测试执行超时（{_TIMEOUT}s）") from e
