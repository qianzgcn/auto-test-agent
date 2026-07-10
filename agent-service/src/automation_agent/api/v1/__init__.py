"""API v1 路由聚合。"""
from __future__ import annotations

from fastapi import APIRouter

from . import cases, groups, projects, runs

router = APIRouter(prefix="/api/v1")
router.include_router(projects.router)
router.include_router(groups.router)
router.include_router(cases.router)
router.include_router(runs.router)
