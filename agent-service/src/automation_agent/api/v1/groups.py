"""分组 CRUD（项目维度）。"""
from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ...schemas.group import GroupCreate, GroupOut, GroupUpdate
from ...services import group_service, project_service
from ..deps import get_db

router = APIRouter(tags=["groups"])


@router.get("/projects/{project_id}/groups", response_model=list[GroupOut])
def list_project_groups(project_id: int, db: Session = Depends(get_db)):
    project_service.get_project(db, project_id)  # 校验项目存在
    return group_service.list_groups(db, project_id)


@router.post(
    "/projects/{project_id}/groups",
    response_model=GroupOut,
    status_code=status.HTTP_201_CREATED,
)
def create_project_group(
    project_id: int, body: GroupCreate, db: Session = Depends(get_db)
):
    project_service.get_project(db, project_id)
    return group_service.create_group(db, project_id, body)


@router.patch("/groups/{group_id}", response_model=GroupOut)
def update_group(group_id: int, body: GroupUpdate, db: Session = Depends(get_db)):
    return group_service.update_group(db, group_id, body)


@router.delete("/groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_group(group_id: int, db: Session = Depends(get_db)):
    group_service.delete_group(db, group_id)
