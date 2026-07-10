import { useQuery } from '@tanstack/react-query'
import { Drawer, Empty, Spin } from 'antd'
import { casesApi } from '../api/client'
import { RunDetailBody } from './RunDetailBody'

interface Props {
  open: boolean
  caseId: number | null
  onClose: () => void
}

/** 运行日志抽屉：展示某用例最近一次运行的详情（步骤/探测决策/错误/脚本）。 */
export function LogDrawer({ open, caseId, onClose }: Props) {
  const { data: runs = [], isLoading } = useQuery({
    queryKey: ['case-runs', caseId],
    queryFn: () => casesApi.runs(caseId!),
    enabled: caseId != null,
  })
  const last = runs[0]

  return (
    <Drawer
      title="运行日志（最近一次）"
      open={open}
      onClose={onClose}
      width={760}
      destroyOnClose
    >
      {isLoading ? (
        <Spin />
      ) : last ? (
        <RunDetailBody run={last} />
      ) : (
        <Empty description="还没有运行记录" />
      )}
    </Drawer>
  )
}
