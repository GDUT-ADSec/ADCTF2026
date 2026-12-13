# Stage 1: Build React + Vite + MUI + lightweight-charts frontend (all fonts/icons bundled locally)
FROM oven/bun:1-slim AS frontend-builder
WORKDIR /build

COPY frontend/package.json ./frontend/package.json
WORKDIR /build/frontend
RUN bun install

COPY frontend ./
RUN bun run build

# Stage 2: Install production backend dependencies (PGlite + protobufjs)
FROM oven/bun:1-slim AS backend-deps
WORKDIR /app/backend

COPY backend/package.json ./package.json
RUN bun install --production

# Stage 3: Minimal single-port offline runtime image
FROM oven/bun:1-slim AS runtime
WORKDIR /app

COPY --from=backend-deps /app/backend/node_modules ./backend/node_modules
COPY backend/package.json ./backend/package.json
COPY backend/tsconfig.json ./backend/tsconfig.json
COPY backend/src ./backend/src
COPY shared/proto ./shared/proto
COPY --from=frontend-builder /build/frontend/dist ./frontend/dist
COPY flag.txt /flag.txt
RUN chmod 444 /flag.txt
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    STATIC_DIR=/app/frontend/dist \
    FLAG_PATH=/flag.txt

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]
CMD ["bun", "run", "/app/backend/src/index.ts"]
