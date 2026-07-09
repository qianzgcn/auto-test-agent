# 后端 MVP 工程化设计（M1–M4）

> 日期：2026-07-08　　状态：已确认，进入实现

## 背景与目标

spike 已端到端验证核心链路（explore→plan→generate→run）可行。本设计把 spike 重构为**工程化的正式后端**，达成里程碑 M1–M4：通过 HTTP API 端到端完成「自然语言用例 → 生成脚本 → 真实浏览器运行 → 结果入库」。前端（M5）下一轮。

## 关键决策（已与用户确认）

| 决策点 | 选择 | 理由 |
|---|---|---|
| 本轮范围 | 后端完整闭环 M1–M4 | 可独立验收；前端下轮 |
| 数据库 | SQLite + SQLAlchemy | 零运维；抽象层便于后续迁 MySQL |
| LLM 编排 | 仅 LangChain（不上 LangGraph） | 流程线性，ChatOpenAI + 结构化输出够用、轻 |
| 包组织 | 技术分层 | 依赖方向单一，上手快 |
| 异步执行 | FastAPI BackgroundTasks | MVP 够用，P1 可换 Celery |
| 鉴权 | 无 | MVP 不做（用户要求） |

## 架构：技术分层

依赖方向单向：`api → services → {agents, playwright, runner} → {llm, db}`。

```
src/automation_agent/
├── main.py                 # FastAPI 装配：路由、异常处理、lifespan 建表
├── config.py               # Settings（pydantic-settings，读 .env）
├── api/                    # 路由层：HTTP 边界，不含业务
│   ├── deps.py
│   └── v1/{cases,runs}.py
├── schemas/                # Pydantic DTO + LLM 结构化输出模型
│   ├── case.py  run.py  plan.py
├── services/               # 业务编排
│   ├── case_service.py
│   └── run_service.py      # 编排 explore→plan→generate→run
├── agents/                 # LLM 流程（纯逻辑，不碰 HTTP/DB）
│   ├── planner.py
│   └── script_writer.py
├── llm/client.py           # ChatOpenAI 工厂
├── playwright/browser.py   # playwright-cli 封装
├── runner/                 # 测试执行
│   ├── executor.py
│   └── reporter.py
├── db/                     # SQLAlchemy
│   ├── base.py  models.py  session.py
├── core/                   # exceptions / logging
└── prompts/                # 提示词常量
    ├── planner.py  writer.py
```

## 数据模型

`TestCase (1) ──< (N) Run`。一次「生成+运行」对应一条 Run。

- **test_cases**：id, name, natural_language, target_url, created_at, updated_at
- **runs**：id, test_case_id(FK), status(`pending→exploring→planning→generating→running→passed/failed/error`), steps_plan(JSON), script_path, passed, error, trace_path, screenshot_path, started_at, finished_at

MVP 用 `Base.metadata.create_all`，P1 加 Alembic。

## 核心流程

`POST /api/v1/cases/{id}/runs` 立即返回 run_id，pipeline 后台异步执行：

```mermaid
sequenceDiagram
    participant C as Client
    participant API as api
    participant SVC as run_service
    participant EXP as playwright
    participant AG as agents
    participant LLM as llm
    participant RUN as runner
    participant DB as db
    C->>API: POST /cases/{id}/runs
    API->>SVC: create_and_run(case)
    SVC->>DB: 建 Run(pending)
    API-->>C: 202 {run_id}
    Note over SVC,RUN: BackgroundTask
    SVC->>EXP: explore(url)→snapshot
    SVC->>AG: planner.plan(nl,snapshot)
    AG->>LLM: with_structured_output(Plan)
    SVC->>AG: writer.write(nl,plan,snapshot)
    SVC->>RUN: executor.run→reporter.parse
    SVC->>DB: 存 status/产物
```

## LangChain 落法

- `llm/client.py`：`get_chat_model()` → `ChatOpenAI(**settings.chat_model_kwargs)`，provider 无关。
- 规划用 `with_structured_output(Plan)`，Pydantic 约束 + `Literal` 校验 action 取值，比手写 JSON 解析健壮。
- 生成用 `invoke` + 复用 spike 验证过的 prompt。

## API（REST，无鉴权）

| 方法 | 路径 | 作用 |
|---|---|---|
| POST | `/api/v1/cases` | 建用例 |
| GET | `/api/v1/cases` | 列表 |
| GET | `/api/v1/cases/{id}` | 详情（含历史 run） |
| DELETE | `/api/v1/cases/{id}` | 删除 |
| POST | `/api/v1/cases/{id}/runs` | 触发生成+运行 → 202 + run_id |
| GET | `/api/v1/runs/{id}` | 查 run 状态/产物 |

## 横切关注点

- **配置**：`config.py` 集中 `.env`（`LLM_*` + `DATABASE_URL` + 路径）。
- **错误处理**：`core/exceptions.py` 异常层次（`AgentError→LLMError/ExplorationError/GenerationError/RunnerError/NotFoundError`），`main.py` 全局处理器转 HTTP。
- **日志**：`core/logging.py` 统一格式。

## 测试策略

pytest 工程标配：
- 单测（无外部依赖）：reporter 解析、browser snapshot 解析、planner Pydantic 校验
- 集成测：FastAPI `TestClient` + SQLite 内存库 + mock LLM/浏览器
- 真实 LLM/浏览器：`@pytest.mark.integration`，默认 skip

## spike 处理与依赖

- 逻辑重构进 `src/` 后**删除 `spike/`**；保留 `SPIKE_REPORT.md` 作踩坑档案；同步更新 `OVERVIEW.md`。
- 新增依赖：fastapi、uvicorn[standard]、sqlalchemy、langchain、langchain-openai、pydantic-settings；测试：pytest、pytest-asyncio、httpx。

## 验收标准

```bash
cd agent-service && uv run uvicorn automation_agent.main:app --port 6102 --reload
curl -X POST localhost:6102/api/v1/cases -d '{"name":"add 3 todos","natural_language":"添加3条待办并勾选第一条"}'
curl -X POST localhost:6102/api/v1/cases/1/runs
curl localhost:6102/api/v1/runs/1   # 最终 status=passed，含 trace/screenshot
```
