import crypto from 'node:crypto';
import { config } from './config';
import { getDb } from './db';

export interface AuthUser {
  id: number;
  username: string;
}

export interface VerifiedSession extends AuthUser {
  jti: string;
  signingKey: string;
}

interface TokenPayload {
  sub: number;
  username: string;
  jti: string;
  iat: number;
  exp: number;
}

export class AuthError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

function base64UrlEncode(input: string | Buffer): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64').toString('utf8');
}

function signHmac(data: string): string {
  const hmac = crypto.createHmac('sha256', config.jwtSecret).update(data).digest();
  return base64UrlEncode(hmac);
}

export function deriveSigningKey(jti: string): string {
  return crypto
    .createHmac('sha256', config.jwtSecret)
    .update(`ws-sign:${jti}`)
    .digest('hex');
}

export function verifyWsRequestSignature(
  signingKey: string,
  unsignedBytes: Uint8Array,
  providedHexSig: string
): boolean {
  if (!/^[0-9a-f]{64}$/i.test(providedHexSig)) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', Buffer.from(signingKey, 'utf8'))
    .update(unsignedBytes)
    .digest();
  const provided = Buffer.from(providedHexSig, 'hex');
  if (expected.length !== provided.length) {
    return false;
  }
  return crypto.timingSafeEqual(expected, provided);
}

export function issueAccessToken(user: AuthUser): { accessToken: string; signingKey: string } {
  const now = Math.floor(Date.now() / 1000);
  const jti = crypto.randomBytes(16).toString('hex');
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      username: user.username,
      jti,
      iat: now,
      exp: now + config.tokenTtlSeconds,
    } satisfies TokenPayload)
  );
  const signingInput = `${header}.${payload}`;
  const signature = signHmac(signingInput);
  return {
    accessToken: `${signingInput}.${signature}`,
    signingKey: deriveSigningKey(jti),
  };
}

export async function verifyAccessToken(token: string): Promise<VerifiedSession | null> {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [headerPart, payloadPart, sigPart] = parts;
  const expectedSig = signHmac(`${headerPart}.${payloadPart}`);
  const actualBuf = Buffer.from(sigPart, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }

  let payload: TokenPayload;
  try {
    payload = JSON.parse(base64UrlDecode(payloadPart)) as TokenPayload;
  } catch {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (
    typeof payload.sub !== 'number' ||
    !Number.isSafeInteger(payload.sub) ||
    typeof payload.username !== 'string' ||
    typeof payload.jti !== 'string' ||
    payload.jti.length < 16 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= now
  ) {
    return null;
  }

  // Ensure the user still exists in the active in-memory PGlite database
  const db = getDb();
  const res = await db.query<{ id: string | number; username: string }>(
    'SELECT id, username FROM users WHERE id = $1 AND username = $2',
    [payload.sub, payload.username]
  );

  if (res.rows.length === 0) {
    return null;
  }

  return {
    id: Number(res.rows[0].id),
    username: res.rows[0].username,
    jti: payload.jti,
    signingKey: deriveSigningKey(payload.jti),
  };
}

function validateUsername(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AuthError(400, 'INVALID_USERNAME', '用户名不能为空');
  }
  const username = raw.trim();
  if (username.length < 3 || username.length > 32) {
    throw new AuthError(400, 'INVALID_USERNAME', '用户名长度需在 3 到 32 个字符之间');
  }
  if (/[\x00-\x1f\x7f\s]/.test(username)) {
    throw new AuthError(400, 'INVALID_USERNAME', '用户名不能包含空白或控制字符');
  }
  return username;
}

function validatePassword(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AuthError(400, 'INVALID_PASSWORD', '密码不能为空');
  }
  if (raw.length < 6 || raw.length > 128) {
    throw new AuthError(400, 'INVALID_PASSWORD', '密码长度需在 6 到 128 个字符之间');
  }
  return raw;
}

export async function registerUser(rawUsername: unknown, rawPassword: unknown): Promise<AuthUser> {
  const username = validateUsername(rawUsername);
  const password = validatePassword(rawPassword);

  const db = getDb();
  const existing = await db.query<{ id: string }>(
    'SELECT id FROM users WHERE LOWER(username) = LOWER($1)',
    [username]
  );
  if (existing.rows.length > 0) {
    throw new AuthError(409, 'USER_EXISTS', '该用户名已被注册');
  }

  const passwordHash = await Bun.password.hash(password, {
    algorithm: 'bcrypt',
    cost: 10,
  });
  const now = Date.now();

  try {
    const user = await db.transaction(async (tx) => {
      const inserted = await tx.query<{ id: string | number; username: string }>(
        'INSERT INTO users (username, password_hash, created_at) VALUES ($1, $2, $3) RETURNING id, username',
        [username, passwordHash, now]
      );

      const userId = Number(inserted.rows[0].id);

      await tx.query(
        'INSERT INTO balances (user_id, asset, available, locked) VALUES ($1, $2, $3::numeric, 0)',
        [userId, 'USDT', config.initialUsdtBalance]
      );
      await tx.query(
        'INSERT INTO balances (user_id, asset, available, locked) VALUES ($1, $2, 0, 0)',
        [userId, 'BTC']
      );
      await tx.query(
        'INSERT INTO balances (user_id, asset, available, locked) VALUES ($1, $2, 0, 0)',
        [userId, 'ETH']
      );

      return {
        id: userId,
        username: inserted.rows[0].username,
      };
    });

    return user;
  } catch (err: unknown) {
    const pgCode = (err as { code?: string })?.code;
    if (pgCode === '23505') {
      throw new AuthError(409, 'USER_EXISTS', '该用户名已被注册');
    }
    throw err;
  }
}

export async function loginUser(
  rawUsername: unknown,
  rawPassword: unknown
): Promise<{ accessToken: string; signingKey: string; user: AuthUser }> {
  if (typeof rawUsername !== 'string' || typeof rawPassword !== 'string') {
    throw new AuthError(400, 'INVALID_CREDENTIALS', '请输入用户名和密码');
  }
  const username = rawUsername.trim();
  if (!username || !rawPassword) {
    throw new AuthError(400, 'INVALID_CREDENTIALS', '请输入用户名和密码');
  }

  const db = getDb();
  const res = await db.query<{ id: string | number; username: string; password_hash: string }>(
    'SELECT id, username, password_hash FROM users WHERE username = $1',
    [username]
  );

  if (res.rows.length === 0) {
    throw new AuthError(401, 'INVALID_CREDENTIALS', '用户名或密码错误');
  }

  const row = res.rows[0];
  const valid = await Bun.password.verify(rawPassword, row.password_hash);
  if (!valid) {
    throw new AuthError(401, 'INVALID_CREDENTIALS', '用户名或密码错误');
  }

  const user: AuthUser = {
    id: Number(row.id),
    username: row.username,
  };
  const { accessToken, signingKey } = issueAccessToken(user);

  return { accessToken, signingKey, user };
}
