import { COLLECTIBLE_CODES, TOTAL_FRAGMENTS } from './statusCodes'
import type { ChallengeSnapshot, StatusSeq } from './types'

/**
 * 页面展示用的进度视图 —— 由快照派生，**页头与进度面板共用这一份**。
 *
 * 为什么需要它：页头与面板曾各自计算 n/18，一旦服务端返回重复序号或
 * 未知序号，两处数字会不一致（§5.3 的自查面板就失去意义）。
 * 这里把「去重、过滤未知序号、夹紧分母」三条规则收敛到唯一入口。
 *
 * 口径：只有 `COLLECTIBLE_CODES`（序号 1~18）参与统计；第 19 格是占位，
 * 服务端即使误传 seq 19 也会在这里被当作未知序号丢弃。
 */
export type ProgressView = {
  /** 去重、过滤非法值、按清单顺序排序后的已触发序号。 */
  readonly triggeredSeqs: readonly StatusSeq[]
  /** 已触发个数，等于 `triggeredSeqs.length`。 */
  readonly done: number
  /** 分母：快照值经校验后的结果，恒为 1~18。 */
  readonly total: number
  /** 百分比，0~100 的整数。 */
  readonly percent: number
  /** 序号 → 碎片；仅包含实际拿到碎片的序号。 */
  readonly fragments: Readonly<Partial<Record<StatusSeq, string>>>
}

const KNOWN_SEQS = new Set<StatusSeq>(COLLECTIBLE_CODES.map((entry) => entry.seq))

/** 分母兜底：非有限数或越界时回退到 18，避免出现 NaN%。 */
function resolveTotal(raw: number | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 1) {
    return TOTAL_FRAGMENTS
  }
  return Math.min(Math.trunc(raw), TOTAL_FRAGMENTS)
}

export function deriveProgress(snapshot: ChallengeSnapshot | null): ProgressView {
  if (snapshot === null) {
    return { triggeredSeqs: [], done: 0, total: TOTAL_FRAGMENTS, percent: 0, fragments: {} }
  }

  // 去重 + 剔除未知序号，再按清单顺序排序（与 STATUS_CODES 同源）。
  const unique = new Set(snapshot.triggeredSeqs.filter((seq) => KNOWN_SEQS.has(seq)))
  const triggeredSeqs = COLLECTIBLE_CODES.map((entry) => entry.seq).filter((seq) =>
    unique.has(seq),
  )

  const total = resolveTotal(snapshot.totalFragments)
  const done = triggeredSeqs.length
  const percent = total === 0 ? 0 : Math.min(100, Math.round((done / total) * 100))

  const fragments: Partial<Record<StatusSeq, string>> = {}
  for (const seq of triggeredSeqs) {
    const value = snapshot.fragments[seq]
    if (typeof value === 'string') {
      fragments[seq] = value
    }
  }

  return { triggeredSeqs, done, total, percent, fragments }
}
