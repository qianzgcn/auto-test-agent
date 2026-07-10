import { EditOutlined, ReloadOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { Button, Drawer, Space, Table, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useState } from 'react'
import { casesApi } from '../api/client'
import type { RunOut, RunSource } from '../api/types'
import { useRun } from '../hooks/useRun'
import { RunDetailBody, SourceTag } from './RunDetailBody'

const TERMINAL = new Set(['passed', 'failed', 'error'])
const STATUS_COLOR: Record<string, string> = {
  passed: 'success', failed: 'error', error: 'error',
  running: 'processing', generating: 'processing', planning: 'processing',
  exploring: 'processing', pending: 'default',
}

interface Props {
  open: boolean
  caseId: number | null
  /** 触发运行时传入新 run id，自动选中并轮询 */
  initialRunId?: number | null
  onClose: () => void
  onEdit?: (caseId: number) => void
  onRegenerate?: (caseId: number) => void
}

/** 用例详情抽屉：历史运行列表（含耗时）+ 选中 run 详情；顶部可编辑/重新生成。 */
export function CaseDetailDrawer({
  open,
  caseId,
  initialRunId,
  onClose,
  onEdit,
  onRegenerate,
}: Props) {
  const { data: runs = [] } = useQuery({
    queryKey: ['case-runs', caseId],
    queryFn: () => casesApi.runs(caseId!),
    enabled: caseId != null,
    refetchInterval: (q) =>
      q.state.data?.some((r) => !TERMINAL.has(r.status)) ? 2000 : false,
  })

  const [selectedRunId, setSelectedRunId] = useState<number | null>(null)
  useEffect(() => {
    if (initialRunId != null) setSelectedRunId(initialRunId)
    else if (selectedRunId == null && runs.length) setSelectedRunId(runs[0].id)
  }, [initialRunId, runs, selectedRunId])

  const runQuery = useRun(selectedRunId)
  const run = runQuery.data

  const columns: TableColumnsType<RunOut> = [
    { title: '#', dataIndex: 'id', width: 56 },
    {
      title: '运行方式',
      dataIndex: 'source',
      width: 104,
      render: (s: RunSource) => <SourceTag source={s} />,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (s: string) => <Tag color={STATUS_COLOR[s] || 'default'}>{s}</Tag>,
    },
    {
      title: '结果',
      dataIndex: 'passed',
      width: 64,
      render: (p: boolean | null) =>
        p == null ? (
          '—'
        ) : p ? (
          <Typography.Text type="success">通过</Typography.Text>
        ) : (
          <Typography.Text type="danger">失败</Typography.Text>
        ),
    },
    {
      title: '生成',
      dataIndex: 'generate_duration_ms',
      width: 76,
      render: (v: number | null) => (v != null ? `${v}ms` : '—'),
    },
    {
      title: '运行',
      dataIndex: 'run_duration_ms',
      width: 76,
      render: (v: number | null) => (v != null ? `${v}ms` : '—'),
    },
    {
      title: '时间',
      dataIndex: 'started_at',
      render: (v: string) => new Date(v).toLocaleString(),
    },
  ]

  return (
    <Drawer
      title="用例详情"
      open={open}
      onClose={onClose}
      width={820}
      destroyOnClose
      extra={
        caseId != null && (
          <Space>
            {onRegenerate && (
              <Button
                icon={<ReloadOutlined />}
                onClick={() => onRegenerate(caseId)}
              >
                重新生成
              </Button>
            )}
            {onEdit && (
              <Button icon={<EditOutlined />} onClick={() => onEdit(caseId)}>
                编辑用例
              </Button>
            )}
          </Space>
        )
      }
    >
      <Typography.Text type="secondary">历史运行（{runs.length}）</Typography.Text>
      <Table<RunOut>
        size="small"
        rowKey="id"
        dataSource={runs}
        columns={columns}
        pagination={false}
        scroll={{ y: 220 }}
        rowSelection={{
          type: 'radio',
          selectedRowKeys: selectedRunId != null ? [selectedRunId] : [],
          onChange: (keys) => setSelectedRunId(keys[0] as number),
        }}
        onRow={(r) => ({ onClick: () => setSelectedRunId(r.id) })}
        style={{ margin: '8px 0 20px' }}
      />

      {run ? (
        <RunDetailBody run={run} />
      ) : (
        <Typography.Text type="secondary">选择一次运行查看详情</Typography.Text>
      )}
    </Drawer>
  )
}
