import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { message } from 'antd'
import { casesApi } from '../api/client'
import type { CaseCreate, CaseUpdate } from '../api/types'

// 用例列表（自动缓存、失焦不重拉）
export function useCases() {
  return useQuery({ queryKey: ['cases'], queryFn: casesApi.list })
}

export function useCreateCase() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CaseCreate) => casesApi.create(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cases'] })
      message.success('用例已创建')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

export function useUpdateCase() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: CaseUpdate }) => casesApi.update(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cases'] })
      message.success('用例已更新')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

export function useDeleteCase() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => casesApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cases'] })
      message.success('用例已删除')
    },
    onError: (e: Error) => message.error(e.message),
  })
}
