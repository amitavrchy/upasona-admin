import { NextResponse } from 'next/server';
import { tenantCookies } from '@/lib/session';

/**
 * Which organisation the console works in: the one the account signed in to (none = the main app).
 * Nobody switches: an organisation's data is for its own staff only, so main-app staff, Super
 * Admins included, can't open one.
 */
export async function GET() {
  const { home } = await tenantCookies();
  return NextResponse.json({ home, current: home, canSwitch: false, options: [] });
}

export function POST() {
  return NextResponse.json({ statusCode: 403, message: 'An organisation is run by its own staff: sign in with its code.' }, { status: 403 });
}
