import { NextResponse } from 'next/server';
import { API_URL, STAFF_ROLES, setSession, type Tokens } from '@/lib/session';

type SignIn = Tokens & { user: { id: string; role: string; name: string | null; email: string | null } };

/** Verify the OTP with the API and open a session only for staff accounts. */
export async function POST(request: Request) {
  const res = await fetch(`${API_URL}/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': request.headers.get('x-forwarded-for') ?? '' },
    body: await request.text(),
    cache: 'no-store',
  });
  const data = (await res.json()) as SignIn & { message?: string };
  if (!res.ok) return NextResponse.json(data, { status: res.status });
  if (!(STAFF_ROLES as readonly string[]).includes(data.user.role)) {
    // Close the session the API just opened: this console is for staff only.
    await fetch(`${API_URL}/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: data.refreshToken }) });
    return NextResponse.json({ statusCode: 403, message: 'This account has no staff role. Ask a super admin to grant one.' }, { status: 403 });
  }
  await setSession(data, data.user.role);
  return NextResponse.json({ user: data.user });
}
