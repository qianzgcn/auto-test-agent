"""数据库模型。

TestCase (1) ──< (N) Run：一条用例可多次生成运行。
"""
from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


def _now() -> datetime:
    return datetime.now(UTC)


class TestCase(Base):
    """测试用例：核心输入是自然语言描述。"""

    __tablename__ = "test_cases"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    natural_language: Mapped[str] = mapped_column(Text)
    target_url: Mapped[str] = mapped_column(
        String(500), default="https://demo.playwright.dev/todomvc"
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_now, onupdate=_now)

    runs: Mapped[list["Run"]] = relationship(
        back_populates="test_case", cascade="all, delete-orphan", order_by="Run.id.desc()"
    )


class Run(Base):
    """一次「生成 + 运行」的记录。

    status 流转：pending → exploring → planning → generating → running → passed/failed/error
    """

    __tablename__ = "runs"

    id: Mapped[int] = mapped_column(primary_key=True)
    test_case_id: Mapped[int] = mapped_column(
        ForeignKey("test_cases.id", ondelete="CASCADE")
    )
    status: Mapped[str] = mapped_column(String(32), default="pending")
    steps_plan: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    script_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    trace_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    screenshot_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    test_case: Mapped["TestCase"] = relationship(back_populates="runs")
