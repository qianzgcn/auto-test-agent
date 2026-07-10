"""用例操作：详情/改/删 + 历史运行 + 触发运行 + 重新生成。

需生成脚本（need_generate）通过 PATCH /cases/{id} 切换，不再用单独的 pin/unpin。
"""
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
    return case_service.get_case_out(db, case_id)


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


# ---- 触发运行（智能：有保存脚本且不需生成 → 直跑；否则 AI 生成）----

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


# ---- 强制重新生成脚本（刷新保存的脚本）----

@router.post(
    "/{case_id}/regenerate",
    response_model=RunCreated,
    status_code=status.HTTP_202_ACCEPTED,
)
def regenerate(
    case_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)
):
    """强制走 AI 生成，成功后刷新保存的脚本（用于页面变化后更新）。"""
    case_service.get_case(db, case_id)
    run = run_service.create_run(db, case_id)
    background_tasks.add_task(
        run_service.run_pipeline, run.id, case_id, force_generate=True
    )
    return RunCreated(
        run_id=run.id, status=run.status, message="已提交，后台重新生成并运行中"
    )
