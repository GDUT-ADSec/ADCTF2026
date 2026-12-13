import { PGlite } from '@electric-sql/pglite';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { config } from './config';

let dbInstance: PGlite | null = null;

interface EmscriptenFS {
  writeFile(path: string, data: string | Uint8Array): void;
  chmod?(path: string, mode: number): void;
}

function mountFlagIntoPglite(db: PGlite): void {
  const candidates = [
    config.flagPath,
    path.resolve(import.meta.dir, '../../flag.txt'),
  ];

  let flagContent: string | null = null;
  let sourcePath: string | null = null;

  for (const candidate of candidates) {
    try {
      if (existsSync(candidate)) {
        flagContent = readFileSync(candidate, 'utf8');
        sourcePath = candidate;
        break;
      }
    } catch {
      // Ignore unreadable candidate and try next fallback
    }
  }

  if (flagContent === null) {
    console.warn('[DB] No flag.txt found to mount into PGlite virtual filesystem');
    return;
  }

  try {
    const mod = db.Module as unknown as { FS?: EmscriptenFS };
    if (mod?.FS) {
      mod.FS.writeFile('/flag.txt', flagContent);
      if (typeof mod.FS.chmod === 'function') {
        mod.FS.chmod('/flag.txt', 0o444);
      }
      console.log(`[DB] Mounted /flag.txt into PGlite virtual filesystem (source: ${sourcePath})`);
    }
  } catch (err) {
    console.warn('[DB] Failed to mount /flag.txt into PGlite VFS:', err);
  }
}

export async function initDatabase(): Promise<PGlite> {
  if (dbInstance) {
    return dbInstance;
  }

  const db = new PGlite('memory://');
  await db.waitReady;

  mountFlagIntoPglite(db);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS balances (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      asset TEXT NOT NULL,
      available NUMERIC(24, 8) NOT NULL DEFAULT 0 CHECK (available >= 0),
      locked NUMERIC(24, 8) NOT NULL DEFAULT 0 CHECK (locked >= 0),
      PRIMARY KEY (user_id, asset)
    );

    CREATE TABLE IF NOT EXISTS klines (
      symbol TEXT NOT NULL,
      minute_index INTEGER NOT NULL CHECK (minute_index >= 0 AND minute_index < 1440),
      open NUMERIC(20, 8) NOT NULL,
      high NUMERIC(20, 8) NOT NULL,
      low NUMERIC(20, 8) NOT NULL,
      close NUMERIC(20, 8) NOT NULL,
      volume NUMERIC(24, 8) NOT NULL,
      PRIMARY KEY (symbol, minute_index)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      symbol TEXT NOT NULL,
      side TEXT NOT NULL CHECK (side IN ('BUY', 'SELL')),
      order_type TEXT NOT NULL CHECK (order_type IN ('MARKET', 'LIMIT')),
      status TEXT NOT NULL CHECK (status IN ('OPEN', 'FILLED', 'CANCELED')),
      price NUMERIC(20, 8) NOT NULL CHECK (price > 0),
      executed_price NUMERIC(20, 8) NOT NULL DEFAULT 0,
      quantity NUMERIC(24, 8) NOT NULL CHECK (quantity > 0),
      total_usdt NUMERIC(24, 8) NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      filled_at BIGINT NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders (user_id, created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_open_symbol ON orders (status, symbol);
  `);

  dbInstance = db;
  return db;
}

export function getDb(): PGlite {
  if (!dbInstance) {
    throw new Error('Database has not been initialized');
  }
  return dbInstance;
}
