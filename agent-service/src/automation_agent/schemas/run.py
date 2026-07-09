"""运行（生成+执行）相关的 DTO 与状态常量。"""
from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class RunStatus:
    """run 的状态枚举（字符串常量）。

    流转：pending → exploring → planning → generating → running → passed/failed/error
    """

    PENDING = "pending"
    EXPLORING = "exploring"
    PLANNING = "planning"
    GENERATING = "generating"
    RUNNING = "running"
    PASSED = "passed"
    FAILED = "failed"
    ERROR = "error"


class RunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    test_case_id: int
    status: str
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
