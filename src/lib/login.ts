// Staff sign in with an email OTP only: there is no SMS provider, so phone codes are not offered.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type EmailOtpBody = { channel: 'email'; destination: string; code?: string };

/** Builds the body sent to the API, forcing the email channel; null when the email is not valid. */
export function emailOtpBody(input: Record<string, unknown>): EmailOtpBody | null {
  const destination = typeof input.destination === 'string' ? input.destination.trim().toLowerCase() : '';
  if (input.channel !== undefined && input.channel !== 'email') return null;
  if (!EMAIL.test(destination)) return null;
  const body: EmailOtpBody = { channel: 'email', destination };
  if (typeof input.code === 'string') body.code = input.code.trim();
  return body;
}
