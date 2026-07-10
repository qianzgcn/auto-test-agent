"""分组 CRUD 业务逻辑（项目维度）。"""
from __future__ import annotations

from sqlalchemy.orm import Session

from ..core.exceptions import NotFoundError
from ..db.models import Group, TestCase
from ..schemas.group import GroupCreate, GroupUpdate


def list_groups(db: Session, project_id: int) -> list[Group]:
    return (
        db.query(Group)
        .filter(Group.project_id == project_id)
        .order_by(Group.id.desc())
        .all()
    )


def get_group(db: Session, group_id: int) -> Group:
    g = db.get(Group, group_id)
    if g is None:
        raise NotFoundError(f"分组 {group_id} 不存在")
    return g


def create_group(db: Session, project_id: int, data: GroupCreate) -> Group:
    g = Group(project_id=project_id, name=data.name)
    db.add(g)
    db.commit()
    db.refresh(g)
    return g


def update_group(db: Session, group_id: int, data: GroupUpdate) -> Group:
    g = get_group(db, group_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(g, field, value)
    db.commit()
    db.refresh(g)
    return g


def delete_group(db: Session, group_id: int) -> None:
    """删除分组。SQLite 默认不强制 FK ondelete，故手动把用例 group_id 置空。"""
    get_group(db, group_id)
    db.query(TestCase).filter(TestCase.group_id == group_id).update(
        {TestCase.group_id: None}
    )
    g = db.get(Group, group_id)
    db.delete(g)
    db.commit()
