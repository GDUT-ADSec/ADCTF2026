/**
 * 前端与服务端之间的数据契约。
 */

/** 状态码在清单中的序号。可收集的是 1~18；第 19 格是页面入口格，不参与进度。 */
export type StatusSeq = number

/** 清单中的一项状态码（design.md §3.1）。 */
export type StatusEntry = {
  readonly seq: StatusSeq
  /** HTTP 状态码本身，如 404。 */
  readonly code: number | string
  /** 状态码名称，如 Not Found。 */
  readonly name: string
  /**
   * 点击这一格时，实际会被激活的那一格的序号（默认就是它自己）。
   *
   * 只有「入口格」才需要它：第 19 格（`???`）本身不是状态码，点它会去请求一张
   * 被后端路由限制的图片，服务器返回 403，因此点亮的是 08 号 Forbidden。
   */
  readonly entrySeq?: StatusSeq
}

/**
 * 已获得碎片：key 为 `StatusSeq`，value 为 `FLAGPART..` 片段（design.md §4.2）。
 *
 * 用 `Partial` 是刻意的：服务端只会下发已触发序号的碎片，未触发项没有值。
 * 之前写成 `Record<StatusSeq, string>` 会让类型声称「任意序号都有碎片」，
 * 与运行时不符，也会让调用方误以为不需要兜底。
 */
export type FragmentMap = Readonly<Partial<Record<StatusSeq, string>>>

/** 一次进度快照，即「当前会话在服务端的全部可见状态」（design.md §5.3）。 */
export type ChallengeSnapshot = {
  /** 当前会话标识；服务端尚未下发时为 null。 */
  readonly sessionId: string | null
  /** 已触发的状态码序号；顺序无关，页面始终按清单顺序渲染。 */
  readonly triggeredSeqs: readonly StatusSeq[]
  /** 已获得的 flag 碎片。 */
  readonly fragments: FragmentMap
  /** 碎片总数，固定 18，用于「n / 18」与完整性校验（design.md §4.1）。 */
  readonly totalFragments: number
}

/**
 * 选手上传到后端的一张图片（`GET /api/gallery` 的 `uploads` 项）。
 *
 * 字段与清单里其它格子对齐（seq / code / name），额外带上图片地址与作者会话。
 * `seq` 从 21 开始递增（1~20 是题目自带资产）。
 */
export type GalleryUpload = {
  readonly seq: number
  readonly code: number | string
  readonly name: string
  /** 图片真实地址，形如 `/gallery-assets/upload-21.jpg`。 */
  readonly imageUrl: string
  readonly mime: string
  readonly size: number
  readonly uploadedAt: string | null
  /** 磁盘上的文件名，DELETE 用它定位。 */
  readonly fileName: string
  /** 实体标签，DELETE 时必须放进 `If-Match`，否则服务端返回 412。 */
  readonly etag: string
}

/** `GET /api/gallery` 的响应。 */
export type GalleryListing = {
  readonly builtin: readonly GalleryUpload[]
  readonly uploads: readonly GalleryUpload[]
  readonly total: number
  readonly limits: {
    readonly maxUploadBytes: number
    readonly maxUploads: number
    readonly usedUploads: number
  }
}

/** 进度事件监听器：服务端推送与轮询复用同一个出口。 */
export type ChallengeListener = (snapshot: ChallengeSnapshot) => void

/**
 * 状态源接口 —— 前端唯一需要「接服务端」的接缝。
 *
 * - `load()`：拉取一次快照。接后端时在此发起带 cookie 的请求（如 `GET /api/progress`）。
 * - `subscribe()`：可选，服务端主动推送时实现（SSE / WebSocket），返回取消订阅函数。
 */
export type ChallengeSource = {
  load(signal?: AbortSignal): Promise<ChallengeSnapshot>
  subscribe?(listener: ChallengeListener): () => void
}

/** 加载状态机的三种取值。 */
export type ChallengeLoadStatus = 'loading' | 'ready' | 'error'

/** `useChallenge` 对外暴露的完整状态。 */
export type ChallengeLoadState = {
  readonly status: ChallengeLoadStatus
  /** 最近一次成功加载的快照；刷新期间保留旧值，避免页面闪烁。 */
  readonly snapshot: ChallengeSnapshot | null
  readonly error: string | null
  /** 最近一次成功加载的时间戳（ms），用于展示「最后更新」。 */
  readonly updatedAt: number | null
}

