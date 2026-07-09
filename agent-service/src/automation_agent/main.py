"""FastAPI 应用入口。

负责装配：日志、建表（lifespan）、挂载路由、注册全局异常处理。
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api.v1 import router as v1_router
from .core.exceptions import AgentError
from .core.logging import setup_logging
from .db import init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """应用生命周期：启动时配置日志并建表。"""
    setup_logging()
    init_db()
    yield


app = FastAPI(title="自动化测试 Agent", version="0.1.0", lifespan=lifespan)

# CORS：开发期前端（Vite :6101）跨域访问后端（:6102）。
# 生产环境应收敛 allow_origins 到实际域名。
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:6101", "http://127.0.0.1:6101"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(v1_router)


@app.exception_handler(AgentError)
async def agent_error_handler(_request: Request, exc: AgentError) -> JSONResponse:
    """业务异常 → 统一 HTTP 错误响应。"""
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.get("/health", tags=["meta"])
def health() -> dict:
    return {"status": "ok"}
