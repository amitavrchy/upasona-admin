import { describe, expect, it } from 'vitest';
import { emailOtpBody } from './login';

describe('emailOtpBody', () => {
  it('accepts an email and forces the email channel', () => {
    expect(emailOtpBody({ destination: ' Admin@Upasona.Local ' })).toEqual({ channel: 'email', destination: 'admin@upasona.local' });
    expect(emailOtpBody({ channel: 'email', destination: 'a@b.co', code: ' 123456 ' })).toEqual({ channel: 'email', destination: 'a@b.co', code: '123456' });
  });

  it('rejects phone/SMS sign-in and bad emails', () => {
    expect(emailOtpBody({ channel: 'sms', destination: '+8801712345678' })).toBeNull();
    expect(emailOtpBody({ channel: 'sms', destination: 'a@b.co' })).toBeNull();
    expect(emailOtpBody({ destination: '+8801712345678' })).toBeNull();
    expect(emailOtpBody({ destination: 42 })).toBeNull();
  });
});
