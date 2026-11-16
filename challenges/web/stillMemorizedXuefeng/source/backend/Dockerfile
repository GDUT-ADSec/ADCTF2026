# syntax=docker/dockerfile:1

# ========== 1. 前端构建 ==========
FROM node:24-alpine AS web
WORKDIR /repo

# 先只拷清单，锁文件不变就能命中缓存
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci

COPY assets ./backend/assets
COPY frontend/ ./frontend/
RUN cd frontend && npm run build          # 产物：/repo/frontend/dist

# ========== 2. 后端依赖（uv + uv.lock） ==========
FROM python:3.14-slim AS pydeps
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    LANG=C.UTF-8
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

# ========== 3. 运行时：nginx + flask（supervisord 同时管） ==========
FROM python:3.14-slim AS runtime

RUN apt-get update \
 && apt-get install -y --no-install-recommends nginx supervisor curl \
 && rm -rf /var/lib/apt/lists/* \
 && rm -f /etc/nginx/sites-enabled/default

# 依赖 + 源码
COPY --from=pydeps /app/.venv /app/.venv
COPY backend/src /app/src
# 题目自带的受限原图（只由 Flask 的 /static/00_雪峰.jpg 提供，不进 nginx 静态目录）
COPY backend/assets /app/assets
# 前端产物交给 nginx 静态托管
COPY --from=web /repo/frontend/dist /srv/www

COPY backend/docker/nginx.conf                /etc/nginx/nginx.conf
COPY backend/docker/conf.d/challenge.conf     /etc/nginx/conf.d/challenge.conf
COPY backend/docker/supervisord/challenge.conf /etc/supervisor/conf.d/challenge.conf

ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONPATH="/app/src" \
    PYTHONUNBUFFERED=1 \
    CHALLENGE_WEB_ROOT="/srv/www" \
    CHALLENGE_ASSETS_DIR="/app/assets"

# 健康检查故意打 nginx 自己的端点，不碰 Flask —— 否则一探测就点亮 200
# （design.md §3.2：记录的是实际写出的状态码）
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD curl -fsS -o /dev/null http://127.0.0.1/__nginx_health || exit 1

EXPOSE 80
CMD ["supervisord", "-n", "-c", "/etc/supervisor/supervisord.conf"]