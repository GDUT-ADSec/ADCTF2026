export interface AuthUser {
  id: number;
  username: string;
}

export interface RegisterResponse {
  ok: boolean;
  user: AuthUser;
  message: string;
}

export interface LoginResponse {
  accessToken: string;
  signingKey: string;
  user: AuthUser;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof data.code === 'string' ? data.code : 'API_ERROR',
      typeof data.error === 'string' ? data.error : `请求失败 (${res.status})`
    );
  }
  return data as T;
}

export function registerAccount(username: string, password: string): Promise<RegisterResponse> {
  return postJson<RegisterResponse>('/api/register', { username, password });
}

export function loginAccount(username: string, password: string): Promise<LoginResponse> {
  return postJson<LoginResponse>('/api/login', { username, password });
}
