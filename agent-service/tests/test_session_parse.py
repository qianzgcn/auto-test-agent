"""session 模块 TS 代码提取 + 输出解析的单测（不启动浏览器）。"""
from __future__ import annotations

from automation_agent.playwright.session import BrowserSession, extract_ts_code


def test_extract_ts_code_fill():
    output = (
        "### Ran Playwright code\n"
        "```js\n"
        "await page.getByRole('textbox', { name: 'Email' }).fill('a@b.com');\n"
        "```\n"
        "### Page\n- Page URL: https://x.com\n"
    )
    code = extract_ts_code(output)
    assert "getByRole('textbox'" in code
    assert "fill('a@b.com')" in code


def test_extract_ts_code_multi_line():
    """fill --submit 会输出 fill + press 两行，应整段提取。"""
    output = (
        "### Ran Playwright code\n"
        "```js\n"
        "await page.getByRole('textbox', { name: 'x' }).fill('Buy milk');\n"
        "await page.getByRole('textbox', { name: 'x' }).press('Enter');\n"
        "```\n"
    )
    code = extract_ts_code(output)
    assert "fill('Buy milk')" in code
    assert "press('Enter')" in code


def test_extract_ts_code_none():
    assert extract_ts_code("没有代码块") == ""


def test_parse_action_result_url_and_snapshot():
    output = (
        "### Ran Playwright code\n"
        "```js\nawait page.goto('https://demo.playwright.dev/todomvc');\n```\n"
        "### Page\n"
        "- Page URL: https://demo.playwright.dev/todomvc/#/\n"
        "- Page Title: React • TodoMVC\n"
        "### Snapshot\n- [Snapshot](.playwright-cli/x.yml)\n"
    )
    session = BrowserSession()
    r = session._parse(output)
    assert r.ts_code.startswith("await page.goto")
    assert r.url == "https://demo.playwright.dev/todomvc/#/"
    assert r.snapshot_path is not None
    assert r.snapshot_path.name == "x.yml"
