"""集中配置：通过 pydantic-settings 从 .env 读取，全程单一来源。

所有模块都从这里取配置，不在各处散落读环境变量。
"""
from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# src/automation_agent/config.py → parents[2] = agent-service/
SERVICE_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = SERVICE_DIR.parent


class Settings(BaseSettings):
    """应用配置。字段名自动映射到环境变量（如 llm_api_key → LLM_API_KEY）。"""

    model_config = SettingsConfigDict(
        env_file=SERVICE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ---- LLM（provider 无关，OpenAI 兼容）----
    llm_api_key: str = ""
    llm_base_url: str = ""
    llm_model: str = ""
    llm_temperature: float = 0.2

    # ---- 数据库 ----
    # 默认 SQLite 单文件；换 MySQL 改 DATABASE_URL 即可（SQLAlchemy 抽象层兼容）
    database_url: str = f"sqlite:///{(SERVICE_DIR / 'automation_agent.db').as_posix()}"

    # ---- 路径 ----
    test_runner_dir: Path = REPO_ROOT / "test-runner"
    generated_dir: Path = REPO_ROOT / "test-runner" / "generated"

    # ---- playwright-cli ----
    playwright_browser: str = "chromium"

    @property
    def chat_model_kwargs(self) -> dict:
        """构造 LangChain ChatOpenAI 的参数。"""
        return {
            "model": self.llm_model,
            "api_key": self.llm_api_key,
            "base_url": self.llm_base_url or None,
            "temperature": self.llm_temperature,
        }


settings = Settings()
