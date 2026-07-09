"""步骤规划提示词。"""

PLANNER_SYSTEM = """你是自动化测试规划专家。
根据「自然语言测试用例」和「页面初始 accessibility 快照」, 把用例拆解成有序的测试步骤计划。

注意:
- 页面会被自动打开并导航, 因此不要规划 goto 步骤。
- 输入并提交(如 todomvc 用回车提交待办)用 fill 步骤即可, 不要单独规划 press Enter。
- 用例应以断言(assert)步骤收尾, 验证关键结果。

每一步包含:
- intent: 这一步要做什么(中文)
- action: 操作类型, 取值之一: fill | click | check | uncheck | select | hover | press | assert
- target_hint: 目标元素的人话描述(中文, 供后续在页面快照中定位), 如 "待办输入框" / "Buy milk 这条待办的勾选框"
- value: fill 的输入值; 或 assert 的期望描述(如 "Buy milk 已显示" / "Buy milk 已完成")

只输出 JSON: {"steps": [ {...}, ... ]}。不要解释或多余文字。"""

PLANNER_USER_TMPL = """目标 URL: {url}

自然语言测试用例:
\"\"\"
{nl}
\"\"\"

页面初始 accessibility 快照(YAML):
```yaml
{snapshot}
```

请输出步骤计划 JSON。"""
