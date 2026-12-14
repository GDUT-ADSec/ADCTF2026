import { useEffect, useRef } from 'react'
// 直接引用 bootstrap 的 ESM 构建：
// - 包根的 `main` 指向 CommonJS 产物，Vite 在 SSR 下不支持对它的具名导入；
// - 而默认导入又无法作用于 ESM 产物。
// 指定 ESM 文件后，「具名导入 Modal」在浏览器构建与 SSR/测试下都成立。
import { Modal } from 'bootstrap/dist/js/bootstrap.esm.js'
import { STATUS_CODES, formatSeq } from '../challenge/statusCodes'
import { SITE_ASSETS } from '../assets/siteAssets'
import type { StatusSeq } from '../challenge/types'

/**
 * 放大查看的目标：
 * - `seq`：18 个状态码格子，图片按序号从 `SITE_ASSETS` 取；
 * - `url`：选手上传的格子，图片地址直接来自后端，序号不在 `SITE_ASSETS` 里。
 */
export type PreviewTarget =
  | { readonly kind: 'seq'; readonly seq: StatusSeq }
  | { readonly kind: 'url'; readonly url: string; readonly title: string }

type ImageModalProps = {
  /** 要放大的目标；null 表示关闭。 */
  readonly target: PreviewTarget | null
  readonly onClose: () => void
}

const ENTRY_BY_SEQ = new Map(STATUS_CODES.map((entry) => [entry.seq, entry]))

/** 把目标解析成「图片地址 + 标题」；无法解析时返回 null（弹窗不显示内容）。 */
function resolvePreview(
  target: PreviewTarget | null,
): { readonly image: string; readonly title: string } | null {
  if (target === null) {
    return null
  }
  if (target.kind === 'url') {
    return { image: target.url, title: target.title }
  }
  const image = SITE_ASSETS[target.seq]
  if (!image) {
    return null
  }
  const entry = ENTRY_BY_SEQ.get(target.seq)
  return {
    image,
    title: entry ? `${formatSeq(entry.seq)} · ${entry.code} ${entry.name}` : '',
  }
}

/**
 * 放大查看已触发状态的图片（Bootstrap Modal）。
 *
 * 用 Bootstrap 的命令式 API（`new Modal(el).show()/hide()`），而不是
 * `data-bs-toggle`：React 里靠声明式状态驱动更可控，也避免和虚拟 DOM 打架。
 *
 * 实现上有个关键点：实例只能在挂载时创建一次。
 * 如果把 `onClose` 直接放进 effect 依赖，父组件的内联箭头函数每次渲染都会
 * 改变引用，effect 就会反复 dispose + 重建实例；而 Bootstrap 的实例会自行
 * 注册事件、管理 backdrop，来回重建会导致「点了关闭但残留 show 类、
 * 事件不再触发」的错乱（StrictMode 的双次挂载会放大这个问题）。
 * 因此这里用 ref 保存最新回调，effect 依赖保持为空，实例只建一次。
 */
export function ImageModal({ target, onClose }: ImageModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<InstanceType<typeof Modal> | null>(null)
  // 始终指向最新的 onClose，避免把它变成 effect 依赖。
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // 初始化实例（只跑一次）。
  useEffect(() => {
    const el = modalRef.current
    if (!el) {
      return
    }
    const instance = new Modal(el, { backdrop: true, keyboard: true })
    instanceRef.current = instance

    const handleHidden = () => onCloseRef.current()
    el.addEventListener('hidden.bs.modal', handleHidden)

    return () => {
      el.removeEventListener('hidden.bs.modal', handleHidden)
      instance.dispose()
      instanceRef.current = null
    }
  }, [])

  // target 变化时打开/关闭。以 DOM 上的实际状态为准，避免重复调用。
  useEffect(() => {
    const instance = instanceRef.current
    const el = modalRef.current
    if (!instance || !el) {
      return
    }
    const visible = el.classList.contains('show')
    if (target === null) {
      if (visible) {
        instance.hide()
      }
    } else if (!visible) {
      instance.show()
    }
  }, [target])

  const preview = resolvePreview(target)

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex={-1}
      aria-hidden="true"
      aria-labelledby="image-modal-title"
    >
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title" id="image-modal-title">
              {preview?.title ?? ''}
            </h5>
            {/* 走 Bootstrap 的 hide()，让「点×/按 Esc/点遮罩」都经过同一条
                关闭路径，最终由 hidden.bs.modal 统一回写父组件状态。 */}
            <button
              type="button"
              className="btn-close"
              aria-label="关闭"
              onClick={() => instanceRef.current?.hide()}
            />
          </div>
          <div className="modal-body p-0">
            {preview && (
              <img src={preview.image} alt={preview.title} className="modal-image" />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

