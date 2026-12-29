import { NextResponse } from 'next/server';
import { emailOtpBody } from '@/lib/login';
import { API_URL, TENANT_CODE } from '@/lib/session';

/** Ask the API for a sign-in code; `tenant` (an organisation code) signs in to that organisation. */
export async function POST(request: Request) {
  const { tenant, ...input } = (await request.json().catch(() => ({}))) as { tenant?: string } & Record<string, unknown>;
  const body = emailOtpBody(input);
  if (!body) return NextResponse.json({ statusCode: 400, message: 'Sign in with your email address.' }, { status: 400 });
  const code = tenant?.trim().toLowerCase();
  if (code && !TENANT_CODE.test(code)) return NextResponse.json({ statusCode: 400, message: 'Check the organisation code.' }, { status: 400 });
  const res = await fetch(`${API_URL}/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': request.headers.get('x-forwarded-for') ?? '', ...(code ? { 'X-Tenant': code } : {}) },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  return new NextResponse(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json' } });
}
