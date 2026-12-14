import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { API_URL, COOKIE, clearSession, refreshSession, tenantCookies } from '@/lib/session';

/**
 * Backend-for-frontend: forwards /api/proxy/<path> to the API with the access token from the
 * httpOnly cookie, refreshing it once on 401. Only /admin/** and a few account routes pass.
 */
const ALLOWED = [/^admin\//, /^me$/, /^regions$/, /^sources$/, /^settings$/, /^panjika\//, /^chat\//, /^tenant$/, /^membership\/options$/];

async function forward(request: NextRequest, path: string, token: string | undefined, tenant: string | null) {
  const url = new URL(`${API_URL}/${path}`);
  request.nextUrl.searchParams.forEach((v, k) => url.searchParams.append(k, v));
  const headers = new Headers();
  for (const h of ['content-type', 'accept', 'accept-language', 'idempotency-key']) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (token) headers.set('authorization', `Bearer ${token}`);
  // The organisation being worked in (none: the main app).
  if (tenant) headers.set('x-tenant', tenant);
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) headers.set('x-forwarded-for', fwd);
  const hasBody = !['GET', 'HEAD'].includes(request.method);
  return fetch(url, { method: request.method, headers, body: hasBody ? await request.clone().arrayBuffer() : undefined, cache: 'no-store', redirect: 'manual' });
}

async function handle(request: NextRequest, ctx: RouteContext<'/api/proxy/[...path]'>) {
  const path = (await ctx.params).path.map(encodeURIComponent).join('/');
  if (!ALLOWED.some((re) => re.test(path))) return NextResponse.json({ statusCode: 404, message: 'Not found' }, { status: 404 });
  const jar = await cookies();
  // The organisation the account signed in to: its tokens work only there, and nobody else's do.
  const { home: tenant } = await tenantCookies();
  let res = await forward(request, path, jar.get(COOKIE.access)?.value, tenant);
  if (res.status === 401) {
    const token = await refreshSession();
    if (!token) {
      await clearSession();
      return NextResponse.json({ statusCode: 401, message: 'Your session has ended. Sign in again.' }, { status: 401 });
    }
    res = await forward(request, path, token, tenant);
  }
  const out = new Headers();
  for (const h of ['content-type', 'content-disposition', 'retry-after', 'cache-control']) {
    const v = res.headers.get(h);
    if (v) out.set(h, v);
  }
  return new NextResponse(res.status === 204 ? null : res.body, { status: res.status, headers: out });
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
