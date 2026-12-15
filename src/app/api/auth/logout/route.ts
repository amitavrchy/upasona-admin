import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { API_URL, COOKIE, clearSession, homeHeader, tenantCookies } from '@/lib/session';

export async function POST() {
  const refreshToken = (await cookies()).get(COOKIE.refresh)?.value;
  const { home } = await tenantCookies();
  if (refreshToken) {
    await fetch(`${API_URL}/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...homeHeader(home) }, body: JSON.stringify({ refreshToken }), cache: 'no-store' }).catch(() => undefined);
  }
  await clearSession();
  return new NextResponse(null, { status: 204 });
}
