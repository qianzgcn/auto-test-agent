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

// ---- 分组 ----
export interface Group {
  id: number
  project_id: number
  name: string
  created_at: string
}

export interface GroupCreate {
  name: string
}

export type GroupUpdate = Partial<GroupCreate>

// ---- 用例（CaseOut 含最近一次 run 的聚合字段）----
export interface TestCase {
  id: number
  project_id: number
  group_id: number | null
  group_name: string | null
  name: string
  natural_language: string
  need_generate: boolean
  saved_script_path: string | null
  saved_at: string | null
  created_at: string
  updated_at: string
  // 最近一次 run 的聚合
  last_run_status: string | null
  last_run_at: string | null
  last_generate_duration_ms: number | null
  last_run_duration_ms: number | null
}

export interface CaseCreate {
  name: string
  natural_language: string
  group_id?: number | null
}

export interface CaseUpdate {
  name?: string
  natural_language?: string
  group_id?: number | null
  need_generate?: boolean
}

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

export type RunSource = 'generated' | 'saved'

export interface PlanStep {
  intent: string
  action: string
  target_hint?: string
  value?: string
}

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

export interface StepsPlan {
  plan: { steps: PlanStep[] }
  decisions?: DecisionLog[]
}

export interface RunOut {
  id: number
  test_case_id: number
  status: RunStatus
  source: RunSource
  generate_duration_ms: number | null
  run_duration_ms: number | null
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
