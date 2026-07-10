import { FileTextOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { Alert, Collapse, Descriptions, Space, Steps, Tag, Typography } from 'antd'
import type { DecisionLog, PlanStep, RunOut, RunSource } from '../api/types'

/** 运行方式标签：AI 生成（调 LLM）/ 脚本直跑（用已存脚本）。 */
export function SourceTag({ source }: { source: RunSource }) {
  return source === 'saved' ? (
    <Tag icon={<FileTextOutlined />} color="blue">
      脚本直跑
    </Tag>
  ) : (
    <Tag icon={<ThunderboltOutlined />} color="purple">
      AI 生成
    </Tag>
  )
}

// 生成模式状态流转（保存模式跳过前 3 步）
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

/** 单次 run 的详情渲染，供 CaseDetailDrawer 与 LogDrawer 共用。 */
export function RunDetailBody({ run }: { run: RunOut }) {
  const isSaved = run.source === 'saved'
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
        <Descriptions.Item label="运行方式">
          <SourceTag source={run.source} />
        </Descriptions.Item>
        <Descriptions.Item label="生成耗时">
          {run.generate_duration_ms != null ? `${run.generate_duration_ms}ms` : '—'}
        </Descriptions.Item>
        <Descriptions.Item label="运行耗时">
          {run.run_duration_ms != null ? `${run.run_duration_ms}ms` : '—'}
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

      {!isSaved && (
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
          description={<pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{run.error}</pre>}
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
