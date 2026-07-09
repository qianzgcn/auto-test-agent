# 自动化测试 Agent — 项目总览

> 阅读本文你能搞懂：项目目标、整体架构、每个目录的作用、一次完整的用例生成如何运转、以及怎么跑起来。
>
> 📌 用 GitHub 网页或 VSCode Markdown 预览打开，下面的图（Mermaid）才能渲染。

---

## 1. 这是什么

一句话：**用自然语言写测试用例，agent 真实驱动浏览器探测页面、验证每个定位器，自动产出能跑的 Playwright 脚本。**

测试人员只写一句人话：

> 添加3条待办(Buy milk, Read book, Write code), 然后勾选第一条

Agent 真实打开页面 → 拆步骤 → **逐步在真实页面上操作（每次操作产出经验证定位器的代码）** → 收集拼装 → 真实浏览器跑通 → 入库。下面是它**真实生成并通过**的脚本：

```ts
test('添加3条待办并勾选第一条', async ({ page }) => {
  await page.goto('/todomvc/#/');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).fill('Buy milk');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).press('Enter');
  // ... Read book / Write code 同理 ...
  // 这行不是 LLM 猜的，是 playwright-cli 真实勾选时自动生成的消歧 locator：
  await page.getByRole('listitem').filter({ hasText: 'Buy milk' }).getByLabel('Toggle Todo').click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Buy milk' }).getByRole('checkbox')).toBeChecked();
});
```

**当前进度：全栈闭环（M1–M5）已完成并端到端验证通过 —— 自然语言用例 → 前端 → 后端 agentic 探测生成 → 真实浏览器运行 passed。**

---

## 2. 整体架构

| 子系统 | 技术栈 | 职责 | 状态 |
|---|---|---|---|
| **agent-service** | Python + FastAPI + LangChain + SQLAlchemy | 大脑：agentic 探测编排（探索→规划→逐步探测执行→拼装→运行） | ✅ |
| **test-runner** | Node.js + Playwright | playwright-cli daemon 供探测；跑生成的脚本 | ✅ |
| **agent-web** | React 19 + Vite + AntD + Tailwind + React Query | 用例管理操作台 | ✅ |

```mermaid
graph TB
    Tester(["👤 测试人员"])
    subgraph Service["agent-service · FastAPI"]
        API["FastAPI REST API"]
        SVC["run_service<br/>agentic 编排"]
        LA["locator_agent (LLM)<br/>每步选 ref/给断言"]
        LLMWrap["llm/client (ChatOpenAI)"]
    end
    subgraph Runner["test-runner · Node.js"]
        SESS["playwright-cli session<br/>真实驱动浏览器"]
        GEN["generated/*.spec.ts"]
        PW["@playwright/test 执行"]
    end
    LLM[("LLM<br/>DeepSeek/GLM/Qwen")]
    DB[("SQLite<br/>用例+结果")]
    Tester -.现在直连.-> API
    API --> SVC
    SVC --> LA --> LLMWrap --> LLM
    SVC -->|"open/snapshot/action"| SESS
    SESS -->|"TS代码(经验证定位器)"| SVC
    SVC -->|"拼装写文件"| GEN
    SVC -->|"npx playwright test"| PW
    PW -->|"结果+trace"| SVC
    SVC --> DB
```

---

## 3. 后端分层（agent-service）

技术分层，依赖单向：`api → services → {agents, playwright, runner} → {llm, db}`。

```
agent-service/src/automation_agent/
├── main.py                 # FastAPI 装配
├── config.py               # Settings（pydantic-settings）
├── api/v1/{cases,runs}.py  # 🌐 路由层
├── schemas/                # 📦 DTO + 结构化输出模型（case/run/plan）
├── services/
│   ├── case_service.py     #   用例 CRUD
│   └── run_service.py      #   ⚙️ agentic pipeline 编排
├── agents/                 # 🧠 LLM 流程（纯逻辑）
│   ├── planner.py          #   拆步骤（target_hint，不硬编 locator）
│   ├── locator_agent.py    #   每步看快照选 ref / 给断言 locator
│   └── test_assembler.py   #   拼装收集的 TS 代码 → .spec.ts
├── llm/client.py           # 🔌 ChatOpenAI 工厂（provider 无关）
├── playwright/session.py   # 🌍 playwright-cli 会话封装 + TS 代码提取
├── runner/{executor,reporter}.py  # ▶️ 跑测试 + 解析结果
├── db/{base,models,session}.py    # 💾 SQLAlchemy
├── core/{exceptions,logging}.py   # 🔧 横切
└── prompts/{planner,locator}.py   # 💬 提示词（中文，含领域知识）

agent-service/tests/        # pytest：session 解析 + reporter 解析 + CRUD 集成
skills/playwright-cli/      # 📚 playwright-cli 官方 skill（开发参考，运行时不读）
```

---

## 4. 端到端流程：Agentic 探测驱动生成（核心）

与"LLM 看 snapshot 一次性猜脚本"不同：脚本每一行都来自 playwright-cli **真实操作页面时产出的代码**，定位器天然经过"真实定位 + 可交互"验证。

```mermaid
sequenceDiagram
    participant SVC as run_service
    participant SESS as playwright/session
    participant LA as locator_agent(LLM)
    participant ASM as assembler
    participant RUN as runner
    SVC->>SESS: open(url) → 初始快照
    SVC->>LA: planner 拆步骤(含 target_hint)
    Note over SVC,SESS: 会话保持打开
    loop 每一步
        SVC->>SESS: snapshot() → 当前页面(含交互后新元素)
        SVC->>LA: decide(step, snapshot)
        alt 交互步
            LA-->>SVC: 选定 ref
            SVC->>SESS: action(act, ref, value)
            SESS-->>SVC: ✓真实定位验证 + TS代码(自动消歧)
        else 断言步
            LA-->>SVC: 唯一 locator + matcher
        end
        Note over SVC: 收集这段代码/断言
    end
    SVC->>SESS: close()
    SVC->>ASM: 拼装所有代码 → .spec.ts
    SVC->>RUN: npx playwright test 二次验证 → 入库
```

