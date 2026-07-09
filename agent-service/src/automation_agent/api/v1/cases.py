"""用例 CRUD 路由。"""
from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ...schemas.case import CaseCreate, CaseOut, CaseUpdate
from ...services import case_service
from ..deps import get_db

router = APIRouter(prefix="/cases", tags=["cases"])


@router.post("", response_model=CaseOut, status_code=status.HTTP_201_CREATED)
def create_case(body: CaseCreate, db: Session = Depends(get_db)):
    return case_service.create_case(db, body)


@router.get("", response_model=list[CaseOut])
def list_cases(db: Session = Depends(get_db)):
    return case_service.list_cases(db)


@router.get("/{case_id}", response_model=CaseOut)
def get_case(case_id: int, db: Session = Depends(get_db)):
    return case_service.get_case(db, case_id)


@router.patch("/{case_id}", response_model=CaseOut)
def update_case(case_id: int, body: CaseUpdate, db: Session = Depends(get_db)):
    return case_service.update_case(db, case_id, body)


@router.delete("/{case_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_case(case_id: int, db: Session = Depends(get_db)):
    case_service.delete_case(db, case_id)
