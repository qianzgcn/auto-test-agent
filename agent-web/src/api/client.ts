import axios from 'axios'
import type {
  CaseCreate,
  CaseUpdate,
  GroupCreate,
  GroupUpdate,
  ProjectCreate,
  ProjectUpdate,
  RunCreated,
  RunOut,
  TestCase,
  Project,
  Group,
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
  cases: (projectId: number) =>
    http.get<TestCase[]>(`/projects/${projectId}/cases`).then((r) => r.data),
  createCase: (projectId: number, body: CaseCreate) =>
    http.post<TestCase>(`/projects/${projectId}/cases`, body).then((r) => r.data),
}

// ---- 分组 ----
export const groupsApi = {
  list: (projectId: number) =>
    http.get<Group[]>(`/projects/${projectId}/groups`).then((r) => r.data),
  create: (projectId: number, body: GroupCreate) =>
    http.post<Group>(`/projects/${projectId}/groups`, body).then((r) => r.data),
  update: (id: number, body: GroupUpdate) =>
    http.patch<Group>(`/groups/${id}`, body).then((r) => r.data),
  remove: (id: number) => http.delete(`/groups/${id}`),
}

// ---- 用例（单条操作 + 历史 runs + 重新生成）----
export const casesApi = {
  get: (id: number) => http.get<TestCase>(`/cases/${id}`).then((r) => r.data),
  update: (id: number, body: CaseUpdate) =>
    http.patch<TestCase>(`/cases/${id}`, body).then((r) => r.data),
  remove: (id: number) => http.delete(`/cases/${id}`),
  runs: (id: number) => http.get<RunOut[]>(`/cases/${id}/runs`).then((r) => r.data),
  regenerate: (id: number) =>
    http.post<RunCreated>(`/cases/${id}/regenerate`).then((r) => r.data),
}

// ---- 运行 ----
export const runsApi = {
  trigger: (caseId: number) =>
    http.post<RunCreated>(`/cases/${caseId}/runs`).then((r) => r.data),
  get: (runId: number) => http.get<RunOut>(`/runs/${runId}`).then((r) => r.data),
}
