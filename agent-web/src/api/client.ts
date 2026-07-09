import axios from 'axios'
import type { CaseCreate, CaseUpdate, RunCreated, RunOut, TestCase } from './types'

// baseURL 走 Vite 代理（/api → 后端 :6102），生产构建时需改为绝对后端地址或反代。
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

// ---- 用例 CRUD ----
export const casesApi = {
  list: () => http.get<TestCase[]>('/cases').then((r) => r.data),
  get: (id: number) => http.get<TestCase>(`/cases/${id}`).then((r) => r.data),
  create: (body: CaseCreate) => http.post<TestCase>('/cases', body).then((r) => r.data),
  update: (id: number, body: CaseUpdate) =>
    http.patch<TestCase>(`/cases/${id}`, body).then((r) => r.data),
  remove: (id: number) => http.delete(`/cases/${id}`),
}

// ---- 运行 ----
export const runsApi = {
  trigger: (caseId: number) =>
    http.post<RunCreated>(`/cases/${caseId}/runs`).then((r) => r.data),
  get: (runId: number) => http.get<RunOut>(`/runs/${runId}`).then((r) => r.data),
}
