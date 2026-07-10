import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { message } from 'antd'
import { groupsApi } from '../api/client'
import type { GroupCreate, GroupUpdate } from '../api/types'

export function useGroups(projectId: number | undefined) {
  return useQuery({
    queryKey: ['groups', projectId],
    queryFn: () => groupsApi.list(projectId!),
    enabled: projectId != null,
  })
}

export function useCreateGroup(projectId: number | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: GroupCreate) => groupsApi.create(projectId!, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups', projectId] })
      message.success('分组已创建')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

export function useUpdateGroup(projectId: number | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: GroupUpdate }) =>
      groupsApi.update(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups', projectId] })
      message.success('分组已更新')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

export function useDeleteGroup(projectId: number | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => groupsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups', projectId] })
      qc.invalidateQueries({ queryKey: ['cases', projectId] }) // 用例 group_id 可能被置空
      message.success('分组已删除')
    },
    onError: (e: Error) => message.error(e.message),
  })
}
