"""数据库模型。

Project (1) ──< (N) TestCase (1) ──< (N) Run。
- Project 承载公共配置（被测页面 base_url），用例归属项目。
- TestCase 支持「脚本固化」：pinned=true 时运行直接跑固化脚本，不走 AI 生成。
"""
from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


def _now() -> datetime:
    return datetime.now(UTC)


class Project(Base):
    """测试项目：一组用例的容器，承载被测页面等公共配置。"""

    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    base_url: Mapped[str] = mapped_column(
        String(500), default="https://demo.playwright.dev/todomvc/#/"
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_now, onupdate=_now)

    cases: Mapped[list["TestCase"]] = relationship(
        back_populates="project", cascade="all, delete-orphan", order_by="TestCase.id.desc()"
    )


class TestCase(Base):
    """测试用例：核心输入是自然语言描述，归属某个项目。

    脚本固化：每次生成成功会刷新 pinned_script_path（最新脚本）；
    pinned=true 时运行直接跑该脚本（秒级，不调 LLM）。
    """

    __tablename__ = "test_cases"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE")
    )
    name: Mapped[str] = mapped_column(String(200))
    natural_language: Mapped[str] = mapped_column(Text)
    pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    pinned_script_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    pinned_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_now, onupdate=_now)

    project: Mapped["Project"] = relationship(back_populates="cases")
    runs: Mapped[list["Run"]] = relationship(
        back_populates="test_case", cascade="all, delete-orphan", order_by="Run.id.desc()"
    )


class Run(Base):
    """一次运行记录。

    status 流转：
      生成模式：pending → exploring → planning → generating → running → passed/failed/error
      固化模式：pending → running → passed/failed/error
    source: 'generated'（AI 生成）/ 'pinned'（跑固化脚本）。
    """

    __tablename__ = "runs"

    id: Mapped[int] = mapped_column(primary_key=True)
    test_case_id: Mapped[int] = mapped_column(
        ForeignKey("test_cases.id", ondelete="CASCADE")
    )
    status: Mapped[str] = mapped_column(String(32), default="pending")
    source: Mapped[str] = mapped_column(String(16), default="generated")
    steps_plan: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    script_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    trace_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    screenshot_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    test_case: Mapped["TestCase"] = relationship(back_populates="runs")
