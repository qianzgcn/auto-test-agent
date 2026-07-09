import { useQuery } from '@tanstack/react-query'
import { runsApi } from '../api/client'

// 终态：到了这些状态就停止轮询
const TERMINAL = new Set(['passed', 'failed', 'error'])

/**
 * 轮询某次 run 的状态。
 * 未到终态时每 1.5s 刷新一次；到达终态自动停止。
 * runId 为 null 时不发起请求（用于抽屉关闭态）。
 */
export function useRun(runId: number | null) {
  return useQuery({
    queryKey: ['run', runId],
    queryFn: () => runsApi.get(runId!),
    enabled: runId != null,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status && TERMINAL.has(status) ? false : 1500
    },
  })
}
