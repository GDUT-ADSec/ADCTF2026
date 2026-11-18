import { useCallback, useEffect, useRef, useState } from 'react'
import { deleteGalleryImage, fetchGallery, uploadGalleryImage } from '../challenge/galleryApi'
import type { GalleryListing, GalleryUpload } from '../challenge/types'
import { formatSeq } from '../challenge/statusCodes'

type GalleryUploaderProps = {
  /** 上传/删除成功后通知页面：刷新进度（201 靠它点亮），并重新拉取清单里的上传格子。 */
  readonly onChange: () => void
  /** 打开大图。 */
  readonly onOpenImage: (seq: number) => void
}

function formatBytes(size: number): string {
  if (size < 1024) {
    return `${size} B`
  }
  return `${(size / 1024).toFixed(1)} KB`
}

/**
 * 「我的相册」卡片：上传图片、查看自己上传的格子、删除自己的图片。
 *
 * 上传的图片会**作为新的 cell 出现在清单里**（序号从 21 往后排），
 * 由 `ChallengePage` 把 `uploads` 合并进格子列表渲染。
 */
export function GalleryUploader({ onChange, onOpenImage }: GalleryUploaderProps) {
  const [listing, setListing] = useState<GalleryListing | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const refresh = useCallback(async () => {
    try {
      setListing(await fetchGallery())
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '读取相册失败')
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const uploads = listing?.uploads ?? []
  const limits = listing?.limits
  const full = limits ? limits.usedUploads >= limits.maxUploads : false

  const handlePick = useCallback(() => inputRef.current?.click(), [])

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0]
      if (!file) {
        return
      }
      if (limits && file.size > limits.maxUploadBytes) {
        setMessage(`图片超过 ${formatBytes(limits.maxUploadBytes)} 上限`)
        return
      }
      setBusy(true)
      setMessage(null)
      try {
        const result = await uploadGalleryImage(file)
        if (!result.ok) {
          setMessage(result.error)
        } else {
          setMessage(`已上传：${result.item.name}`)
          onChange()
        }
      } finally {
        if (inputRef.current) {
          inputRef.current.value = ''
        }
        await refresh()
        setBusy(false)
      }
    },
    [limits, onChange, refresh],
  )

  const handleDelete = useCallback(
    async (item: GalleryUpload) => {
      setBusy(true)
      setMessage(null)
      try {
        const result = await deleteGalleryImage(item.fileName, item.etag)
        setMessage(result.ok ? `已删除：${item.name}` : result.error)
        if (result.ok) {
          // 删除成功也要通知父组件：清单里的那个格子要跟着消失
          onChange()
        }
      } finally {
        await refresh()
        setBusy(false)
      }
    },
    [onChange, refresh],
  )

  return (
    <section className="card gallery" aria-label="我的相册">
      <div className="card__head">
        <h2>我的相册</h2>
        <div className="card__actions">
          <button
            type="button"
            className="btn"
            onClick={handlePick}
            disabled={busy || full}
            title={full ? '已达每个会话的上传上限' : '上传一张图片'}
          >
            {busy ? '处理中…' : '上传图片'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => void handleFiles(event.target.files)}
          />
        </div>
      </div>

      <p className="gallery__meta">
        {limits
          ? `已上传 ${limits.usedUploads} / ${limits.maxUploads} 张 · 单张上限 ${formatBytes(limits.maxUploadBytes)}`
          : '正在读取相册…'}
      </p>
      {message ? <p className="gallery__msg">{message}</p> : null}

      {uploads.length === 0 ? (
        <p className="empty">还没有上传过图片。</p>
      ) : (
        <ul className="gallery__list">
          {uploads.map((item) => (
            <li key={item.fileName} className="gallery__item">
              <button
                type="button"
                className="gallery__thumb"
                onClick={() => onOpenImage(item.seq)}
                title="查看大图"
              >
                <img src={item.imageUrl} alt={item.name} loading="lazy" draggable={false} />
              </button>
              <div className="gallery__info">
                <span className="mono gallery__seq">{formatSeq(item.seq)}</span>
                <span className="gallery__name">{item.name}</span>
                <span className="gallery__size">{formatBytes(item.size)}</span>
              </div>
              <button
                type="button"
                className="btn btn--ghost gallery__delete"
                onClick={() => void handleDelete(item)}
                disabled={busy}
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
