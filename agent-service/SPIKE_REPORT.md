# 自动化测试 Agent — Spike 验证报告

> 日期：2026-07-07　　范围：最小可行链路（explore → plan → generate）

## 一句话结论

**不依赖大模型的整条链路（Python → `playwright-cli` → 真实浏览器 → accessibility snapshot 解析）已端到端验证通过。** 大模型调用部分代码已就绪（provider 无关，支持 DeepSeek / GLM / Qwen 等），填好 `agent-service/.env` 即可一键生成并运行测试脚本。

---

## 1. 本次做了什么

按「先打通最小链路」，验证整个项目**最大的技术风险**：
> LLM + playwright-cli 能否从一句自然语言用例，自动产出能 `npx playwright test` 跑 PASS 的 `.spec.ts`？

先剥掉 FastAPI / 前端 / DB，只实现 `explore → plan → generate` 这条核心链路。

## 2. 现状总览

| 环节 | 状态 | 说明 |
|---|---|---|
| Node 22 / Python 3.11 / uv 0.11 | ✅ | |
| `test-runner` 骨架 | ✅ | package.json + playwright.config.ts + generated/ |
| `@playwright/cli` 0.1.15 + `@playwright/test` 1.61.1 | ✅ | 本地安装在 test-runner |
| chromium 浏览器 | ✅ | npmmirror 镜像装 v1228 |
| **playwright-cli 驱动浏览器 + snapshot** | ✅ | Python 已能解析，见 §4 证据 |
| `browser.py`（playwright-cli 封装） | ✅ | open/snapshot/click/fill/press/check/screenshot |
| `llm.py`（LLM 客户端，provider 无关） | ⚠️ 代码就绪 | OpenAI 兼容，走 `.env`，**待填 key 验证** |
| `generator.py`（plan + generate prompt） | ⚠️ 代码就绪 | **待验证生成质量** |
| `run_spike.py`（串联入口，含配置预检） | ✅ | 待 key 后一键跑 |
| **`.env` 配置** | ❌ | 唯一阻塞：需你填 `LLM_API_KEY/BASE_URL/MODEL` |

## 3. 端到端数据流（spike 版）

```
run_spike.py
   │
   1. browser.explore(url)
        └─ subprocess: playwright-cli open --browser=chromium <url>
           playwright-cli 写出 .playwright-cli/page-<ts>.yml (accessibility tree)
        └─ 读 YAML → snapshot_yaml (含 role + name + ref)
   │
   2. generator.plan(url, nl, snapshot)
        └─ llm.chat_json() → LLM 输出步骤计划 JSON
           [{intent, action, target_role, target_name, value}, ...]
   │
   3. generator.generate_script(url, nl, plan, snapshot)
        └─ llm.chat() → LLM 输出 .spec.ts（铁律：用 getByRole/getByText，禁用 ref）
   │
   4. 写入 test-runner/generated/spike-<ts>-<slug>.spec.ts
        └─ 下一步: cd test-runner && npx playwright test generated/<file>
```

## 4. 关键验证点 + 证据

### 4.1 playwright-cli 能驱动浏览器（含 workaround）
首次 `playwright-cli open` 报错：默认 channel 找系统 Google Chrome。加 `--browser=chromium` 后又报缺 chrome-for-testing v1229。最终用软链解决（见 §5.3）。验证输出：
```
### Page
- Page URL: https://demo.playwright.dev/todomvc/#/
- Page Title: React • TodoMVC
### Snapshot
- [Snapshot](.playwright-cli/page-2026-07-07T12-40-00-492Z.yml)
```

### 4.2 snapshot 格式 → 语义定位器（设计成立）
snapshot 片段：
```yaml
- textbox "What needs to be done?" [active] [ref=e8]
- heading "todos" [level=1] [ref=e7]
- link "real TodoMVC app." [ref=e3] [cursor=pointer]
```
→ `ref=e8` 仅用于探索期操作；`role=textbox + name` 直接生成
`page.getByRole('textbox', { name: 'What needs to be done?' })`。**这是整套方案的核心假设，已验证成立。**

### 4.3 Python 封装可用
```bash
$ uv run python -c "from spike import browser; s=browser.explore('https://demo.playwright.dev/todomvc'); print(len(s.snapshot_yaml), s.snapshot_yaml.count('ref=e'))"
690 12
```

## 5. 踩坑与 workaround（高价值，后续必再遇到）

