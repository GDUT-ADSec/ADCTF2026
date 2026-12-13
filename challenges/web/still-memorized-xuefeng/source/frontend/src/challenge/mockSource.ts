import { COLLECTIBLE_CODES, TOTAL_FRAGMENTS, formatSeq } from './statusCodes'
import type {
  ChallengeListener,
  ChallengeSnapshot,
  ChallengeSource,
  StatusSeq,
} from './types'

/**
 * 纯前端 Mock 数据源 —— 仅供本地预览与冒烟测试使用。
 *
 * 真实页面已切到 `httpSource`（GET /api/progress）。保留它是因为：
 * 1. `npm test` 用它验证 hook 的 load/subscribe 行为，不需要起后端；
 * 2. 想在没有后端时快速看页面，把 App 里的数据源换回来即可。
 *
 * 口径：碎片与 push 候选都只取 `COLLECTIBLE_CODES`（序号 1~18），
 * 第 19 格是预留的占位格，永远不会被 mock 点亮。
 */

/** Mock 延迟，用于观察 loading 态。 */
const MOCK_DELAY_MS = 220

/** 预览初始已触发的序号，让页面同时存在「点亮」与「未点亮」两种格子。 */
const INITIAL_SEQUENCES: readonly StatusSeq[] = [2, 6, 9, 14, 18]

function abortError(): Error {
  return new DOMException('请求已取消', 'AbortError')
}

/** 简易 FNV-1a，仅用于生成风格一致的 mock 校验位，非真实校验算法。 */
function checksum(input: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** 生成某序号对应的 mock 碎片，形状对齐 design.md §4.2：FLAGPART{序号}-{片段}-{校验值}。 */
function mockFragment(seq: StatusSeq): string {
  const label = formatSeq(seq)
  const content = `m0ck${label}`
  return `FLAGPART${label}-${content}-${checksum(`${label}:${content}`)}`
}

/** 18 块 mock 碎片，按序号索引。真实实现里由服务端下发，前端不做拼接校验。 */
const MOCK_FRAGMENTS: Readonly<Record<StatusSeq, string>> = Object.fromEntries(
  COLLECTIBLE_CODES.map((entry) => [entry.seq, mockFragment(entry.seq)]),
)

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export class MockChallengeSource implements ChallengeSource {
  private sessionId: string = 'preview-session-local'
  private triggered = new Set<StatusSeq>(INITIAL_SEQUENCES)
  private readonly listeners = new Set<ChallengeListener>()

  /** 拉取一次快照；模拟网络延迟并支持取消。 */
  async load(signal?: AbortSignal): Promise<ChallengeSnapshot> {
    await delay(MOCK_DELAY_MS, signal)
    return this.snapshot()
  }

  /** 订阅服务端推送。返回取消订阅函数。 */
  subscribe(listener: ChallengeListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * 模拟一次服务端推送：随机点亮一个尚未触发的状态码。
   * 仅用于本地预览，验证「事件 → 页面自动更新」这条链路。
   */
  push(): void {
    const pending = COLLECTIBLE_CODES.map((entry) => entry.seq).filter(
      (seq) => !this.triggered.has(seq),
    )
    if (pending.length === 0) {
      return
    }
    const next = pending[Math.floor(Math.random() * pending.length)]
    this.triggered.add(next)
    this.emit()
  }

  /** 模拟「换一个空会话」：清空进度并推送。 */
  reset(): void {
    this.triggered = new Set<StatusSeq>()
    this.emit()
  }

  private emit(): void {
    const snapshot = this.snapshot()
    for (const listener of this.listeners) {
      listener(snapshot)
    }
  }

  private snapshot(): ChallengeSnapshot {
    const triggeredSeqs = [...this.triggered].sort((left, right) => left - right)
    const fragments: Record<StatusSeq, string> = {}
    for (const seq of triggeredSeqs) {
      fragments[seq] = MOCK_FRAGMENTS[seq]
    }
    return {
      sessionId: this.sessionId,
      triggeredSeqs,
      fragments,
      totalFragments: TOTAL_FRAGMENTS,
    }
  }
}

/** 全局唯一的预览数据源；接入真实服务端时在这里替换实现。 */
export const mockSource = new MockChallengeSource()

