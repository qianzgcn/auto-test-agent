"""用例操作：详情/改/删 + 历史运行 + 触发运行 + 脚本固化。"""
from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.orm import Session

from ...schemas.case import CaseOut, CaseUpdate
from ...schemas.run import RunCreated, RunOut
from ...services import case_service, run_service
from ..deps import get_db

router = APIRouter(prefix="/cases", tags=["cases"])


@router.get("/{case_id}", response_model=CaseOut)
def get_case(case_id: int, db: Session = Depends(get_db)):
    return case_service.get_case(db, case_id)


@router.patch("/{case_id}", response_model=CaseOut)
def update_case(case_id: int, body: CaseUpdate, db: Session = Depends(get_db)):
    return case_service.update_case(db, case_id, body)


@router.delete("/{case_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_case(case_id: int, db: Session = Depends(get_db)):
    case_service.delete_case(db, case_id)


# ---- 历史运行记录 ----

@router.get("/{case_id}/runs", response_model=list[RunOut])
def list_case_runs(case_id: int, db: Session = Depends(get_db)):
    """某用例的全部历史运行（按 id 倒序）。"""
    return case_service.list_runs(db, case_id)


# ---- 触发运行（智能：已固化走固化直跑，否则 AI 生成）----

@router.post(
    "/{case_id}/runs",
    response_model=RunCreated,
    status_code=status.HTTP_202_ACCEPTED,
)
def trigger_run(
    case_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)
):
    case_service.get_case(db, case_id)  # 校验用例存在
    run = run_service.create_run(db, case_id)
    background_tasks.add_task(run_service.run_pipeline, run.id, case_id)
    return RunCreated(run_id=run.id, status=run.status)


# ---- 强制重新生成脚本（即使已固化）----

@router.post(
    "/{case_id}/regenerate",
    response_model=RunCreated,
    status_code=status.HTTP_202_ACCEPTED,
)
def regenerate(
    case_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)
):
    """强制走 AI 生成，成功后刷新固化脚本（用于页面变化后更新用例）。"""
    case_service.get_case(db, case_id)
    run = run_service.create_run(db, case_id)
    background_tasks.add_task(
        run_service.run_pipeline, run.id, case_id, force_generate=True
    )
    return RunCreated(
        run_id=run.id, status=run.status, message="已提交，后台重新生成并运行中"
    )


# ---- 脚本固化开关 ----

@router.post("/{case_id}/pin", response_model=CaseOut)
def pin_case(case_id: int, db: Session = Depends(get_db)):
    """固化：之后运行直接跑固化脚本，不再调 AI。"""
    return case_service.pin_case(db, case_id)


@router.post("/{case_id}/unpin", response_model=CaseOut)
def unpin_case(case_id: int, db: Session = Depends(get_db)):
    """取消固化：恢复每次运行都走 AI 生成。"""
    return case_service.unpin_case(db, case_id)
