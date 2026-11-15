import { STATUS_CODES, formatSeq } from '../challenge/statusCodes'
import { deriveProgress } from '../challenge/selectors'
import type { ChallengeSnapshot, StatusSeq } from '../challenge/types'

type ProgressPanelProps = {
  readonly snapshot: ChallengeSnapshot | null
  /** 最近一次成功加载的时间戳（ms），null 表示尚未成功加载。 */
  readonly updatedAt: number | null
  readonly activeSeq: StatusSeq | null
  readonly onActivate: (seq: StatusSeq | null) => void
}

/** 序号 → 状态码条目，避免在渲染循环里反复线性查找。 */
const ENTRY_BY_SEQ = new Map(STATUS_CODES.map((entry) => [entry.seq, entry]))

function formatTime(timestamp: number | null): string {
  if (timestamp === null) {
    return '—'
  }
  return new Date(timestamp).toLocaleTimeString('zh-CN', { hour12: false })
}

/**
 * 进度自查面板（design.md §5.3）。
 * 所有计数与列表都经由 `deriveProgress` 派生，保证与页头数字同源。
 */
export function ProgressPanel({
  snapshot,
  updatedAt,
  activeSeq,
  onActivate,
}: ProgressPanelProps) {
  const { triggeredSeqs, done, total, percent, fragments } = deriveProgress(snapshot)

  return (
    <aside className="panel" aria-label="进度自查面板">
      <header className="panel__head">
        <h2>进度自查</h2>
        <span className="panel__time">最后更新 {formatTime(updatedAt)}</span>
      </header>

      <dl className="meta">
        <div className="meta__row">
          <dt>容器 ID</dt>
          <dd className="mono">{snapshot?.sessionId ?? '（尚未分配）'}</dd>
        </div>
        <div className="meta__row">
          <dt>已收集</dt>
          <dd>
            <strong className="progress__count">
              {done} / {total}
            </strong>
          </dd>
        </div>
      </dl>

      <div
        className="progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`已触发 ${done} / ${total} 个状态码`}
        aria-label="状态码触发进度"
      >
        <div className="progress__bar" style={{ width: `${percent}%` }} />
      </div>

      <section className="panel__section">
        <h3>已触发状态码</h3>
        {done === 0 ? (
          <p className="empty">尚未触发任何状态码。</p>
        ) : (
          <ul className="chips">
            {triggeredSeqs.map((seq) => {
              const entry = ENTRY_BY_SEQ.get(seq)
              if (!entry) {
                return null
              }
              return (
                <li key={seq}>
                  <button
                    type="button"
                    className={['chip', activeSeq === seq ? 'chip--active' : '']
                      .filter(Boolean)
                      .join(' ')}
                    onMouseEnter={() => onActivate(seq)}
                    onMouseLeave={() => onActivate(null)}
                    onFocus={() => onActivate(seq)}
                    onBlur={() => onActivate(null)}
                  >
                    <span className="mono">{formatSeq(seq)}</span>
                    <span>{entry.code}</span>
                    <span className="chip__name">{entry.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="panel__section">
        <h3>已获得碎片</h3>
        {done === 0 ? (
          <p className="empty">还没有碎片。</p>
        ) : (
          <ol className="fragments">
            {triggeredSeqs.map((seq) => (
              <li key={seq} className="fragments__item">
                <span className="fragments__seq mono">{formatSeq(seq)}</span>
                <code className="fragments__code">{fragments[seq] ?? '（暂无碎片）'}</code>
              </li>
            ))}
          </ol>
        )}
        <p className="hint">
          碎片按序号 01~18 排列，集齐 {total} 块后依次拼接即为完整 flag。
        </p>
      </section>
    </aside>
  )
}
