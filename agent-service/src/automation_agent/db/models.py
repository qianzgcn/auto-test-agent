"""数据库模型。

Project 1:N Group 1:N TestCase 1:N Run。
- Project 承载被测页面 base_url。
- Group 是项目下的用例分组（冒烟/回归等），可空。
- TestCase.need_generate 控制运行时是否走 AI 生成：脚本非空时默认 False（直接跑保存的脚本），
  用户置 True 则强制下次重新生成。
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
    groups: Mapped[list["Group"]] = relationship(
        back_populates="project", cascade="all, delete-orphan", order_by="Group.id.desc()"
    )


class Group(Base):
    """用例分组（属某项目）。用例删除时 group 保留；group 删除时用例 group_id 置空。"""

    __tablename__ = "groups"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE")
    )
    name: Mapped[str] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)

    project: Mapped["Project"] = relationship(back_populates="groups")
    cases: Mapped[list["TestCase"]] = relationship(
        back_populates="group", order_by="TestCase.id.desc()"
    )


class TestCase(Base):
    """测试用例：核心输入是自然语言描述，归属项目，可选分组。"""

    __tablename__ = "test_cases"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE")
    )
    group_id: Mapped[int | None] = mapped_column(
        ForeignKey("groups.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(200))
    natural_language: Mapped[str] = mapped_column(Text)
    # True=下次运行走 AI 生成；False=直接跑保存的脚本。生成成功后自动置 False。
    need_generate: Mapped[bool] = mapped_column(Boolean, default=True)
    saved_script_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    saved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_now, onupdate=_now)

    project: Mapped["Project"] = relationship(back_populates="cases")
    group: Mapped["Group | None"] = relationship(back_populates="cases")
    runs: Mapped[list["Run"]] = relationship(
        back_populates="test_case", cascade="all, delete-orphan", order_by="Run.id.desc()"
    )


class Run(Base):
    """一次运行记录。

    status 流转：
      生成模式：pending → exploring → planning → generating → running → passed/failed/error
      保存模式：pending → running → passed/failed/error
    source: 'generated'（AI 生成）/ 'saved'（跑保存的脚本）。
    generate_duration_ms: 探索+规划+生成阶段总耗时；run_duration_ms: 执行阶段耗时。
    """

    __tablename__ = "runs"

    id: Mapped[int] = mapped_column(primary_key=True)
    test_case_id: Mapped[int] = mapped_column(
        ForeignKey("test_cases.id", ondelete="CASCADE")
    )
    status: Mapped[str] = mapped_column(String(32), default="pending")
    source: Mapped[str] = mapped_column(String(16), default="generated")
    generate_duration_ms: Mapped[int | None] = mapped_column(nullable=True)
    run_duration_ms: Mapped[int | None] = mapped_column(nullable=True)
    steps_plan: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    script_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    trace_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    screenshot_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    test_case: Mapped["TestCase"] = relationship(back_populates="runs")
