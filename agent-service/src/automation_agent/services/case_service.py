"""用例 CRUD 业务逻辑。

路由层只做参数校验与调度，真正的数据操作集中在这里，便于复用与测试。
"""
from __future__ import annotations

from sqlalchemy.orm import Session

from ..core.exceptions import NotFoundError
from ..db.models import TestCase
from ..schemas.case import CaseCreate, CaseUpdate

DEFAULT_TARGET_URL = "https://demo.playwright.dev/todomvc/#/"


def list_cases(db: Session) -> list[TestCase]:
    return db.query(TestCase).order_by(TestCase.id.desc()).all()


def get_case(db: Session, case_id: int) -> TestCase:
    tc = db.get(TestCase, case_id)
    if tc is None:
        raise NotFoundError(f"用例 {case_id} 不存在")
    return tc


def create_case(db: Session, data: CaseCreate) -> TestCase:
    tc = TestCase(
        name=data.name,
        natural_language=data.natural_language,
        target_url=data.target_url or DEFAULT_TARGET_URL,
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
