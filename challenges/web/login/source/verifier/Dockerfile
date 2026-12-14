FROM python:3.11-slim-bookworm

# 浏览器从国内镜像下载（playwright==1.50.0 对应 chromium-1155，镜像已同步）
ENV PIP_NO_CACHE_DIR=1 \
    PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.npmmirror.com/binaries/playwright \
    PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT=120000

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

# 只装 Chromium 运行时必需的库（跳过 xvfb / 多语言字体等 tools 依赖），
# 只下载 headless shell（验题只需要无头运行），apt 走国内镜像并清理缓存。
RUN sed -i 's|deb.debian.org|mirrors.tuna.tsinghua.edu.cn|g' \
        /etc/apt/sources.list /etc/apt/sources.list.d/*.sources 2>/dev/null || true; \
    apt-get update \
    && apt-get install -y --no-install-recommends \
        fonts-liberation libasound2 libatk-bridge2.0-0 libatk1.0-0 libatspi2.0-0 \
        libcairo2 libcups2 libdbus-1-3 libdrm2 libegl1 libgbm1 libglib2.0-0 \
        libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 libx11-6 libx11-xcb1 libxcb1 \
        libxcomposite1 libxdamage1 libxext6 libxfixes3 libxrandr2 libxshmfence1 \
    && rm -rf /var/lib/apt/lists/* \
    && playwright install --only-shell chromium \
    && rm -rf /root/.cache/pip

COPY bot.py .

EXPOSE 5000

CMD ["python", "bot.py"]
