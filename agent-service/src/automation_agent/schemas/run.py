"""运行（生成+执行 / 保存脚本直跑）相关的 DTO 与状态常量。"""
from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class RunStatus:
    """run 的状态枚举（字符串常量）。

    生成模式：pending → exploring → planning → generating → running → passed/failed/error
    保存模式：pending → running → passed/failed/error
    """

    PENDING = "pending"
    EXPLORING = "exploring"
    PLANNING = "planning"
    GENERATING = "generating"
    RUNNING = "running"
    PASSED = "passed"
    FAILED = "failed"
    ERROR = "error"


class RunSource:
    """run 的来源。"""

    GENERATED = "generated"  # 走 AI agentic 生成
    SAVED = "saved"  # 直接跑保存的脚本


class RunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    test_case_id: int
    status: str
    source: str
    generate_duration_ms: int | None = None
    run_duration_ms: int | None = None
    steps_plan: Any | None = None
    script_path: str | None = None
    passed: bool | None = None
    error: str | None = None
    trace_path: str | None = None
    screenshot_path: str | None = None
    started_at: datetime
    finished_at: datetime | None = None


class RunCreated(BaseModel):
    run_id: int
    status: str
    message: str = "已提交，后台生成与运行中"
