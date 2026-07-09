import { Alert, Collapse, Descriptions, Drawer, Space, Steps, Tag, Typography } from 'antd'
import type { RunOut, RunStatus } from '../api/types'

// 生成流水线的四个阶段（对应后端 exploring→planning→generating→running）
const STATUS_FLOW: { key: RunStatus; title: string }[] = [
  { key: 'exploring', title: '探索页面' },
  { key: 'planning', title: '规划步骤' },
  { key: 'generating', title: '生成脚本' },
  { key: 'running', title: '执行测试' },
]

// 把状态映射到 Steps 的 current 索引（passed/failed/error 视为走完全程）
const CURRENT_INDEX: Record<string, number> = {
  pending: -1,
  exploring: 0,
  planning: 1,
  generating: 2,
  running: 3,
  passed: 4,
  failed: 4,
  error: 4,
}

function StatusTag({ status }: { status: RunStatus }) {
  const color: Record<string, string> = {
    pending: 'default',
    exploring: 'processing',
    planning: 'processing',
    generating: 'processing',
    running: 'processing',
    passed: 'success',
    failed: 'error',
    error: 'error',
  }
  return <Tag color={color[status] ?? 'default'}>{status}</Tag>
}

interface Props {
  open: boolean
  run: RunOut | undefined
  onClose: () => void
}

/** 运行结果抽屉：展示状态流转、步骤计划、生成脚本/trace 路径、失败原因。 */
export function RunDrawer({ open, run, onClose }: Props) {
  const idx = run ? (CURRENT_INDEX[run.status] ?? -1) : -1
  const stepStatus =
    run?.status === 'passed'
      ? 'finish'
      : run?.status === 'failed' || run?.status === 'error'
        ? 'error'
        : 'process'

  const planSteps = run?.steps_plan?.plan?.steps ?? []
  const decisions = run?.steps_plan?.decisions ?? []

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={560}
      title={run ? `运行 #${run.id} 详情` : '运行详情'}
    >
      {run && (
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="状态">
              <StatusTag status={run.status} />
            </Descriptions.Item>
            <Descriptions.Item label="结果">
              {run.passed === null ? '—' : run.passed ? '✅ 通过' : '❌ 失败'}
            </Descriptions.Item>
            <Descriptions.Item label="开始时间">
              {new Date(run.started_at).toLocaleString()}
            </Descriptions.Item>
            {run.finished_at && (
              <Descriptions.Item label="结束时间">
                {new Date(run.finished_at).toLocaleString()}
              </Descriptions.Item>
            )}
          </Descriptions>

          <Steps
            size="small"
            current={idx}
            status={stepStatus as 'finish' | 'error' | 'process'}
            items={STATUS_FLOW.map((s) => ({ key: s.key, title: s.title }))}
          />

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

          {run.script_path && (
            <Descriptions column={1} size="small">
              <Descriptions.Item label="生成脚本">{run.script_path}</Descriptions.Item>
            </Descriptions>
          )}

          {run.error && (
            <Alert type="error" message="失败原因" description={run.error} showIcon />
          )}

          {run.trace_path && (
            <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
              查看 trace：在 test-runner 目录执行
              <br />
              <Typography.Text code>
                npx playwright show-trace {run.trace_path}
              </Typography.Text>
            </Typography.Paragraph>
          )}
        </Space>
      )}
    </Drawer>
  )
}
