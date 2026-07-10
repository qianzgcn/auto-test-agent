"""异常层次。

业务异常继承 AgentError；main.py 注册全局处理器把它们转成统一的 HTTP 错误响应。
每个异常携带 status_code，便于统一映射。
"""
from __future__ import annotations


class AgentError(Exception):
    """所有业务异常基类。"""

    status_code: int = 500
    detail: str = "内部错误"


class ConfigError(AgentError):
    status_code = 500
    detail = "服务配置错误"


class LLMError(AgentError):
    status_code = 502
    detail = "LLM 调用失败"


class ExplorationError(AgentError):
    status_code = 502
    detail = "页面探索失败"


class GenerationError(AgentError):
    status_code = 502
    detail = "脚本生成失败"


class RunnerError(AgentError):
    status_code = 502
    detail = "测试执行失败"


class NotFoundError(AgentError):
    status_code = 404
    detail = "资源不存在"


class ValidationError(AgentError):
    status_code = 400
    detail = "业务校验失败"
