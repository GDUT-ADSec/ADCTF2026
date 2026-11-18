import { COLLECTIBLE_CODES, TOTAL_FRAGMENTS } from './statusCodes'
import type { ChallengeSnapshot, ChallengeSource, StatusSeq } from './types'

/**
 * 真实数据源 —— 对接后端的唯一业务接口 `GET /api/progress`。
 *
 * 契约（与 backend/server.py 的 route_progress 一一对应）：
 *
 *     200 + application/json
 *     {
 *       "sessionId": "3f2a...",
 *       "triggeredSeqs": [2],
 *       "fragments": { "2": "FLAGPART02-..." },
 *       "totalFragments": 18
 *     }
 *
 * 会话走 cookie（后端 Set-Cookie + HttpOnly），所以请求必须带
 * `credentials: 'include'`；生产形态下前端产物由后端同源托管，用相对路径即可，
 * 开发期由 vite dev server 把 `/api` 代理到后端（见 vite.config.ts）。
 */

/** 唯一业务接口路径。 */
const PROGRESS_ENDPOINT = '/api/progress'

/** 可收集序号集合：序号 1~18，第 19 格占位不参与。 */
const COLLECTIBLE_SEQS = new Set<StatusSeq>(COLLECTIBLE_CODES.map((entry) => entry.seq))

/** 是否是普通对象（排除 null 与数组）。 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 分母归一：契约恒为 18；非数字 / 非有限 / 小于 1 回退，超过则夹紧。 */
function normalizeTotal(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 1) {
    return TOTAL_FRAGMENTS
  }
  return Math.min(Math.trunc(raw), TOTAL_FRAGMENTS)
}

/**
 * 把接口响应「防御性」映射成领域快照，**任何输入都不抛异常**。
 *
 * - `sessionId`：只接受非空字符串，否则 null；
 * - `triggeredSeqs`：只接受整数且必须是可收集序号（1~18），去重后升序；
 * - `fragments`：key 由字符串转 number，只保留值是非空字符串且序号合法的项；
 * - `totalFragments`：见 `normalizeTotal`，恒为 1~18。
 *
 * 服务端将来若真的多传了 seq 19（占位格），也会在这里被丢弃，
 * 保证「分母永远是 18」这条口径不会被后端改动悄悄打破。
 */
export function normalizeSnapshot(raw: unknown): ChallengeSnapshot {
  const record = isRecord(raw) ? raw : {}

  const rawSession = record.sessionId
  const sessionId = typeof rawSession === 'string' && rawSession.length > 0 ? rawSession : null

  const rawSeqs = Array.isArray(record.triggeredSeqs) ? record.triggeredSeqs : []
  const seqs = new Set<StatusSeq>()
  for (const value of rawSeqs) {
    if (typeof value === 'number' && Number.isInteger(value) && COLLECTIBLE_SEQS.has(value)) {
      seqs.add(value)
    }
  }
  const triggeredSeqs = [...seqs].sort((left, right) => left - right)

  const fragments: Record<StatusSeq, string> = {}
  const rawFragments = record.fragments
  if (isRecord(rawFragments)) {
    for (const [key, value] of Object.entries(rawFragments)) {
      if (typeof value !== 'string' || value.length === 0) {
        continue
      }
      const seq = Number(key)
      if (Number.isInteger(seq) && COLLECTIBLE_SEQS.has(seq)) {
        fragments[seq] = value
      }
    }
  }

  return {
    sessionId,
    triggeredSeqs,
    fragments,
    totalFragments: normalizeTotal(record.totalFragments),
  }
}

/** 真实数据源实现：一次 GET 拉取当前会话的完整进度。 */
export class HttpChallengeSource implements ChallengeSource {
  /**
   * 拉取一次进度快照。
   *
   * 非 2xx 抛 `Error`（message 带状态码），响应不是合法 JSON 也抛可读错误；
   * 其余脏数据交给 `normalizeSnapshot` 兜底，不会向上抛。
   */
  async load(signal?: AbortSignal): Promise<ChallengeSnapshot> {
    const response = await fetch(PROGRESS_ENDPOINT, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal,
      // 进度会变，避免浏览器 / 中间层拿缓存
      cache: 'no-store',
    })

    if (!response.ok) {
      throw new Error(`进度接口返回 HTTP ${response.status}`)
    }

    let raw: unknown
    try {
      raw = await response.json()
    } catch {
      throw new Error('进度接口返回的不是合法 JSON')
    }

    return normalizeSnapshot(raw)
  }
}

/** 全局唯一的真实数据源。 */
export const httpSource = new HttpChallengeSource()
