"""locator_agent：每步看当前页面快照，决策如何定位目标元素。

交互步 → 选 ref（交给 playwright-cli 实操，自动产出消歧 locator 代码）；
断言步 → 直接给出唯一 locator + matcher（LLM 基于快照判断唯一性）。
"""
from __future__ import annotations

from langchain_core.messages import HumanMessage, SystemMessage

from ..core.exceptions import LLMError
from ..llm.client import get_chat_model
from ..prompts import locator as prompts
from ..schemas.plan import Step, StepDecision


def decide(step: Step, snapshot_yaml: str) -> StepDecision:
    """根据当前快照为一步产出定位决策。"""
    structured = get_chat_model().with_structured_output(StepDecision, method="json_mode")
    messages = [
        SystemMessage(content=prompts.LOCATOR_SYSTEM),
        HumanMessage(
            content=prompts.LOCATOR_USER_TMPL.format(
                intent=step.intent,
                action=step.action,
                target_hint=step.target_hint,
                value=step.value,
                snapshot=snapshot_yaml,
            )
        ),
    ]
    try:
        return structured.invoke(messages)
    except Exception as e:
        raise LLMError(f"定位决策失败: {e}") from e
