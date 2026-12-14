import react from '@vitejs/plugin-react'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

// 开发期后端地址：默认与 backend/server.py 一致，可用 BACKEND_ORIGIN 覆盖。
// 生产形态下前端产物由后端同源托管，不需要这个代理。
const backendOrigin = process.env.BACKEND_ORIGIN ?? 'http://127.0.0.1:8000'

/** 前端构建产物的 URL 前缀（不能用 /assets，那是后端的图片资产目录）。 */
const STATIC_PREFIX = '/static/'

/** 把 dist/static/assets/ 拍平成 dist/static/，让 URL 保持 /static/index-xxx.js。 */
function flattenStatic(dir: string): void {
  const nested = resolve(dir, 'assets')
  if (!existsSync(nested)) return
  for (const name of readdirSync(nested)) {
    const target = resolve(dir, name)
    if (existsSync(target)) rmSync(target, { force: true })
    renameSync(resolve(nested, name), target)
  }
  rmSync(nested, { recursive: true, force: true })
}

/**
 * 构建后统一整理产物目录：
 *
 * 1. 把 `dist/assets/`（Vite 默认输出）并入 `dist/static/`；
 * 2. 把 `dist/static/assets/` 拍平到 `dist/static/`；
 * 3. 修正 index.html 里的 `/static/assets/` → `/static/`。
 *
 * 为什么不用 `/assets`：后端把 `GET /assets` 定义成「图片资产目录」（列表页 + 逐张访问），
 * Vite 的默认产物路径会和它撞车（后端会把 `/assets/index-xxx.js` 当成一张不存在的图片）。
 */
function organizeBuildOutput(): Plugin {
  return {
    name: 'organize-build-output',
    apply: 'build',
    closeBundle() {
      const dist = resolve(__dirname, 'dist')
      const from = resolve(dist, 'assets')
      const to = resolve(dist, 'static')
      if (existsSync(from)) {
        mkdirSync(to, { recursive: true })
        for (const name of readdirSync(from)) {
          const target = resolve(to, name)
          if (existsSync(target)) rmSync(target, { force: true })
          renameSync(resolve(from, name), target)
        }
        rmSync(from, { recursive: true, force: true })
      }
      flattenStatic(to)

      const indexPath = resolve(dist, 'index.html')
      if (!existsSync(indexPath)) return
      const html = readFileSync(indexPath, 'utf8')
      const patched = html.replaceAll(`${STATIC_PREFIX}assets/`, STATIC_PREFIX)
      if (patched !== html) writeFileSync(indexPath, patched, 'utf8')
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // 资源放进 /static/，避免与后端的 /assets（图片资产目录）撞车。
  base: STATIC_PREFIX,
  plugins: [react(), organizeBuildOutput()],
  server: {
    proxy: {
      // 业务接口与后端资产都转发给后端；前端仍用相对路径 /api、/assets、/site-assets。
      '/api': { target: backendOrigin, changeOrigin: false },
      '/assets': { target: backendOrigin, changeOrigin: false },
      '/site-assets': { target: backendOrigin, changeOrigin: false },
    },
  },
})
