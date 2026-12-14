FROM ghcr.io/astral-sh/uv:python3.14-bookworm-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /app

# Dependencies first, so the layer is cached when only app code changes.
COPY pyproject.toml uv.lock README.md ./

# 可选：PyPI 直连慢或被墙时，构建期传镜像源，例如
#   docker build --build-arg UV_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/ .
ARG UV_INDEX_URL
RUN if [ -n "${UV_INDEX_URL}" ]; then \
      uv sync --frozen --no-dev --default-index "${UV_INDEX_URL}"; \
    else \
      uv sync --frozen --no-dev; \
    fi

COPY app.py ./app.py
COPY app ./app
COPY kb ./kb
COPY templates ./templates

RUN mkdir -p /data/workspaces

ENV DATA_DIR=/data \
    HOST=0.0.0.0 \
    PORT=8000 \
    ADMIN_PORT=8081 \
    ADMIN_BIND=127.0.0.1 \
    START_WORKER=1 \
    START_ADMIN=1

EXPOSE 8000

CMD ["uv", "run", "app.py"]
