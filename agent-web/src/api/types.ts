// 与后端 schemas/ 对齐的数据类型（字段名沿用后端 snake_case，省去前后端转换）。

// ---- 用例 ----
export interface TestCase {
  id: number
  name: string
  natural_language: string
  target_url: string
  created_at: string
  updated_at: string
}

export interface CaseCreate {
  name: string
  natural_language: string
  target_url?: string
}

export type CaseUpdate = Partial<CaseCreate>

// ---- 运行 ----
export type RunStatus =
  | 'pending'
  | 'exploring'
  | 'planning'
  | 'generating'
  | 'running'
  | 'passed'
  | 'failed'
  | 'error'

export interface PlanStep {
  intent: string
  action: string
  target_hint?: string
  value?: string
}

// locator_agent 对单步的决策（agentic 探测的产物）
export interface StepDecision {
  kind: 'interact' | 'assert' | 'skip'
  ref?: string
  locator?: string
  matcher?: string
  expected?: string
  reason?: string
}

export interface DecisionLog {
  step: number
  intent: string
  decision: StepDecision
}

// 后端 run.steps_plan 实际结构：{ plan: {steps}, decisions: [...] }
export interface StepsPlan {
  plan: { steps: PlanStep[] }
  decisions?: DecisionLog[]
}

export interface RunOut {
  id: number
  test_case_id: number
  status: RunStatus
  steps_plan: StepsPlan | null
  script_path: string | null
  passed: boolean | null
  error: string | null
  trace_path: string | null
  screenshot_path: string | null
  started_at: string
  finished_at: string | null
}

export interface RunCreated {
  run_id: number
  status: RunStatus
  message: string
}
