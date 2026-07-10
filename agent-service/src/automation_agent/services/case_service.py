"""用例 CRUD + 脚本固化业务逻辑。

被测页面地址由项目承载，用例只关心自然语言描述与固化状态。
"""
from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy.orm import Session

from ..config import settings
from ..core.exceptions import NotFoundError, ValidationError
from ..db.models import TestCase
from ..schemas.case import CaseCreate, CaseUpdate


# --------------------------------------------------------------------------- #
# CRUD
# --------------------------------------------------------------------------- #

def list_cases(db: Session, project_id: int) -> list[TestCase]:
    """列出某项目下的用例（按 id 倒序）。"""
    return (
        db.query(TestCase)
        .filter(TestCase.project_id == project_id)
        .order_by(TestCase.id.desc())
        .all()
    )


def get_case(db: Session, case_id: int) -> TestCase:
    tc = db.get(TestCase, case_id)
    if tc is None:
        raise NotFoundError(f"用例 {case_id} 不存在")
    return tc


def create_case(db: Session, project_id: int, data: CaseCreate) -> TestCase:
    tc = TestCase(
        project_id=project_id,
        name=data.name,
        natural_language=data.natural_language,
    )
    db.add(tc)
    db.commit()
    db.refresh(tc)
    return tc


def update_case(db: Session, case_id: int, data: CaseUpdate) -> TestCase:
    tc = get_case(db, case_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(tc, field, value)
    db.commit()
    db.refresh(tc)
    return tc


def delete_case(db: Session, case_id: int) -> None:
    tc = get_case(db, case_id)
    db.delete(tc)
    db.commit()


def list_runs(db: Session, case_id: int) -> list:
    """用例的历史运行记录（relationship 已按 id 倒序）。"""
    return get_case(db, case_id).runs


# --------------------------------------------------------------------------- #
# 脚本固化
# --------------------------------------------------------------------------- #

def pin_case(db: Session, case_id: int) -> TestCase:
    """固化：标记 pinned=true。前提是已有生成脚本。"""
    tc = get_case(db, case_id)
    if not tc.pinned_script_path:
        raise ValidationError(f"用例 {case_id} 还没有生成脚本，请先运行一次")
    tc.pinned = True
    tc.pinned_at = datetime.now(UTC)
    db.commit()
    db.refresh(tc)
    return tc


def unpin_case(db: Session, case_id: int) -> TestCase:
    """取消固化。"""
    tc = get_case(db, case_id)
    tc.pinned = False
    db.commit()
    db.refresh(tc)
    return tc


def pinned_script_abspath(case: TestCase) -> Path:
    """固化脚本的绝对路径（executor 需要绝对路径）。"""
    return settings.test_runner_dir.parent / case.pinned_script_path
