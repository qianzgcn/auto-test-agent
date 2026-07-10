import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { message } from 'antd'
import { casesApi, projectsApi } from '../api/client'
import type { CaseCreate, CaseUpdate } from '../api/types'

/** 某项目下的用例列表（后端已聚合最近一次 run 的状态/耗时）。 */
export function useCases(projectId: number | undefined) {
  return useQuery({
    queryKey: ['cases', projectId],
    queryFn: () => projectsApi.cases(projectId!),
    enabled: projectId != null,
  })
}

export function useCreateCase(projectId: number | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CaseCreate) => projectsApi.createCase(projectId!, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cases', projectId] })
      message.success('用例已创建')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

export function useUpdateCase(projectId: number | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: CaseUpdate }) =>
      casesApi.update(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cases', projectId] })
      message.success('用例已更新')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

export function useDeleteCase(projectId: number | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => casesApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cases', projectId] })
      message.success('用例已删除')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

/** 某用例的历史运行记录。 */
export function useCaseRuns(caseId: number | undefined) {
  return useQuery({
    queryKey: ['case-runs', caseId],
    queryFn: () => casesApi.runs(caseId!),
    enabled: caseId != null,
  })
}
