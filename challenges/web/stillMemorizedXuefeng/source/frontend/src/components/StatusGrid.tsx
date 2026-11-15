import { useCallback, useEffect, useRef, useState } from 'react'
import { STATUS_CODES, formatSeq } from '../challenge/statusCodes'
import { SITE_ASSETS } from '../assets/siteAssets'
import type { StatusSeq } from '../challenge/types'

type StatusGridProps = {
  /** 已触发的状态码序号集合。 */
  readonly triggered: ReadonlySet<StatusSeq>
  /** 悬浮/聚焦高亮的序号，用于与碎片列表联动。 */
  readonly activeSeq: StatusSeq | null
  readonly onActivate: (seq: StatusSeq | null) => void
  /** 点击已触发的 cell 时回调，用于放大查看图片。 */
  readonly onOpenImage: (seq: StatusSeq) => void
  /**
   * 点击「入口格」（如图中第 19 格）时回调：它会去请求一张被路由限制的图片，
   * 由服务端返回 403 并点亮对应的状态码（08 号 Forbidden）。
   */
  readonly onEntryClick: () => void
  /**
   * 选手上传的图片 —— 会作为**新的 cell** 追加在固定格子之后。
   *
   * 它们不属于 18 个状态码、也不计入进度，只是把选手自己上传的图摆在相册里。
   */
  readonly uploads?: readonly UploadedCell[]
}

/** 上传图片在清单里对应的一个格子。 */
export type UploadedCell = {
  readonly seq: number
  readonly name: string
  readonly code: number | string
  readonly imageUrl: string
}

/** 抖动动画时长（ms），需与 CSS 里 `.cell--shake` 的 animation 时长保持一致。 */
const SHAKE_DURATION_MS = 400

/**
 * 18 格状态码清单（design.md §6）。
 *
 * 只展示「编号 + 名称 + 是否已触发」，刻意不包含任何触发方法或提示（§6 硬性要求）。
 * 清单顺序直接来自 `STATUS_CODES`，与碎片序号同源（§8「共用同一数据源」）。
 *
 * 图片规则：序号 n 的格子显示第 n 张背景图（`SITE_ASSETS`，构建产物里的低清版本）。
 * 已触发 → 原图，且可点击放大；未触发 → 加 `.cell__img--blur` 做模糊并抖动提示未解锁。
 */
export function StatusGrid({
  triggered,
  activeSeq,
  onActivate,
  onOpenImage,
  onEntryClick,
  uploads = [],
}: StatusGridProps) {
  // 正在抖动中的序号（一次只抖一个；连点同一格会重置计时）。
  const [shakingSeq, setShakingSeq] = useState<StatusSeq | null>(null)
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 卸载时清理计时器，避免对已卸载组件 setState。
  useEffect(
    () => () => {
      if (shakeTimer.current !== null) {
        clearTimeout(shakeTimer.current)
      }
    },
    [],
  )

  const triggerShake = useCallback((seq: StatusSeq) => {
    if (shakeTimer.current !== null) {
      clearTimeout(shakeTimer.current)
    }
    // 先置 null 再置新值：连点同一格时能重新挂上动画类，抖动才会重播。
    setShakingSeq(null)
    requestAnimationFrame(() => {
      setShakingSeq(seq)
      shakeTimer.current = setTimeout(() => {
        setShakingSeq(null)
        shakeTimer.current = null
      }, SHAKE_DURATION_MS)
    })
  }, [])

  return (
    <ul className="grid" aria-label="HTTP 状态码清单">
      {STATUS_CODES.map((entry) => {
        const lit = triggered.has(entry.seq)
        // 入口格（如第 19 格）本身不是状态码，点击时触发的是另一格（08 号）。
        const entryTarget = entry.entrySeq ?? null
        // 入口格永远可点；普通格只有已触发才能点。
        const clickable = lit || entryTarget !== null
        const active = activeSeq === entry.seq
        const shaking = shakingSeq === entry.seq
        return (
          <li
            key={entry.seq}
            className={[
              'cell',
              lit ? 'cell--lit' : '',
              clickable ? 'cell--clickable' : '',
              shaking ? 'cell--shake' : '',
              active ? 'cell--active' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onMouseEnter={() => onActivate(entry.seq)}
            onMouseLeave={() => onActivate(null)}
            /* 已触发：点击放大；未触发：抖动一下表示尚未解锁（无文字提示） */
            onClick={
              // 入口格（不是状态码本身）→ 请求受限资源；已触发 → 放大；否则抖动
              entryTarget !== null
                ? () => onEntryClick()
                : lit
                  ? () => onOpenImage(entry.seq)
                  : () => triggerShake(entry.seq)
            }
            onKeyDown={
              clickable
                ? (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onOpenImage(entry.seq)
                    }
                  }
                : undefined
            }
            role={clickable ? 'button' : undefined}
            tabIndex={clickable ? 0 : undefined}
            aria-label={
              lit ? `${formatSeq(entry.seq)} ${entry.code} ${entry.name}，点击放大图片` : undefined
            }
          >
            <img
              className={['cell__img', lit ? '' : 'cell__img--blur'].filter(Boolean).join(' ')}
              src={SITE_ASSETS[entry.seq]}
              alt={lit ? `${entry.code} ${entry.name} 已触发` : `${entry.code} ${entry.name} 未触发`}
              loading="lazy"
              draggable={false}
            />
            <span className="cell__seq">{formatSeq(entry.seq)}</span>
            <span className="cell__code">{entry.code}</span>
            <span className="cell__name">{entry.name}</span>
            <span className="cell__state" aria-hidden="true">
              {lit ? '已触发' : '未触发'}
            </span>
            <span className="sr-only">{lit ? '已获得碎片' : '尚未获得碎片'}</span>
          </li>
        )
      })}

      {/*
        选手上传的图片：序号继续往后排（21、22…）。
        它们不是状态码，不进 18 块碎片；点击只看大图。
      */}
      {uploads.map((cell) => (
        <li
          key={`upload-${cell.seq}`}
          className={[
            'cell',
            'cell--upload',
            activeSeq === cell.seq ? 'cell--active' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onMouseEnter={() => onActivate(cell.seq)}
          onMouseLeave={() => onActivate(null)}
          onClick={() => onOpenImage(cell.seq)}
          role="button"
          tabIndex={0}
          aria-label={`${formatSeq(cell.seq)} 上传的图片 ${cell.name}，点击放大`}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              onOpenImage(cell.seq)
            }
          }}
        >
          <img
            className="cell__img"
            src={cell.imageUrl}
            alt={`上传的图片 ${cell.name}`}
            loading="lazy"
            draggable={false}
          />
          <span className="cell__seq">{formatSeq(cell.seq)}</span>
          <span className="cell__code">{String(cell.code)}</span>
          <span className="cell__name">{cell.name}</span>
          <span className="cell__state" aria-hidden="true">
            已上传
          </span>
        </li>
      ))}
    </ul>
  )
}
