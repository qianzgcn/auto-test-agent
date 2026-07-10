"""项目 CRUD 业务逻辑。"""
from __future__ import annotations

from sqlalchemy.orm import Session

from ..core.exceptions import NotFoundError
from ..db.models import Project
from ..schemas.project import ProjectCreate, ProjectUpdate


def list_projects(db: Session) -> list[Project]:
    return db.query(Project).order_by(Project.id.desc()).all()


def get_project(db: Session, project_id: int) -> Project:
    p = db.get(Project, project_id)
    if p is None:
        raise NotFoundError(f"项目 {project_id} 不存在")
    return p


def create_project(db: Session, data: ProjectCreate) -> Project:
    p = Project(name=data.name, base_url=data.base_url)
    db.add(p)
    db.commit()
    db.refresh(p)
    return p


def update_project(db: Session, project_id: int, data: ProjectUpdate) -> Project:
    p = get_project(db, project_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(p, field, value)
    db.commit()
    db.refresh(p)
    return p


def delete_project(db: Session, project_id: int) -> None:
    """删除项目，级联删除其下用例与运行记录。"""
    p = get_project(db, project_id)
    db.delete(p)
    db.commit()