| # | 坑 | 解决 |
|---|---|---|
| 1 | `playwright install` 走微软 CDN，177MB 卡 26 分钟下不完 | `PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.npmmirror.com/binaries/playwright` 国内镜像，秒下 |
| 2 | `npm install -g @playwright/cli` 全局装 EACCES | 改**本地安装**到 test-runner/node_modules，不要 root |
| 3 | `@playwright/cli`(playwright-core 1.62-alpha) 要 chromium **v1229**，`@playwright/test` 1.61 要 **v1228**，npmmirror 没同步 v1229 cft | `ln -s chromium-1228 chromium-1229`（+ headless_shell）。两者都是 Chrome 149，CDP 兼容，跑通 |
| 4 | `playwright-cli open` 默认找系统 Chrome | 必须 `open --browser=chromium` |
| 5 | `open` 输出 `[Snapshot](file.yml)` 文件链接，`snapshot` 输出内联 ```` ```yaml ```` 块 | 解析器两种格式都识别（`browser.py` 已处理） |

## 6. 目录结构现状

```
auto-test-agent/
├── test-runner/                      # Node Playwright 执行项目
│   ├── package.json                  # @playwright/test + @playwright/cli
│   ├── playwright.config.ts          # testDir=./generated, trace+screenshot+video, JSON reporter
│   ├── generated/                    # 生成的 .spec.ts 落在这
│   └── .playwright-cli/              # playwright-cli daemon 的 snapshot/console 输出（gitignore）
│
├── agent-service/                    # Python 后端（uv 管理）
│   ├── pyproject.toml                # openai / pyyaml / pydantic / python-dotenv
│   ├── uv.lock
│   ├── .env.example                  # 复制为 .env 填入 LLM 凭证（支持任意 OpenAI 兼容 provider）
│   ├── spike/                        # 最小链路验证代码（后续重构进 src/automation_agent/）
│   │   ├── browser.py                # playwright-cli subprocess 封装 ✅已验证
│   │   ├── llm.py                    # LLM 客户端（OpenAI 兼容, provider 无关）⚠️待 key
│   │   ├── generator.py              # plan + generate prompt ⚠️待 key
│   │   └── run_spike.py              # 串联入口 ✅
│   └── SPIKE_REPORT.md               # 本报告
│
└── agent-web/                        # React 前端（待 spike 通过后改造）
    └── my-app/                       # 现有 Vite 模板，待上提 + 加 Tailwind/AntD
```

## 7. 验证方法（你来做）

代码 provider 无关，支持任何 OpenAI 兼容模型（DeepSeek / GLM / Qwen / Moonshot / OpenAI）。

**第 1 步 — 配置 `agent-service/.env`**（从 `.env.example` 复制）：
```env
LLM_API_KEY=你的key
LLM_BASE_URL=https://api.deepseek.com          # GLM 用: https://open.bigmodel.cn/api/paas/v4
LLM_MODEL=deepseek-chat                         # GLM 用: glm-4.6
```

**第 2 步 — 一键生成脚本：**
```bash
cd agent-service
uv run python -m spike.run_spike "在 todomvc 添加 3 条待办(Buy milk, Read book, Write code), 然后勾选第一条"
```
预期：打印「模型 → 探索页面 → 步骤计划（每步 action+role+name）→ 生成的 .spec.ts 预览 → 写入路径」。

**第 3 步 — 运行生成的脚本：**
```bash
cd ../test-runner
npx playwright test generated/<上一步打印的文件名>.spec.ts --reporter=list
```
预期：`1 passed`，并在 `test-runner/test-results/` 留下 trace/screenshot。

> 若缺 `.env`，`run_spike` 会在动浏览器前就报「配置错误: LLM_API_KEY is not set...」并退出，不会浪费时间。

## 8. 下一步路线（spike 验证通过后）

按既定架构推进，MVP 范围「到运行出结果」：

- **M1** 后端骨架：FastAPI + SQLAlchemy/SQLite + 用例 CRUD + LLM 封装（把 spike 的 llm/generator 重构进 `src/automation_agent/`）
- **M2** 浏览器探索：复用 spike 的 browser 模块
- **M3** 生成链路：plan → generate → 写 generated/
- **M4** 运行闭环：subprocess 调 `npx playwright test` + 解析 JSON reporter + trace/screenshot 入库 + FastAPI BackgroundTasks 异步
- **M5** 前端：agent-web 上提 + Tailwind + AntD，用例表格 + 新建 + 详情/运行结果
- **P1**（后续）：失败自动修复循环、SSE 实时状态、MySQL 迁移

## 9. 待确认

spike 端到端跑通后，是否立即进入 **M1 正式架构** 搭建。
