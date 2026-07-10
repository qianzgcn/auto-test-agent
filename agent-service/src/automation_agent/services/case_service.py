"""用例 CRUD + 脚本生成策略业务逻辑。

被测页面由项目承载。CaseOut 额外携带最近一次运行的聚合字段（状态/耗时/时间），
表格可直接展示，无需前端再逐条拉取历史。
"""
from __future__ import annotations

from pathlib import Path

from sqlalchemy.orm import Session, selectinload

from ..config import settings
from ..core.exceptions import NotFoundError, ValidationError
from ..db.models import TestCase
from ..schemas.case import CaseCreate, CaseOut, CaseUpdate


def _to_out(case: TestCase) -> CaseOut:
    """ORM 用例 → CaseOut（含最近一次 run 的聚合 + 分组名）。"""
    last = case.runs[0] if case.runs else None
    return CaseOut(
        id=case.id,
        project_id=case.project_id,
        group_id=case.group_id,
        group_name=case.group.name if case.group else None,
        name=case.name,
        natural_language=case.natural_language,
        need_generate=case.need_generate,
        saved_script_path=case.saved_script_path,
        saved_at=case.saved_at,
        created_at=case.created_at,
        updated_at=case.updated_at,
        last_run_status=last.status if last else None,
        last_run_at=last.started_at if last else None,
        last_generate_duration_ms=last.generate_duration_ms if last else None,
        last_run_duration_ms=last.run_duration_ms if last else None,
    )


def list_cases(db: Session, project_id: int) -> list[CaseOut]:
    """项目下用例列表，预加载 runs/group 避免聚合时 N+1。"""
    cases = (
        db.query(TestCase)
        .options(selectinload(TestCase.runs), selectinload(TestCase.group))
        .filter(TestCase.project_id == project_id)
        .order_by(TestCase.id.desc())
        .all()
    )
    return [_to_out(c) for c in cases]


def get_case(db: Session, case_id: int) -> TestCase:
    """返回 ORM 用例（内部使用：run_service 等）。"""
    tc = db.get(TestCase, case_id)
    if tc is None:
        raise NotFoundError(f"用例 {case_id} 不存在")
    return tc


def get_case_out(db: Session, case_id: int) -> CaseOut:
    """返回带聚合的 CaseOut（路由使用）。"""
    tc = (
        db.query(TestCase)
        .options(selectinload(TestCase.runs), selectinload(TestCase.group))
        .filter(TestCase.id == case_id)
        .one_or_none()
    )
    if tc is None:
        raise NotFoundError(f"用例 {case_id} 不存在")
    return _to_out(tc)


def create_case(db: Session, project_id: int, data: CaseCreate) -> CaseOut:
    tc = TestCase(
        project_id=project_id,
        group_id=data.group_id,
        name=data.name,
        natural_language=data.natural_language,
    )
    db.add(tc)
    db.commit()
    db.refresh(tc)
    return _to_out(tc)


def update_case(db: Session, case_id: int, data: CaseUpdate) -> CaseOut:
    tc = get_case(db, case_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        # 标记「不需生成」时，必须已有保存脚本
        if field == "need_generate" and value is False and not tc.saved_script_path:
            raise ValidationError("还没有保存的脚本，无法标记为「不需生成」")
        setattr(tc, field, value)
    db.commit()
    db.refresh(tc)
    return _to_out(tc)


def delete_case(db: Session, case_id: int) -> None:
    tc = get_case(db, case_id)
    db.delete(tc)
    db.commit()


def list_runs(db: Session, case_id: int) -> list:
    """用例的历史运行记录（relationship 已按 id 倒序）。"""
    return get_case(db, case_id).runs


def saved_script_abspath(case: TestCase) -> Path:
    """保存脚本的绝对路径（executor 需要绝对路径）。"""
    return settings.test_runner_dir.parent / case.saved_script_path
