"""FastAPI 依赖注入。

集中放置跨路由复用的依赖。当前复用 db 层的 get_db；后续可加鉴权、限流等。
"""
from __future__ import annotations

from ..db.session import get_db

__all__ = ["get_db"]
