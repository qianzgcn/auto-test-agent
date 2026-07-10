// 表格展示用的格式化与状态映射。

/** 毫秒 → 友好耗时：500ms / 12.3s / 2.0m。null 显 '-'。 */
export function formatDuration(ms: number | null | undefined): string {
  if (ms == null) return '-'
  if (ms < 1000) return `${ms}ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`
  return `${(ms / 60_000).toFixed(1)}m`
}

export interface StatusMeta {
  label: string
  color: string // AntD Tag color
}

/** 后端 run 状态 → 表格展示的聚合状态（未运行/排队中/生成中/执行中/成功/失败）。 */
export function runStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) return { label: '未运行', color: 'default' }
  switch (status) {
    case 'pending':
      return { label: '排队中', color: 'default' }
    case 'exploring':
    case 'planning':
    case 'generating':
      return { label: '生成中', color: 'processing' }
    case 'running':
      return { label: '执行中', color: 'processing' }
    case 'passed':
      return { label: '成功', color: 'success' }
    case 'failed':
    case 'error':
      return { label: '失败', color: 'error' }
    default:
      return { label: status, color: 'default' }
  }
}
