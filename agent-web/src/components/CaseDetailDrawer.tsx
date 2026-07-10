import { useQuery } from '@tanstack/react-query'
import {
  Alert,
  Collapse,
  Descriptions,
  Drawer,
  Space,
  Steps,
  Table,
  Tag,
  Typography,
} from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useState } from 'react'
import { casesApi } from '../api/client'
import type { DecisionLog, PlanStep, RunOut, RunSource } from '../api/types'
import { useRun } from '../hooks/useRun'

// 生成模式的状态流转（固化模式跳过前 3 步，直接 running）
const FLOW = [
  { key: 'exploring', title: '探索页面' },
  { key: 'planning', title: '规划步骤' },
  { key: 'generating', title: '探测生成' },
  { key: 'running', title: '执行脚本' },
  { key: 'passed', title: '完成' },
]
const CURRENT_INDEX: Record<string, number> = {
  pending: 0, exploring: 0, planning: 1, generating: 2, running: 3,
  passed: 4, failed: 4, error: 4,
}
const STATUS_COLOR: Record<string, string> = {
  passed: 'success', failed: 'error', error: 'error',
  running: 'processing', generating: 'processing', planning: 'processing',
  exploring: 'processing', pending: 'default',
}
const TERMINAL = new Set(['passed', 'failed', 'error'])

interface Props {
  open: boolean
  caseId: number | null
  /** 触发运行时传入新 run id，自动选中并轮询 */
  initialRunId?: number | null
  onClose: () => void
}

/** 用例详情抽屉：上半历史运行列表，下半选中 run 的详情。 */
export function CaseDetailDrawer({ open, caseId, initialRunId, onClose }: Props) {
  const { data: runs = [] } = useQuery({
    queryKey: ['case-runs', caseId],
    queryFn: () => casesApi.runs(caseId!),
    enabled: caseId != null,
    // 有进行中的 run 时持续刷新（捕获状态变化与新 run）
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
      title: '来源',
      dataIndex: 'source',
      width: 84,
      render: (s: RunSource) => (
        <Tag color={s === 'pinned' ? 'blue' : 'purple'}>
          {s === 'pinned' ? '固化' : '生成'}
        </Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 110,
      render: (s: string) => <Tag color={STATUS_COLOR[s] || 'default'}>{s}</Tag>,
    },
    {
      title: '结果',
      dataIndex: 'passed',
      width: 70,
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
      title: '时间',
      dataIndex: 'started_at',
      render: (v: string) => new Date(v).toLocaleString(),
    },
  ]

  return (
    <Drawer title="用例运行详情" open={open} onClose={onClose} width={760} destroyOnClose>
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
        <RunDetail run={run} />
      ) : (
        <Typography.Text type="secondary">选择一次运行查看详情</Typography.Text>
      )}
    </Drawer>
  )
}

function RunDetail({ run }: { run: RunOut }) {
  const isPinned = run.source === 'pinned'
  const idx = CURRENT_INDEX[run.status] ?? -1
  const stepStatus =
    run.status === 'passed'
      ? 'finish'
      : run.status === 'failed' || run.status === 'error'
        ? 'error'
        : 'process'
  const planSteps: PlanStep[] = run.steps_plan?.plan?.steps ?? []
  const decisions: DecisionLog[] = run.steps_plan?.decisions ?? []

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Descriptions size="small" column={2} bordered>
        <Descriptions.Item label="运行">#{run.id}</Descriptions.Item>
        <Descriptions.Item label="来源">
          {isPinned ? '固化脚本（未调 AI）' : 'AI 生成'}
        </Descriptions.Item>
        <Descriptions.Item label="状态">
          <Tag color={STATUS_COLOR[run.status]}>{run.status}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="结果">
          {run.passed == null ? '—' : run.passed ? '通过' : '失败'}
        </Descriptions.Item>
        <Descriptions.Item label="脚本" span={2}>
          <Typography.Text code copyable>
            {run.script_path || '—'}
          </Typography.Text>
        </Descriptions.Item>
        {run.trace_path && (
          <Descriptions.Item label="trace" span={2}>
            <Typography.Text code>{run.trace_path}</Typography.Text>
          </Descriptions.Item>
        )}
      </Descriptions>

      {!isPinned && (
        <Steps
          size="small"
          current={idx}
          status={stepStatus as 'finish' | 'error' | 'process'}
          items={FLOW.map((f) => ({ title: f.title }))}
        />
      )}

      {run.error && (
        <Alert
          type="error"
          showIcon
          message="失败原因"
          description={
            <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{run.error}</pre>
          }
        />
      )}

      {planSteps.length > 0 && (
        <div>
          <Typography.Text strong>步骤计划</Typography.Text>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            {planSteps.map((s, i) => (
              <li key={i}>
                <Typography.Text code>[{s.action}]</Typography.Text> {s.intent}
              </li>
            ))}
          </ol>
        </div>
      )}

      {decisions.length > 0 && (
        <Collapse
          ghost
          items={[
            {
              key: 'decisions',
              label: `探测决策（${decisions.length} 步）`,
              children: (
                <ol style={{ paddingLeft: 20, margin: 0 }}>
                  {decisions.map((d) => (
                    <li key={d.step} style={{ marginBottom: 6 }}>
                      <Typography.Text type="secondary">
                        {d.step}. {d.intent}
                      </Typography.Text>
                      <br />
                      <Typography.Text code>
                        {d.decision.kind === 'interact'
                          ? `ref=${d.decision.ref}`
                          : d.decision.kind === 'assert'
                            ? `${d.decision.locator}.${d.decision.matcher}(${d.decision.expected})`
                            : 'skip'}
                      </Typography.Text>
                      {d.decision.reason && (
                        <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
                          — {d.decision.reason}
                        </Typography.Text>
                      )}
                    </li>
                  ))}
                </ol>
              ),
            },
          ]}
        />
      )}
    </Space>
  )
}
