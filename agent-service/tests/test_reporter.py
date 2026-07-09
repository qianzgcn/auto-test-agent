"""reporter 解析逻辑的单测（纯函数，无外部依赖）。"""
from __future__ import annotations

import json

from automation_agent.runner.reporter import parse_results


def _write(tmp_path, data):
    p = tmp_path / "results.json"
    p.write_text(json.dumps(data), encoding="utf-8")
    return p


def test_parse_passed(tmp_path):
    data = {
        "stats": {"expected": 1, "unexpected": 0, "flaky": 0},
        "suites": [{"specs": [{"tests": [{"results": [{"status": "passed"}]}]}]}],
        "errors": [],
    }
    result = parse_results(_write(tmp_path, data))
    assert result.passed is True
    assert result.error is None
    assert result.trace_path is None


def test_parse_failed_with_trace_and_screenshot(tmp_path):
    data = {
        "stats": {"expected": 0, "unexpected": 1, "flaky": 0},
        "suites": [
            {
                "specs": [
                    {
                        "tests": [
                            {
                                "results": [
                                    {
                                        "status": "failed",
                                        "error": {"message": "元素找不到"},
                                        "attachments": [
                                            {"name": "trace", "path": "a/trace.zip"},
                                            {"name": "screenshot", "path": "b/shot.png"},
                                        ],
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        ],
        "errors": [],
    }
    result = parse_results(_write(tmp_path, data))
    assert result.passed is False
    assert "元素找不到" in result.error
    assert result.trace_path == "a/trace.zip"
    assert result.screenshot_path == "b/shot.png"


def test_parse_nested_suites(tmp_path):
    """suite 可嵌套，递归遍历应能取到内层 result。"""
    data = {
        "stats": {"expected": 0, "unexpected": 1, "flaky": 0},
        "suites": [
            {
                "suites": [
                    {
                        "specs": [
                            {"tests": [{"results": [{"status": "timedOut"}]}]}
                        ]
                    }
                ]
            }
        ],
        "errors": [],
    }
    result = parse_results(_write(tmp_path, data))
    assert result.passed is False


def test_parse_global_errors(tmp_path):
    """顶层 errors（如编译失败）也要收集。"""
    data = {
        "stats": {"expected": 0, "unexpected": 0, "flaky": 0},
        "suites": [],
        "errors": [{"message": "No tests found"}],
    }
    result = parse_results(_write(tmp_path, data))
    assert result.passed is False  # expected=0
    assert "No tests found" in result.error
