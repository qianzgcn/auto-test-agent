"""用例的请求/响应 DTO。

注意：被测页面地址（base_url）已上移到 Project，用例不再单独持有 target_url。
"""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CaseCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200, description="用例名")
    natural_language: str = Field(..., min_length=1, description="自然语言用例描述")


class CaseUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=200)
    natural_language: str | None = Field(None, min_length=1)


class CaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    name: str
    natural_language: str
    pinned: bool
    pinned_script_path: str | None
    pinned_at: datetime | None
    created_at: datetime
    updated_at: datetime
