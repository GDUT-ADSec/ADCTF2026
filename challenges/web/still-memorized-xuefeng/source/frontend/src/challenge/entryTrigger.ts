/**
 * 「入口格」的点击行为：请求雪峰老师的原图。
 * - 无论返回什么状态码都不抛异常，结果交给调用方决定要不要刷新进度。
 */

import { ENTRY_TARGET_ASSET } from '../assets/siteAssets'

/** 受限的原图（`/static/00_xuefeng.jpg`）。 */
export const RESTRICTED_ENTRY_IMAGE = ENTRY_TARGET_ASSET

/**
 * 请求一次受限资源。
 *
 * 返回服务端实际返回的状态码（网络异常时返回 null）。
 */
export async function requestRestrictedResource(): Promise<number | null> {
  try {
    const response = await fetch(RESTRICTED_ENTRY_IMAGE, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'image/*' },
    })
    // 主动丢弃 body：我们只关心状态码，而这个响应本来也应该是 401。
    response.body?.cancel().catch(() => {})
    return response.status
  } catch {
    return null
  }
}
