/**
 * 相册接口（`/api/gallery`）的调用封装：上传、列表、删除。
 */

import type { GalleryListing, GalleryUpload } from './types'

const GALLERY_ENDPOINT = '/api/gallery'

/** 是不是普通对象（排除 null 与数组）。 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 把 `GET /api/gallery` 的响应映射成前端类型；脏数据一律丢弃，不抛异常。 */
export function normalizeGallery(raw: unknown): GalleryListing {
  const record = isRecord(raw) ? raw : {}
  const toUpload = (value: unknown): GalleryUpload | null => {
    if (!isRecord(value)) {
      return null
    }
    const seq = Number(value.seq)
    const imageUrl = typeof value.imageUrl === 'string' ? value.imageUrl : ''
    if (!Number.isFinite(seq) || !imageUrl) {
      return null
    }
    return {
      seq,
      code: typeof value.code === 'number' || typeof value.code === 'string' ? value.code : '',
      name: typeof value.name === 'string' ? value.name : '',
      imageUrl,
      mime: typeof value.mime === 'string' ? value.mime : '',
      size: Number.isFinite(Number(value.size)) ? Number(value.size) : 0,
      uploadedAt: typeof value.uploadedAt === 'string' ? value.uploadedAt : null,
      fileName: typeof value.fileName === 'string' ? value.fileName : '',
      etag: typeof value.etag === 'string' ? value.etag : '',
    }
  }

  const collect = (value: unknown): GalleryUpload[] =>
    (Array.isArray(value) ? value : [])
      .map(toUpload)
      .filter((item): item is GalleryUpload => item !== null)

  const limits = isRecord(record.limits) ? record.limits : {}
  const numberOr = (value: unknown, fallback: number): number =>
    Number.isFinite(Number(value)) ? Number(value) : fallback

  return {
    builtin: collect(record.builtin),
    uploads: collect(record.uploads),
    total: numberOr(record.total, 0),
    limits: {
      maxUploadBytes: numberOr(limits.maxUploadBytes, 1024 * 1024),
      maxUploads: numberOr(limits.maxUploads, 10),
      usedUploads: numberOr(limits.usedUploads, 0),
    },
  }
}

/** 读接口返回文本（错误信息对选手有意义，例如「已经满 10 张」）。 */
async function readMessage(response: Response, fallback: string): Promise<string> {
  const text = await response.text().catch(() => '')
  const trimmed = text.trim()
  return trimmed || `${fallback}（HTTP ${response.status}）`
}

/** `GET /api/gallery` —— 后端原图 + 用户上传图。 */
export async function fetchGallery(signal?: AbortSignal): Promise<GalleryListing> {
  const response = await fetch(GALLERY_ENDPOINT, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  })
  if (!response.ok) {
    throw new Error(await readMessage(response, '读取相册失败'))
  }
  return normalizeGallery(await response.json().catch(() => null))
}

/** `POST /api/gallery` —— 上传一张图片。 */
export async function uploadGalleryImage(
  file: File,
): Promise<{ readonly ok: true; readonly item: GalleryUpload } | { readonly ok: false; readonly error: string }> {
  const form = new FormData()
  form.append('image', file, file.name)
  const response = await fetch(GALLERY_ENDPOINT, {
    method: 'POST',
    credentials: 'include',
    body: form,
    cache: 'no-store',
  })
  if (response.status !== 201) {
    return { ok: false, error: await readMessage(response, '上传失败') }
  }
  const item = normalizeGallery({ uploads: [await response.json().catch(() => null)] }).uploads[0]
  if (!item) {
    return { ok: false, error: '上传成功但响应格式不合法' }
  }
  return { ok: true, item }
}

/**
 * `DELETE /api/gallery/<文件名>` —— 删除自己上传的图片。
 *
 * 服务端要求 `If-Match` 与图片当前 ETag 强匹配，缺失或不符都会返回 412，
 * 所以调用方必须把列表里拿到的 `etag` 一起带过来。
 */
export async function deleteGalleryImage(
  fileName: string,
  etag: string,
): Promise<{ readonly ok: true } | { readonly ok: false; readonly error: string }> {
  const response = await fetch(`${GALLERY_ENDPOINT}/${encodeURIComponent(fileName)}`, {
    method: 'DELETE',
    credentials: 'include',
    cache: 'no-store',
    headers: { 'If-Match': etag },
  })
  if (!response.ok) {
    return { ok: false, error: await readMessage(response, '删除失败') }
  }
  return { ok: true }
}
