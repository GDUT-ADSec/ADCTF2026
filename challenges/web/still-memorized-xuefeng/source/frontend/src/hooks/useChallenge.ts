import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type {
  ChallengeLoadState,
  ChallengeSnapshot,
  ChallengeSource,
} from '../challenge/types'

export type ChallengeState = ChallengeLoadState & {
  /** 手动重新拉取一次快照；刷新期间保留旧快照，避免页面闪白。 */
  refresh: () => void
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : '加载进度失败'
}

/**
 * 把 `ChallengeSource` 适配成 React 状态。
 *
 * 职责边界（对应 design.md §5.3）：
 * - 挂载时 load 一次，卸载时取消请求；
 * - 若数据源支持 subscribe，则订阅服务端推送，事件到达后直接替换快照；
 * - 对外只暴露「状态 + refresh」，组件不接触任何网络细节。
 *
 * 实现说明：`loading` 不落进 state，而是用「已请求次数 vs 已结算次数」在渲染期推导。
 * 这样 effect 里只在异步回调中写状态，不会在同步阶段触发级联渲染。
 */
export function useChallenge(source: ChallengeSource): ChallengeState {
  const [snapshot, setSnapshot] = useState<ChallengeSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  // 已应用快照的「新鲜度」序号：推送与加载都自增，落地时若已被更新的数据覆盖就丢弃。
  const appliedSeq = useRef(0)

  // 每刷新一次自增；settledRequest 记录最近一次已产出结果（成功或失败）的请求号。
  const [request, setRequest] = useState(0)
  const [settledRequest, setSettledRequest] = useState(-1)

  useEffect(() => {
    const controller = new AbortController()
    let alive = true

    const loadSeq = ++appliedSeq.current

    source
      .load(controller.signal)
      .then((next) => {
        if (!alive || loadSeq < appliedSeq.current) {
          return
        }
        // flushSync：把这次状态更新同步刷到 DOM。
        //
        // 不加的话，首屏「加载中 → 已点亮」的切换会被批到下一个 tick，浏览器要先画
        // 一帧「进度 0/18、加载中」的中间态；更实际的问题是：无头浏览器 / 截图工具
        // 在请求回来的那一刻抓图，会抓到这张过渡帧（明明 200 已激活，却显示 0/18）。
        // 进度数据量很小、一次加载只触发一次，同步刷新的代价可以忽略。
        flushSync(() => {
          setSnapshot(next)
          setError(null)
          setUpdatedAt(Date.now())
          setSettledRequest(request)
        })
      })
      .catch((cause: unknown) => {
        if (!alive || controller.signal.aborted) {
          return
        }
        flushSync(() => {
          setError(describeError(cause))
          setSettledRequest(request)
        })
      })

    const unsubscribe = source.subscribe?.((next) => {
      if (!alive) {
        return
      }
      appliedSeq.current += 1
      flushSync(() => {
        setSnapshot(next)
        setError(null)
        setUpdatedAt(Date.now())
        setSettledRequest(request)
      })
    })

    return () => {
      alive = false
      controller.abort()
      unsubscribe?.()
    }
  }, [source, request])

  const refresh = useCallback(() => {
    setRequest((current) => current + 1)
  }, [])

  const status: ChallengeLoadState['status'] =
    settledRequest === request ? (error ? 'error' : 'ready') : 'loading'

  return { status, snapshot, error, updatedAt, refresh }
}