**用例图**：测试人员（录入用例 / 触发生成运行 / 查结果）；Agent 系统（自动探测页面 / 自动验证定位器 / 自动生成+运行脚本）。

---

## 5. 数据模型

`TestCase (1) ──< (N) Run`。run 的 `steps_plan` 存计划 + **每步的定位决策日志**（选了哪个 ref / 给了什么 locator），便于追溯与后续自动修复。status 流转：`pending→exploring→planning→generating→running→passed/failed/error`。

---

## 6. 核心机制

### 6.1 Agentic 探测驱动（本轮核心升级）
- **交互步**：locator_agent 看当前快照选 ref → playwright-cli 用 ref 真实操作 → **自动输出消歧的语义定位器代码**（如多条同名 checkbox 会输出 `listitem.filter({hasText}).getByLabel`）。定位器经真实定位验证，不靠猜。
- **断言步**：locator_agent 直接给唯一 locator + matcher，期望值可由 `eval` 真实抓取。
- **不靠猜**：例如 TodoMVC 待办勾选框的真实 accessible name 是 `"Toggle Todo"`（不是待办文本），且多条重复——只有真实探测才知道，靠猜永远错。

### 6.2 ref 只用于本次操作
快照里的 `ref=eN` 是会话级临时标识，只供 locator_agent 本次选元素用；最终脚本里全是语义定位器（ref 已被 playwright-cli 转换）。

### 6.3 provider 无关 + 结构化输出
配置收敛到 `.env`（`LLM_API_KEY/BASE_URL/MODEL`）。结构化输出用 `with_structured_output(method="json_mode")`，兼容性最好。

### 6.4 浏览器版本对齐（曾踩坑，已优雅解决）
`@playwright/cli` 与 `@playwright/test` 默认绑不同 playwright-core 代次（cli 0.1.15 要 chromium v1229，test 1.61 要 v1228）。已在 [test-runner/package.json](test-runner/package.json) 用 `@playwright/cli@0.1.14` + npm `overrides` 把 `playwright`/`playwright-core` 统一到 **1.61.1**——两者共用一个 core、一个 chromium **v1228**，**无需软链等 hack**：`npm install` + `npx playwright install chromium` 即可。

---

## 7. 快速上手

```bash
# 前置（一次性）
cd test-runner && npm install   # package.json 的 overrides 自动统一 playwright-core 到 1.61.1
PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.npmmirror.com/binaries/playwright npx playwright install chromium
cd ../agent-service && cp .env.example .env  # 填 LLM_*
uv sync

# 起后端
uv run uvicorn automation_agent.main:app --reload

# 端到端（Swagger: /docs）
curl -X POST localhost:6102/api/v1/cases -H 'Content-Type: application/json' \
  -d '{"name":"t","natural_language":"添加3条待办并勾选第一条"}'
curl -X POST localhost:6102/api/v1/cases/1/runs       # 后台异步，返回 run_id
curl localhost:6102/api/v1/runs/1                      # 轮询，最终 status=passed
```

---

## 8. 开发与测试

```bash
cd agent-service
uv run pytest -v          # 12 用例，内存库秒级，不调 LLM/浏览器
```
覆盖：session TS 提取（4）、reporter 解析（4）、CRUD+404 映射（4）。

---

## 9. 状态 & 路线图

| 阶段 | 内容 | 状态 |
|---|---|---|
| Spike | 最小链路验证 | ✅（已重构进 src/） |
| M1–M4 | 后端骨架 + 探索 + 生成 + 运行闭环 | ✅ |
| **流程升级** | **agentic 探测驱动（逐步真实验证定位器）** | ✅ **端到端 PASS** |
| M5 | 前端：agent-web 上提 + AntD + Tailwind + React Query，用例表格/新建/编辑 + 运行抽屉(轮询状态/步骤/探测决策) | ✅ 已完成 |
| P1 | 失败自动修复循环、SSE 实时状态、MySQL/Alembic、多站点 | 📋 |

---

## 10. 关键设计决策

| 问题 | 决策 | 理由 |
|---|---|---|
| 生成方式 | **agentic 逐步探测**（非一次性生成） | 定位器经真实操作验证，不靠猜；playwright-cli 自动消歧 |
| 定位器 | 强制语义定位器（ref 不入脚本） | 稳定可移植 |
| LLM 编排 | 仅 LangChain（`with_structured_output` json_mode） | 兼容性最好 |
| skill 文档 | 放仓库根 `skills/`（开发参考） | 运行时不读；精华已进 prompts |
| 数据库 | SQLite + SQLAlchemy | 零运维，可迁 MySQL |

---

## 11. 深入阅读

- [后端设计 spec](docs/specs/2026-07-08-backend-mvp-design.md)
- [SPIKE_REPORT.md](agent-service/SPIKE_REPORT.md) — 链路验证 + 环境踩坑
- [services/run_service.py](agent-service/src/automation_agent/services/run_service.py) — agentic pipeline 编排
- [playwright/session.py](agent-service/src/automation_agent/playwright/session.py) — 会话封装 + TS 提取（核心机制）
- [prompts/locator.py](agent-service/src/automation_agent/prompts/locator.py) — 定位决策提示词
