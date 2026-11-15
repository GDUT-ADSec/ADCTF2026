import { useCallback, useEffect, useMemo, useState } from 'react'
import { StatusGrid } from '../components/StatusGrid'
import { ImageModal } from '../components/ImageModal'
import type { PreviewTarget } from '../components/ImageModal'
import { ProgressPanel } from '../components/ProgressPanel'
import { GalleryUploader } from '../components/GalleryUploader'
import { fetchGallery } from '../challenge/galleryApi'
import type { UploadedCell } from '../components/StatusGrid'
import { requestRestrictedResource } from '../challenge/entryTrigger'
import { deriveProgress } from '../challenge/selectors'
import type { StatusSeq } from '../challenge/types'
import type { ChallengeState } from '../hooks/useChallenge'
import './ChallengePage.css'

type ChallengePageProps = {
  readonly challenge: ChallengeState
  /**
   * 仅预览模式使用：手动点亮一个状态码 / 清空进度。
   * 接入真实服务端时传 undefined，这两个入口与对应按钮都不会渲染。
   */
  readonly onPreviewPush?: () => void
  readonly onPreviewReset?: () => void
}

/**
 * 页面主体（design.md §6）：
 * - 顶部：标题 + 一行规则说明（不含任何触发方法）；
 * - 主体：18 格状态码清单，已触发项点亮；
 * - 右侧：进度自查面板（§5.3）。
 */
export function ChallengePage({
  challenge,
  onPreviewPush,
  onPreviewReset,
}: ChallengePageProps) {
  const [activeSeq, setActiveSeq] = useState<StatusSeq | null>(null)
  // 放大查看的目标；null 表示弹窗关闭。上传格子用 URL，内置格子用序号。
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null)
  // 选手上传的图片（作为额外格子追加在清单后面）；容器级共享，不再按会话过滤。
  const [uploads, setUploads] = useState<readonly UploadedCell[]>([])

  const reloadUploads = useCallback(async () => {
    try {
      const listing = await fetchGallery()
      setUploads(
        listing.uploads.map((item) => ({
          seq: item.seq,
          name: item.name,
          code: item.code,
          imageUrl: item.imageUrl,
        })),
      )
    } catch {
      // 读失败就保持现状，不打断页面
    }
  }, [])

  /**
   * 点击入口格（第 19 格）：请求那张被路由限制的图片，服务端返回 403 后，
   * 状态码激活逻辑会把 08 号 Forbidden 点亮 —— 所以这里只需要刷新一次进度。
   */
  const handleEntryClick = useCallback(() => {
    void requestRestrictedResource().then(() => {
      challenge.refresh()
    })
  }, [challenge])

  // 挂载时取一次上传列表
  useEffect(() => {
    void reloadUploads()
  }, [reloadUploads])

  /** 上传或删除后：刷新进度（201 靠这个点亮），同时刷新清单里的上传格子。 */
  const handleGalleryChange = useCallback(() => {
    challenge.refresh()
    void reloadUploads()
  }, [challenge, reloadUploads])

  /**
   * 按序号打开大图：上传格子（seq ≥ 21）没有内置配图，用后端给的 imageUrl；
   * 其余走 `SITE_ASSETS`。
   */
  const openPreviewBySeq = useCallback(
    (seq: StatusSeq) => {
      const cell = uploads.find((item) => item.seq === seq)
      setPreviewTarget(
        cell ? { kind: 'url', url: cell.imageUrl, title: cell.name } : { kind: 'seq', seq },
      )
    },
    [uploads],
  )

  // 页头与面板共用同一份派生结果，避免两处 n/18 出现偏差。
  const progress = useMemo(() => deriveProgress(challenge.snapshot), [challenge.snapshot])

  const triggered = useMemo(
    () => new Set<StatusSeq>(progress.triggeredSeqs),
    [progress.triggeredSeqs],
  )

  const { done, total } = progress
  const allDone = done === total
  const preview = Boolean(onPreviewPush || onPreviewReset)
  // 首次加载失败时不应渲染「18 个全暗格子」——那会被误读为「进度为 0」。
  const failedWithoutData = challenge.status === 'error' && challenge.snapshot === null

  return (
    <main className="page">
      <header className="hero">
        <p className="hero__eyebrow">HTTP 集邮册</p>
        <h1 className="hero__title">雪峰老师，我还记得你。</h1>
        <p className="hero__desc">
          这里有华闰珍藏的雪峰照片 ^ ^ 向服务器发送「HTTP Request」就给你看哦w
        </p>
        <p>你能集齐我的 {total} 张「雪峰」照片吗？</p>
        <div className="hero__stats">
          {challenge.status === 'loading' && <span className="badge">加载中…</span>}
          {challenge.status === 'error' && (
            <span className="badge badge--error">{challenge.error ?? '加载失败'}</span>
          )}
        </div>
      </header>

      <div className="layout">
        <section className="card" aria-label="状态码清单">
          <div className="card__head">
            <h2>Photo Gallery</h2>
            <div className="card__actions">
              {preview && onPreviewPush && (
                <button
                  type="button"
                  className="btn"
                  onClick={onPreviewPush}
                  disabled={allDone}
                  title="仅本地预览：模拟服务端推送一次触发事件"
                >
                  模拟触发
                </button>
              )}
              {preview && onPreviewReset && (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={onPreviewReset}
                  title="仅本地预览：清空当前进度"
                >
                  清空进度
                </button>
              )}
              <button
                type="button"
                className="btn btn--ghost"
                onClick={challenge.refresh}
                disabled={challenge.status === 'loading'}
              >
                刷新
              </button>
            </div>
          </div>
          {failedWithoutData ? (
            <p className="empty">
              进度加载失败：{challenge.error ?? '未知错误'}。这不代表进度为 0，请重试。
            </p>
          ) : challenge.snapshot === null ? (
            <p className="empty">正在加载进度…</p>
          ) : (
            <StatusGrid
              triggered={triggered}
              activeSeq={activeSeq}
              onActivate={setActiveSeq}
              onOpenImage={openPreviewBySeq}
              onEntryClick={handleEntryClick}
              uploads={uploads}
            />
          )}
        </section>

        <ProgressPanel
          snapshot={challenge.snapshot}
          updatedAt={challenge.updatedAt}
          activeSeq={activeSeq}
          onActivate={setActiveSeq}
        />
      </div>

      <GalleryUploader onChange={handleGalleryChange} onOpenImage={openPreviewBySeq} />

      <footer className="page__foot">
        {preview ? (
          <p>
            本页面为纯前端预览，数据来自本地 Mock，不与服务端交互；
            状态与事件接口已按设计文档预留。
          </p>
        ) : (
          <p>
            碎片按序号 01~18 排列，集齐 {total} 块后依次拼接即为完整 flag。
            若进度未变化，可对照右侧会话 ID 确认当前会话是否变化。
          </p>
        )}
      </footer>

      <ImageModal target={previewTarget} onClose={() => setPreviewTarget(null)} />
    </main>
  )
}

