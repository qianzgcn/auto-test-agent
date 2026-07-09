"""运行相关路由：触发生成+运行、查状态。"""
from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.orm import Session

from ...schemas.run import RunCreated, RunOut
from ...services import case_service, run_service
from ..deps import get_db

router = APIRouter(tags=["runs"])


@router.post(
    "/cases/{case_id}/runs",
    response_model=RunCreated,
    status_code=status.HTTP_202_ACCEPTED,
)
def trigger_run(
    case_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)
):
    """触发一次生成+运行。立即返回 run_id，pipeline 在后台异步执行。"""
    case_service.get_case(db, case_id)  # 校验用例存在，否则 404
    run = run_service.create_run(db, case_id)
    background_tasks.add_task(run_service.run_pipeline, run.id, case_id)
    return RunCreated(run_id=run.id, status=run.status)


@router.get("/runs/{run_id}", response_model=RunOut)
def get_run(run_id: int, db: Session = Depends(get_db)):
    return run_service.get_run(db, run_id)
