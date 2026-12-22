import * as SecureStore from 'expo-secure-store';
import { API_URL } from './config';

const KEY = 'washslot.tokens';
export interface Tokens { accessToken: string; refreshToken: string }

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function loadTokens(): Promise<Tokens | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}
export async function saveTokens(t: Tokens | null): Promise<void> {
  if (t) await SecureStore.setItemAsync(KEY, JSON.stringify(t));
  else await SecureStore.deleteItemAsync(KEY);
}

let onSessionExpired: (() => void) | null = null;
export const setSessionExpiredHandler = (fn: (() => void) | null) => { onSessionExpired = fn; };

async function send(path: string, init: RequestInit, token?: string): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init.headers ?? {}) },
  });
}

async function refresh(): Promise<Tokens | null> {
  const t = await loadTokens();
  if (!t) return null;
  const res = await send('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: t.refreshToken }) });
  if (!res.ok) {
    await saveTokens(null);
    return null;
  }
  const b = await res.json();
  const next = { accessToken: b.accessToken as string, refreshToken: b.refreshToken as string };
  await saveTokens(next);
  return next;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let tokens = await loadTokens();
  let res: Response;
  try {
    res = await send(path, init, tokens?.accessToken);
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and API URL.');
  }
  if (res.status === 401 && tokens && !path.startsWith('/auth/')) {
    tokens = await refresh();
    if (tokens) res = await send(path, init, tokens.accessToken);
    else onSessionExpired?.();
  }
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = Array.isArray(body?.message) ? body.message.join('\n') : body?.message ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return body as T;
}

export const post = <T>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
