"""项目 CRUD + 项目下用例的列表/创建。"""
from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ...schemas.case import CaseCreate, CaseOut
from ...schemas.project import ProjectCreate, ProjectOut, ProjectUpdate
from ...services import case_service, project_service
from ..deps import get_db

router = APIRouter(tags=["projects"])


# ---- 项目 CRUD ----

@router.post("/projects", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(body: ProjectCreate, db: Session = Depends(get_db)):
    return project_service.create_project(db, body)


@router.get("/projects", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db)):
    return project_service.list_projects(db)


@router.get("/projects/{project_id}", response_model=ProjectOut)
def get_project(project_id: int, db: Session = Depends(get_db)):
    return project_service.get_project(db, project_id)


@router.patch("/projects/{project_id}", response_model=ProjectOut)
def update_project(project_id: int, body: ProjectUpdate, db: Session = Depends(get_db)):
    return project_service.update_project(db, project_id, body)


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: int, db: Session = Depends(get_db)):
    project_service.delete_project(db, project_id)


# ---- 项目下用例 ----

@router.get("/projects/{project_id}/cases", response_model=list[CaseOut])
def list_project_cases(project_id: int, db: Session = Depends(get_db)):
    project_service.get_project(db, project_id)  # 校验项目存在
    return case_service.list_cases(db, project_id)


@router.post(
    "/projects/{project_id}/cases",
    response_model=CaseOut,
    status_code=status.HTTP_201_CREATED,
)
def create_project_case(project_id: int, body: CaseCreate, db: Session = Depends(get_db)):
    project_service.get_project(db, project_id)  # 校验
    return case_service.create_case(db, project_id, body)
