# 自动化测试 Agent

> 用自然语言写测试用例，AI 自动生成并在真实浏览器里运行 Playwright 测试脚本。

输入一句人话：

> 在 todomvc 添加 3 条待办(Buy milk, Read book, Write code), 然后勾选第一条

Agent 自动完成：**访问真实页面 → 探测元素 → 拆解步骤 → 生成 `.spec.ts` → 真实浏览器运行 → 结果入库**。每个定位器都经过真实交互验证，不靠快照猜测。

---

## 核心特性

- **自然语言驱动** — 无需手写脚本，描述意图即可生成可运行测试
- **agentic 探测生成** — 用 playwright-cli 真实操作页面，逐行收集经验证的代码
- **provider 无关** — 兼容 DeepSeek / GLM / Qwen / Moonshot / OpenAI 等 OpenAI 兼容模型
- **全栈闭环** — 前端管理 → 后端编排 → 真实浏览器执行 → 结果可追溯（trace / screenshot）

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | React 19 · Vite · AntD · Tailwind · React Query |
| 后端 | Python · FastAPI · LangChain · SQLAlchemy |
| 浏览器 | Playwright（`@playwright/cli` 探测 + `@playwright/test` 执行）|
| 模型 | OpenAI 兼容 LLM（DeepSeek / GLM / Qwen 等）|
| 数据库 | SQLite（可平滑迁移 MySQL）|

> 架构图、流程图、用例图、目录详解、设计决策见 [OVERVIEW.md](OVERVIEW.md)。

---

## 快速启动

### 环境要求

- Node.js ≥ 22
- Python ≥ 3.11
- [uv](https://docs.astral.sh/uv/)（Python 包管理器）

### 1. 安装 test-runner 依赖与浏览器

```bash
cd test-runner
npm install                      # 国内可加 --registry=https://registry.npmmirror.com 加速
# chromium 必须走国内镜像，否则官方 CDN 很慢
PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.npmmirror.com/binaries/playwright npx playwright install chromium
```

### 2. 配置并安装后端

```bash
cd agent-service
cp .env.example .env             # 编辑 .env，填入下方三项
uv sync
```

`.env` 支持任意 OpenAI 兼容模型：

```env
LLM_API_KEY=sk-xxx
LLM_BASE_URL=https://api.deepseek.com      # GLM: https://open.bigmodel.cn/api/paas/v4
LLM_MODEL=deepseek-chat                     # GLM: glm-4.6
```

### 3. 启动服务

```bash
# 终端 1 —— 后端（:6102）
cd agent-service
uv run uvicorn automation_agent.main:app --port 6102

# 终端 2 —— 前端（:6101）
cd agent-web
npm run dev
```

打开 **http://localhost:6101** ，点「新建用例」填写自然语言描述 → 点「运行」，即可在抽屉里看到探索 / 规划 / 生成 / 执行全过程与结果。

---

## 目录结构

```
auto-test-agent/
├── agent-web/       React 前端：用例管理操作台（表格 / 新建 / 运行抽屉）
├── agent-service/   Python FastAPI 后端：编排 + agentic 探测生成
├── test-runner/     Node Playwright：探测真实页面 + 执行生成的脚本
├── OVERVIEW.md      👈 架构 / 流程 / 用例图 / 设计决策（详细文档）
└── README.md        本文件
```

## 更多文档

- [OVERVIEW.md](OVERVIEW.md) — 整体架构、端到端流程图、用例图、目录详解、关键设计决策
- [agent-service/SPIKE_REPORT.md](agent-service/SPIKE_REPORT.md) — 最小链路验证报告与踩坑记录

## 被测站点

默认使用 https://demo.playwright.dev/todomvc/#/ 作为验证页面。
