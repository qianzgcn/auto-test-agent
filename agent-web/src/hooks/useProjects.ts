import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { message } from 'antd'
import { projectsApi } from '../api/client'
import type { ProjectCreate, ProjectUpdate } from '../api/types'

export function useProjects() {
  return useQuery({ queryKey: ['projects'], queryFn: projectsApi.list })
}

export function useCreateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: ProjectCreate) => projectsApi.create(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] })
      message.success('项目已创建')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

export function useUpdateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ProjectUpdate }) =>
      projectsApi.update(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] })
      message.success('项目已更新')
    },
    onError: (e: Error) => message.error(e.message),
  })
}

export function useDeleteProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => projectsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] })
      // 用例列表也要刷新（当前项目可能被删）
      qc.invalidateQueries({ queryKey: ['cases'] })
      message.success('项目已删除')
    },
    onError: (e: Error) => message.error(e.message),
  })
}
