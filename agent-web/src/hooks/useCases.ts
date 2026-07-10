import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { message } from 'antd'
import { casesApi, projectsApi } from '../api/client'
import type { CaseCreate, CaseUpdate, RunCreated } from '../api/types'

/** 某项目下的用例列表。 */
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

export function usePinCase(projectId: number | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => casesApi.pin(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cases', projectId] })
      message.success('已固化，后续运行将直接跑固化脚本（不调 AI）')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

export function useUnpinCase(projectId: number | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => casesApi.unpin(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cases', projectId] })
      message.success('已取消固化')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

/** 强制重新生成脚本（刷新固化）。 */
export function useRegenerate() {
  return useMutation({
    mutationFn: (id: number) => casesApi.regenerate(id),
    onSuccess: (data: RunCreated) =>
      message.success(data.message || '已提交，后台重新生成中'),
    onError: (e: Error) => message.error(e.message),
  })
}
