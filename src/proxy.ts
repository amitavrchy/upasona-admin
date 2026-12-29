import { NextResponse, type NextRequest } from 'next/server';

const STAFF = new Set(['super_admin', 'editor', 'moderator', 'content_reviewer']);

/**
 * Optimistic gate: only signed-in staff reach console pages. The API still checks every
 * request against the role's module permissions; this only saves a round trip.
 */
export function proxy(request: NextRequest) {
  const role = request.cookies.get('ua_role')?.value;
  const hasSession = request.cookies.has('ua_rt');
  if (hasSession && role && STAFF.has(role)) return NextResponse.next();
  const login = new URL('/login', request.url);
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== '/') login.searchParams.set('next', next);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ['/((?!login|api|_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|ico|txt|webmanifest)$).*)'],
};
