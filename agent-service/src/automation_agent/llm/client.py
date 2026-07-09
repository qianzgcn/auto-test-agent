"""LangChain ChatOpenAI 工厂（provider 无关）。

任何 OpenAI 兼容 provider（DeepSeek / GLM / Qwen / Moonshot / OpenAI…）换 .env 即可，
无需改代码。get_chat_model() 返回单例，避免重复构造。
"""
from __future__ import annotations

from functools import lru_cache

from langchain_openai import ChatOpenAI

from ..config import settings
from ..core.exceptions import ConfigError


def _ensure_configured() -> None:
    if not settings.llm_api_key:
        raise ConfigError("LLM_API_KEY 未设置，请在 agent-service/.env 中配置")
    if not settings.llm_model:
        raise ConfigError("LLM_MODEL 未设置，请在 agent-service/.env 中配置")


@lru_cache(maxsize=1)
def get_chat_model() -> ChatOpenAI:
    """返回单例 ChatOpenAI。"""
    _ensure_configured()
    return ChatOpenAI(**settings.chat_model_kwargs)


def reset_chat_model() -> None:
    """清除缓存的模型实例（配置变更或测试时用）。"""
    get_chat_model.cache_clear()
