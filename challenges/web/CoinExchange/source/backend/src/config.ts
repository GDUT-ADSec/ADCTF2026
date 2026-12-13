import crypto from 'node:crypto';
import path from 'node:path';

export const SUPPORTED_SYMBOLS = ['BTC/USDT', 'ETH/USDT'] as const;
export type TradingSymbol = (typeof SUPPORTED_SYMBOLS)[number];

export const ASSETS = ['USDT', 'BTC', 'ETH'] as const;
export type AssetCode = (typeof ASSETS)[number];

export function isSupportedSymbol(value: string): value is TradingSymbol {
  return value === 'BTC/USDT' || value === 'ETH/USDT';
}

export function getBaseAsset(symbol: TradingSymbol): 'BTC' | 'ETH' {
  return symbol === 'BTC/USDT' ? 'BTC' : 'ETH';
}

const authTimeoutMs = Math.max(1000, Number(process.env.WS_AUTH_TIMEOUT_MS ?? 15_000));
const idleTimeoutMs = Math.max(2000, Number(process.env.WS_IDLE_TIMEOUT_MS ?? 120_000));
const signWindowMs = Math.max(5_000, Number(process.env.WS_SIGN_WINDOW_MS ?? 60_000));

export const config = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 3000),
  jwtSecret: process.env.JWT_SECRET ?? crypto.randomBytes(32).toString('hex'),
  tokenTtlSeconds: Math.max(60, Number(process.env.TOKEN_TTL_SECONDS ?? 86_400)),
  wsAuthTimeoutMs: authTimeoutMs,
  wsIdleTimeoutMs: idleTimeoutMs,
  wsSignWindowMs: signWindowMs,
  wsSweepIntervalMs: Math.min(5000, Math.max(500, Math.floor(Math.min(authTimeoutMs, idleTimeoutMs) / 2))),
  staticDir: process.env.STATIC_DIR ?? path.resolve(import.meta.dir, '../../frontend/dist'),
  flagPath: process.env.FLAG_PATH ?? '/flag.txt',
  initialUsdtBalance: '100000.00000000',
};
