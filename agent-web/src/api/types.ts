// 与后端 schemas/ 对齐的数据类型（字段名沿用后端 snake_case）。

// ---- 项目 ----
export interface Project {
  id: number
  name: string
  base_url: string
  created_at: string
  updated_at: string
}

export interface ProjectCreate {
  name: string
  base_url: string
}

export type ProjectUpdate = Partial<ProjectCreate>

// ---- 用例 ----
export interface TestCase {
  id: number
  project_id: number
  name: string
  natural_language: string
  pinned: boolean
  pinned_script_path: string | null
  pinned_at: string | null
  created_at: string
  updated_at: string
}

export interface CaseCreate {
  name: string
  natural_language: string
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

export type RunSource = 'generated' | 'pinned'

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
  source: RunSource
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
  status: string
  message: string
}
