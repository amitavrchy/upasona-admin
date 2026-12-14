import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { API_URL, COOKIE, TENANT_CODE, refreshSession, setTenantCookies, tenantCookies } from '@/lib/session';

type Org = { code: string; name: string; status: string; branding: { appName: string; primaryColor?: string } };

/** Organisations a main-app super admin can switch to (always asked of the main app, never inside one). */
async function organisations(): Promise<Org[] | null> {
  const jar = await cookies();
  const call = (token: string | undefined) => fetch(`${API_URL}/admin/tenants`, { headers: token ? { authorization: `Bearer ${token}` } : {}, cache: 'no-store' });
  let res = await call(jar.get(COOKIE.access)?.value);
  if (res.status === 401) {
    const token = await refreshSession();
    if (!token) return null;
    res = await call(token);
  }
  return res.ok ? ((await res.json()) as Org[]) : null;
}

/** Which organisation the console works in, the account's own one, and (main-app staff) where it may switch. */
export async function GET() {
  const { home, tenant } = await tenantCookies();
  const orgs = home ? null : await organisations();
  return NextResponse.json({
    home,
    current: tenant,
    canSwitch: !home && !!orgs,
    options: (orgs ?? []).filter((o) => o.status !== 'provisioning').map((o) => ({ code: o.code, name: o.name, appName: o.branding.appName, status: o.status })),
  });
}

/** Switch the organisation being worked in ({ code: null } is the main app). */
export async function POST(request: Request) {
  const { home } = await tenantCookies();
  if (home) return NextResponse.json({ statusCode: 403, message: 'This account belongs to one organisation.' }, { status: 403 });
  const { code } = (await request.json().catch(() => ({}))) as { code?: string | null };
  if (code && !TENANT_CODE.test(code)) return NextResponse.json({ statusCode: 400, message: 'Check the organisation code.' }, { status: 400 });
  if (code) {
    const orgs = await organisations();
    if (!orgs?.some((o) => o.code === code && o.status !== 'provisioning')) {
      return NextResponse.json({ statusCode: 404, message: 'No organisation with this code.' }, { status: 404 });
    }
  }
  await setTenantCookies(null, code ?? null);
  return NextResponse.json({ current: code ?? null });
}
