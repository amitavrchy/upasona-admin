import 'server-only';
import { cookies } from 'next/headers';

/** Backend base URL, server-side only (the browser talks to /api/proxy). */
export const API_URL = (process.env.UPASONA_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const COOKIE = { access: 'ua_at', refresh: 'ua_rt', role: 'ua_role' } as const;
export const STAFF_ROLES = ['super_admin', 'editor', 'moderator', 'content_reviewer'] as const;

const secure = process.env.NODE_ENV === 'production';
const base = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/' };

export type Tokens = { accessToken: string; refreshToken: string; expiresIn?: number };

/** Store tokens in httpOnly cookies: page scripts never see them. */
export async function setSession(tokens: Tokens, role?: string) {
  const jar = await cookies();
  jar.set(COOKIE.access, tokens.accessToken, { ...base, maxAge: Math.max(60, (tokens.expiresIn ?? 900) - 30) });
  jar.set(COOKIE.refresh, tokens.refreshToken, { ...base, maxAge: 60 * 60 * 24 * 30 });
  if (role) jar.set(COOKIE.role, role, { ...base, maxAge: 60 * 60 * 24 * 30 });
}

export async function clearSession() {
  const jar = await cookies();
  for (const name of Object.values(COOKIE)) jar.delete(name);
}

/** Exchange the refresh cookie for a new pair; null when the session is over. */
export async function refreshSession(): Promise<string | null> {
  const jar = await cookies();
  const refreshToken = jar.get(COOKIE.refresh)?.value;
  if (!refreshToken) return null;
  const res = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
    cache: 'no-store',
  });
  if (!res.ok) {
    await clearSession();
    return null;
  }
  const tokens = (await res.json()) as Tokens;
  await setSession(tokens);
  return tokens.accessToken;
}
