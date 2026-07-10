import axios from 'axios'
import type {
  CaseCreate,
  CaseUpdate,
  ProjectCreate,
  ProjectUpdate,
  RunCreated,
  RunOut,
  TestCase,
  Project,
} from './types'

// baseURL 走 Vite 代理（/api → 后端 :6102）。
const http = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
})

// 统一把后端 { detail: "..." } 错误体展平成 Error，方便上层 message.error 展示。
http.interceptors.response.use(
  (r) => r,
  (err) => {
    const detail = err?.response?.data?.detail ?? err?.message ?? '请求失败'
    return Promise.reject(new Error(typeof detail === 'string' ? detail : JSON.stringify(detail)))
  },
)

// ---- 项目 ----
export const projectsApi = {
  list: () => http.get<Project[]>('/projects').then((r) => r.data),
  get: (id: number) => http.get<Project>(`/projects/${id}`).then((r) => r.data),
  create: (body: ProjectCreate) => http.post<Project>('/projects', body).then((r) => r.data),
  update: (id: number, body: ProjectUpdate) =>
    http.patch<Project>(`/projects/${id}`, body).then((r) => r.data),
  remove: (id: number) => http.delete(`/projects/${id}`),
  // 项目下用例
  cases: (projectId: number) =>
    http.get<TestCase[]>(`/projects/${projectId}/cases`).then((r) => r.data),
  createCase: (projectId: number, body: CaseCreate) =>
    http.post<TestCase>(`/projects/${projectId}/cases`, body).then((r) => r.data),
}

// ---- 用例（单条操作 + 历史 runs + 固化）----
export const casesApi = {
  get: (id: number) => http.get<TestCase>(`/cases/${id}`).then((r) => r.data),
  update: (id: number, body: CaseUpdate) =>
    http.patch<TestCase>(`/cases/${id}`, body).then((r) => r.data),
  remove: (id: number) => http.delete(`/cases/${id}`),
  runs: (id: number) => http.get<RunOut[]>(`/cases/${id}/runs`).then((r) => r.data),
  pin: (id: number) => http.post<TestCase>(`/cases/${id}/pin`).then((r) => r.data),
  unpin: (id: number) => http.post<TestCase>(`/cases/${id}/unpin`).then((r) => r.data),
  regenerate: (id: number) =>
    http.post<RunCreated>(`/cases/${id}/regenerate`).then((r) => r.data),
}

// ---- 运行 ----
export const runsApi = {
  trigger: (caseId: number) =>
    http.post<RunCreated>(`/cases/${caseId}/runs`).then((r) => r.data),
  get: (runId: number) => http.get<RunOut>(`/runs/${runId}`).then((r) => r.data),
}
