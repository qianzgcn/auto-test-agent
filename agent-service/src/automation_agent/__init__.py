"""自动化测试 Agent 后端。

包结构遵循技术分层，依赖方向单向：
api → services → {agents, playwright, runner} → {llm, db}
"""

__version__ = "0.1.0"
