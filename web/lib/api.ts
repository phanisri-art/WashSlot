export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';
const KEY = 'washslot.admin.tokens';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}
export interface AuthedUser {
  id: string;
  email: string;
  name: string;
  role: 'STUDENT' | 'ADMIN';
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function getTokens(): Tokens | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

export function setTokens(t: Tokens | null) {
  if (typeof window === 'undefined') return;
  if (t) window.localStorage.setItem(KEY, JSON.stringify(t));
  else window.localStorage.removeItem(KEY);
}

async function send(path: string, init: RequestInit, token?: string): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
}

async function tryRefresh(): Promise<Tokens | null> {
  const t = getTokens();
  if (!t) return null;
  const res = await send('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: t.refreshToken }) });
  if (!res.ok) {
    setTokens(null);
    return null;
  }
  const body = (await res.json()) as Tokens;
  const next = { accessToken: body.accessToken, refreshToken: body.refreshToken };
  setTokens(next);
  return next;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let tokens = getTokens();
  let res = await send(path, init, tokens?.accessToken);
  if (res.status === 401 && tokens) {
    tokens = await tryRefresh();
    if (tokens) res = await send(path, init, tokens.accessToken);
  }
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = Array.isArray(body?.message) ? body.message.join(', ') : body?.message ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return body as T;
}

export async function adminLogin(email: string, password: string): Promise<AuthedUser> {
  const res = await send('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  const body = await res.json();
  if (!res.ok) throw new ApiError(res.status, body?.message ?? 'Login failed');
  if (body.user.role !== 'ADMIN') throw new ApiError(403, 'This dashboard is for administrators only');
  setTokens({ accessToken: body.accessToken, refreshToken: body.refreshToken });
  return body.user as AuthedUser;
}

export async function adminLogout() {
  try {
    await api('/auth/logout', { method: 'POST' });
  } catch {
    /* ignore */
  }
  setTokens(null);
}
