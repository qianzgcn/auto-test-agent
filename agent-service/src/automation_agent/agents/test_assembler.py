"""把收集的 TS 代码 + 断言拼装成完整 .spec.ts。"""
from __future__ import annotations

from ..schemas.plan import StepDecision


def assemble(test_name: str, goto_path: str, lines: list[str]) -> str:
    """拼装测试脚本。

    lines: 已收集的 TS 语句列表（每条可能多行，如 fill --submit 的 fill+press）。
    """
    body = "\n".join(
        f"  {sub}" if sub else sub for line in lines for sub in line.splitlines()
    )
    return (
        "import { test, expect } from '@playwright/test';\n\n"
        f"test('{_escape(test_name)}', async ({{ page }}) => {{\n"
        f"  await page.goto('{goto_path}');\n"
        f"{body}\n"
        "});\n"
    )


def assert_line(decision: StepDecision) -> str:
    """根据 StepDecision 生成一条 expect 断言语句。"""
    locator = decision.locator
    matcher = decision.matcher or "toBeVisible"
    if matcher == "toBeVisible":
        return f"await expect(page.{locator}).toBeVisible();"
    if matcher == "toBeChecked":
        return f"await expect(page.{locator}).toBeChecked();"
    if matcher == "toHaveText":
        return f"await expect(page.{locator}).toHaveText('{_escape(decision.expected)}');"
    if matcher == "toHaveClass":
        return f"await expect(page.{locator}).toHaveClass({decision.expected});"
    return f"await expect(page.{locator}).{matcher}();"


def _escape(s: str) -> str:
    return s.replace("\\", "\\\\").replace("'", "\\'")
