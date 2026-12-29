import { NextResponse } from 'next/server';
import { emailOtpBody } from '@/lib/login';
import { API_URL, STAFF_ROLES, TENANT_CODE, setSession, setTenantCookies, type Tokens } from '@/lib/session';

type SignIn = Tokens & { user: { id: string; role: string; name: string | null; email: string | null } };

/**
 * Verify the OTP with the API and open a session only for staff accounts. With an organisation
 * code the account is that organisation's: the console then works in it and can't switch.
 */
export async function POST(request: Request) {
  const { tenant, ...input } = (await request.json().catch(() => ({}))) as { tenant?: string } & Record<string, unknown>;
  const body = emailOtpBody(input);
  if (!body) return NextResponse.json({ statusCode: 400, message: 'Sign in with your email address.' }, { status: 400 });
  const code = tenant?.trim().toLowerCase() || null;
  if (code && !TENANT_CODE.test(code)) return NextResponse.json({ statusCode: 400, message: 'Check the organisation code.' }, { status: 400 });
  const tenantHeader: Record<string, string> = code ? { 'X-Tenant': code } : {};
  const res = await fetch(`${API_URL}/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': request.headers.get('x-forwarded-for') ?? '', ...tenantHeader },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const data = (await res.json()) as SignIn & { message?: string };
  if (!res.ok) return NextResponse.json(data, { status: res.status });
  if (!(STAFF_ROLES as readonly string[]).includes(data.user.role)) {
    // Close the session the API just opened: this console is for staff only.
    await fetch(`${API_URL}/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...tenantHeader }, body: JSON.stringify({ refreshToken: data.refreshToken }) });
    return NextResponse.json({ statusCode: 403, message: 'This account has no staff role. Ask a super admin to grant one.' }, { status: 403 });
  }
  await setSession(data, data.user.role);
  await setTenantCookies(code, code);
  return NextResponse.json({ user: data.user });
}
