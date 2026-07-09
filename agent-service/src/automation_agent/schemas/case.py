"""用例的请求/响应 DTO。"""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CaseCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200, description="用例名")
    natural_language: str = Field(..., min_length=1, description="自然语言用例描述")
    target_url: str | None = Field(None, description="目标页面，留空用默认 todomvc")


class CaseUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=200)
    natural_language: str | None = Field(None, min_length=1)
    target_url: str | None = None


class CaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    natural_language: str
    target_url: str
    created_at: datetime
    updated_at: datetime
