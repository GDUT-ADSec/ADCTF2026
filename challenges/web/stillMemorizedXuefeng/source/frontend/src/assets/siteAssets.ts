/**
 * 格子背景图 —— 指向前端构建产物里的**低分辨率**版本（`frontend/dist/static/thumbnails*.jpg`）。
 */

import type { StatusSeq } from '../challenge/types'


/** 序号 → 背景图 URL。 */
export const SITE_ASSETS: Readonly<Record<StatusSeq, string>> = {
  1: '/static/thumbnails/01_珠穆朗玛峰_8848.jpg',
  2: '/static/thumbnails/02_乔戈里峰_8611.jpg',
  3: '/static/thumbnails/03_洛子峰_8516.jpg',
  4: '/static/thumbnails/04_马卡鲁峰_8481.jpg',
  5: '/static/thumbnails/05_卓奥友峰_8201.jpg',
  6: '/static/thumbnails/06_希夏邦马峰_8013.jpg',
  7: '/static/thumbnails/07_南迦巴瓦峰_7782.jpg',
  8: '/static/thumbnails/08_贡嘎山_7508.jpg',
  9: '/static/thumbnails/09_慕士塔格峰_7546.jpg',
  10: '/static/thumbnails/10_托木尔峰_7439.jpg',
  11: '/static/thumbnails/11_公格尔峰_7649.jpg',
  12: '/static/thumbnails/12_梅里雪山_6740.jpg',
  13: '/static/thumbnails/13_冈仁波齐_6638.jpg',
  14: '/static/thumbnails/14_宁金抗沙峰_7191.jpg',
  15: '/static/thumbnails/15_四姑娘山_6250.jpg',
  16: '/static/thumbnails/16_格聂神山_6204.jpg',
  17: '/static/thumbnails/17_四姑娘山_6250.jpg',
  18: '/static/thumbnails/18_雪宝顶_5588.jpg',
  19: '/static/thumbnails/00_雪峰.jpg', // 作为略缩图，雪峰老师的照片可以访问
}

/**
 * 点击雪峰老师的略缩图后，会请求这个 URL。
 *
 * 注意：原图**不在前端产物里**（否则 nginx 的 `location /static/` 会直接返回 200，
 * 绕过 Flask 的认证逻辑）。它只存在于后端 `backend/assets/`，由 Flask 的
 * `/static/00_雪峰.jpg` 路由提供：
 *   - 不带 Authorization → 401
 *   - 带了但不对          → 403
 *   - 正确凭据            → 200
 */
export const ENTRY_TARGET_ASSET = '/static/00_雪峰.jpg'
