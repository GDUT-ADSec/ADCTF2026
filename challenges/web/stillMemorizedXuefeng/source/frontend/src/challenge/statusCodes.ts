import type { StatusEntry, StatusSeq } from './types'

/**
 * 状态码清单 —— 全局唯一顺序表（docs/design.md §3.1）。
 *
 * 页面清单、碎片序号、进度统计全部从这份数组派生
 * 「页面清单与碎片序号共用同一数据源」，因此不要在别处再写第二份顺序表。
 * seq19: 不表示任何一个状态码的触发状态，就是一个按钮
 */
export const STATUS_CODES: readonly StatusEntry[] = [
  { seq: 1, code: 101, name: 'Switching Protocol' },
  { seq: 2, code: 200, name: 'OK' },
  { seq: 3, code: 201, name: 'Created' },
  { seq: 4, code: 301, name: 'Moved Permanently' },
  { seq: 5, code: 307, name: 'Temporary Redirect' },
  { seq: 6, code: 400, name: 'Bad Request' },
  { seq: 7, code: 401, name: 'Unauthorized' },
  { seq: 8, code: 403, name: 'Forbidden' },
  { seq: 9, code: 404, name: 'Not Found' },
  { seq: 10, code: 405, name: 'Method Not Allowed' },
  { seq: 11, code: 409, name: 'Conflict' },
  { seq: 12, code: 411, name: 'Length Required' },
  { seq: 13, code: 412, name: 'Precondition Failed' },
  { seq: 14, code: 414, name: 'Request URI Too Large' },
  { seq: 15, code: 415, name: 'Unsupported Media Type' },
  { seq: 16, code: 418, name: "I'm a Teapot" },
  { seq: 17, code: 503, name: 'Service Unavailable' },
  { seq: 18, code: 505, name: 'HTTP Version Not Support' },
  { seq: 19, code: '???', name: '你给我的勇气，我一直放在心里。', entrySeq: 7 },
]

/** 真正的碎片总数，固定 18（design.md §4.1）。 */
export const TOTAL_FRAGMENTS = 18

/**
 * 可收集状态码 = `STATUS_CODES` 中序号 1~18 的项。
 *
 * 进度统计、序号校验、碎片展示都只认这一份，第 19 格永远不会被算进去。
 */
export const COLLECTIBLE_CODES: readonly StatusEntry[] = STATUS_CODES.filter(
  (entry) => entry.seq <= TOTAL_FRAGMENTS,
)

/** 序号 → 展示用两位编号，如 1 → "01"。 */
export function formatSeq(seq: StatusSeq): string {
  return String(seq).padStart(2, '0')
}
