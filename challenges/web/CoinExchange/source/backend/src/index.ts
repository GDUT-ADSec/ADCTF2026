import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { AuthError, loginUser, registerUser } from './auth';
import { config } from './config';
import { initDatabase } from './db';
import { MarketEngine } from './market';
import { createInitialWsData, WsHub, type WsData } from './ws';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function parseJsonBody(req: Request): Promise<Record<string, unknown>> {
  const contentType = req.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new AuthError(400, 'INVALID_CONTENT_TYPE', 'Content-Type 必须为 application/json');
  }
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new AuthError(400, 'INVALID_JSON', '无效的 JSON 请求体');
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError(400, 'INVALID_JSON', 'JSON 请求体解析失败');
  }
}

function serveStaticAsset(pathname: string): Response {
  const staticRoot = path.resolve(config.staticDir);
  if (!existsSync(staticRoot)) {
    return new Response('Frontend build not found. Run frontend build first.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return new Response('Bad Request', { status: 400 });
  }

  // Strip leading slash and normalize to prevent path traversal
  const relativePath = decodedPath.replace(/^\/+/, '');
  const targetPath = path.resolve(staticRoot, relativePath || 'index.html');

  // Strict containment check inside staticRoot
  if (targetPath !== staticRoot && !targetPath.startsWith(staticRoot + path.sep)) {
    return new Response('Forbidden', { status: 403 });
  }

  if (existsSync(targetPath) && statSync(targetPath).isFile()) {
    const file = Bun.file(targetPath);
    const isHashedAsset = relativePath.startsWith('assets/');
    return new Response(file, {
      headers: {
        'Cache-Control': isHashedAsset
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      },
    });
  }

  // SPA fallback to index.html for client-side routes without file extension
  if (!path.extname(relativePath)) {
    const indexPath = path.join(staticRoot, 'index.html');
    if (existsSync(indexPath)) {
      return new Response(Bun.file(indexPath), {
        headers: { 'Cache-Control': 'no-cache' },
      });
    }
  }

  return new Response('Not Found', { status: 404 });
}

async function bootstrap(): Promise<void> {
  await initDatabase();

  const market = new MarketEngine();
  await market.init();

  const wsHub = new WsHub(market);
  wsHub.start();
  market.start();

  const server = Bun.serve<WsData>({
    hostname: config.host,
    port: config.port,
    async fetch(req, srv) {
      const url = new URL(req.url);
      const { pathname } = url;

      // WebSocket endpoint (Protobuf binary frames)
      if (pathname === '/ws') {
        const upgraded = srv.upgrade(req, {
          data: createInitialWsData(),
        });
        if (upgraded) {
          return undefined;
        }
        return jsonResponse({ error: 'WebSocket upgrade failed' }, 400);
      }

      // REST API (strictly limited to register and login)
      if (pathname === '/api/register') {
        if (req.method !== 'POST') {
          return jsonResponse({ code: 'METHOD_NOT_ALLOWED', error: 'Method Not Allowed' }, 405);
        }
        try {
          const body = await parseJsonBody(req);
          const user = await registerUser(body.username, body.password);
          return jsonResponse(
            {
              ok: true,
              user,
              message: '注册成功，已赠送 100,000 USDT 模拟资金',
            },
            201
          );
        } catch (err) {
          if (err instanceof AuthError) {
            return jsonResponse({ code: err.code, error: err.message }, err.statusCode);
          }
          console.error('[API] Register error:', err);
          return jsonResponse({ code: 'INTERNAL_ERROR', error: '注册失败，请稍后重试' }, 500);
        }
      }

      if (pathname === '/api/login') {
        if (req.method !== 'POST') {
          return jsonResponse({ code: 'METHOD_NOT_ALLOWED', error: 'Method Not Allowed' }, 405);
        }
        try {
          const body = await parseJsonBody(req);
          const result = await loginUser(body.username, body.password);
          return jsonResponse(
            {
              accessToken: result.accessToken,
              signingKey: result.signingKey,
              user: result.user,
            },
            200
          );
        } catch (err) {
          if (err instanceof AuthError) {
            return jsonResponse({ code: err.code, error: err.message }, err.statusCode);
          }
          console.error('[API] Login error:', err);
          return jsonResponse({ code: 'INTERNAL_ERROR', error: '登录失败，请稍后重试' }, 500);
        }
      }

      // Block all other /api/* routes per spec
      if (pathname.startsWith('/api/') || pathname === '/api') {
        return jsonResponse({ code: 'NOT_FOUND', error: 'API endpoint not found' }, 404);
      }

      // Static frontend assets & SPA fallback
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return new Response('Method Not Allowed', { status: 405 });
      }
      return serveStaticAsset(pathname);
    },
    websocket: {
      open(ws) {
        wsHub.onOpen(ws);
      },
      message(ws, message) {
        wsHub.onMessage(ws, message).catch((err) => {
          console.error('[WS] Unhandled message error:', err);
        });
      },
      close(ws) {
        wsHub.onClose(ws);
      },
    },
  });

  console.log(
    `[Coin Exchange] Server listening on http://${server.hostname}:${server.port} (static: ${config.staticDir})`
  );

  const shutdown = () => {
    console.log('[Coin Exchange] Shutting down...');
    market.stop();
    wsHub.stop();
    server.stop(true);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Coin Exchange] Fatal startup error:', err);
  process.exit(1);
});
