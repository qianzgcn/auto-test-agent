"""步骤计划 + locator_agent 决策的 Pydantic 模型。

规划阶段产 Step（描述意图，不含具体 ref/locator）；执行阶段 locator_agent 看
当前快照产 StepDecision（选 ref 或给断言 locator）。
"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

# action 取值用 Literal 强约束
Action = Literal[
    "goto", "fill", "press", "click", "check", "uncheck", "select", "hover", "assert"
]


class Step(BaseModel):
    """单个测试步骤（规划阶段）。"""

    intent: str = Field(..., description="这一步要做什么")
    action: Action
    target_hint: str = Field("", description="目标元素的人话描述，如 'Buy milk 这条待办的勾选框'")
    value: str = Field("", description="fill 的输入值，或 assert 的期望描述")

    # LLM 对非 fill/press 步骤常把 value/target_hint 返回为 null，
    # 统一收敛成空字符串，避免 Pydantic 校验失败（"Input should be a valid string"）
    # 导致整条规划失败。
    @field_validator("target_hint", "value", mode="before")
    @classmethod
    def _coerce_null_to_empty(cls, v: object) -> str:
        return v if isinstance(v, str) else ""


class Plan(BaseModel):
    """完整的步骤计划。"""

    steps: list[Step]


class StepDecision(BaseModel):
    """locator_agent 对一步的决策（看当前快照后）。"""

    kind: Literal["interact", "assert", "skip"]
    ref: str = Field("", description="interact: 目标元素 ref，如 e21")
    locator: str = Field("", description="assert: page. 之后的 locator 表达式")
    matcher: str = Field("", description="assert: toBeVisible/toHaveText/toBeChecked/toHaveClass")
    expected: str = Field("", description="assert: 期望值（toHaveText 文本 / toHaveClass 正则）")
    reason: str = Field("", description="选择理由")
