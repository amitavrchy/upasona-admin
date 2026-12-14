import { describe, expect, it } from 'vitest';
import { messageFor, render, smsHref, unfilled, whatsappHref } from './messaging';

const vars = { name: 'Ratan Das', memberNo: 'M-00001', owed: '250 BDT', months: 2, org: 'Shanti' };

describe('messaging', () => {
  it('fills placeholders and adds the signature once', () => {
    expect(render('Dear {name}, you owe {owed} for {months} months.', vars)).toBe('Dear Ratan Das, you owe 250 BDT for 2 months.');
    expect(messageFor('Hello {name}', vars, '— Shanti Sangha')).toBe('Hello Ratan Das\n— Shanti Sangha');
    expect(messageFor('Hello {name}\n— Shanti Sangha', vars, '— Shanti Sangha')).toBe('Hello Ratan Das\n— Shanti Sangha');
    expect(unfilled(render('Hi {name} {oops}', { ...vars }))).toEqual(['oops']);
    expect(unfilled(render('Hi {owed}', { ...vars, owed: '' }))).toEqual(['owed']);
  });

  it('builds SMS and WhatsApp links', () => {
    expect(smsHref(['01712-345678'], 'Hi & bye')).toBe('sms:01712345678?body=Hi%20%26%20bye');
    expect(smsHref(['017', '+88018'], 'x', true)).toBe('sms:017,+88018&body=x');
    expect(whatsappHref('8801712345678', 'নমস্কার')).toBe(`https://wa.me/8801712345678?text=${encodeURIComponent('নমস্কার')}`);
  });
});
