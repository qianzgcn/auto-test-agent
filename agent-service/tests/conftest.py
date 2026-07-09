"""pytest 公共 fixtures。

db_session：内存 SQLite，每个测试独立隔离；
client：TestClient，把 get_db 覆盖为内存 session，且不触发 lifespan（不建文件库、不调 LLM）。
"""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from automation_agent.db.base import Base
from automation_agent.db.session import get_db
from automation_agent.main import app


@pytest.fixture
def db_session():
    """内存 SQLite 会话，表结构在 fixture 内建好。"""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,  # 内存库需保持单连接，否则不同连接看不到数据
    )
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine, autoflush=False, autocommit=False)()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db_session):
    """测试客户端：覆盖 get_db 用内存库。"""

    def _override():
        yield db_session

    app.dependency_overrides[get_db] = _override
    yield TestClient(app)  # 不 with：不触发 lifespan，避免建文件库 / 调 LLM
    app.dependency_overrides.clear()
