"""用例的请求/响应 DTO。

CaseOut 额外携带最近一次运行的聚合字段（状态/耗时/时间），供表格直接展示，
前端不必再逐条拉取历史。聚合字段无对应列，由 service 层从 case.runs[0] 组装。
"""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class CaseCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200, description="用例名")
    natural_language: str = Field(..., min_length=1, description="自然语言用例描述")
    group_id: int | None = Field(None, description="所属分组，可空")


class CaseUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=200)
    natural_language: str | None = Field(None, min_length=1)
    group_id: int | None = None
    need_generate: bool | None = Field(None, description="True=下次运行强制重新生成")


class CaseOut(BaseModel):
    id: int
    project_id: int
    group_id: int | None
    group_name: str | None
    name: str
    natural_language: str
    need_generate: bool
    saved_script_path: str | None
    saved_at: datetime | None
    created_at: datetime
    updated_at: datetime
    # 最近一次运行的聚合（无运行则为 None）
    last_run_status: str | None = None
    last_run_at: datetime | None = None
    last_generate_duration_ms: int | None = None
    last_run_duration_ms: int | None = None
