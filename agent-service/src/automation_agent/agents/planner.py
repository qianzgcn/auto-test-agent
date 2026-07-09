"""步骤规划：用 LangChain 结构化输出约束 LLM 产出 Plan。

with_structured_output(Plan) 让 LLM 通过 function calling 返回符合 Pydantic schema
的对象，无需手写 JSON 解析与容错，且 action 取值由 Literal 强约束。
"""
from __future__ import annotations

from langchain_core.messages import HumanMessage, SystemMessage

from ..core.exceptions import LLMError
from ..llm.client import get_chat_model
from ..prompts import planner as prompts
from ..schemas.plan import Plan


def plan_steps(url: str, natural_language: str, snapshot_yaml: str) -> Plan:
    """根据自然语言用例 + 页面快照，产出结构化步骤计划。

    method="json_mode"：底层用 response_format(json_object)，对 OpenAI 兼容 provider
    兼容性最好（json_schema / function_calling 在部分 provider 不可用）。
    LangChain 仍会把 Plan 的 schema 注入提示并自动解析校验。
    """
    structured = get_chat_model().with_structured_output(Plan, method="json_mode")
    messages = [
        SystemMessage(content=prompts.PLANNER_SYSTEM),
        HumanMessage(
            content=prompts.PLANNER_USER_TMPL.format(
                url=url, nl=natural_language, snapshot=snapshot_yaml
            )
        ),
    ]
    try:
        return structured.invoke(messages)
    except Exception as e:  # LangChain 校验失败 / API 错误
        raise LLMError(f"步骤规划失败: {e}") from e
