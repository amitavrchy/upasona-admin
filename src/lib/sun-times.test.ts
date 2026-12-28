import { describe, expect, it } from 'vitest';
import { fromParts, moveMinutes, toParts } from './sun-times';

describe('upasona time by the sun', () => {
  it('reads and writes minutes before (negative) and after', () => {
    expect(toParts(-30)).toEqual({ minutes: '30', side: 'before' });
    expect(toParts(15)).toEqual({ minutes: '15', side: 'after' });
    for (const n of [-180, -1, 0, 45]) expect(fromParts(toParts(n))).toBe(n);
    expect(Object.is(fromParts({ minutes: '0', side: 'before' }), 0)).toBe(true);
    expect(fromParts({ minutes: '', side: 'before' })).toBe(0);
  });

  it('shows the moved time in the region', () => {
    expect(moveMinutes('2026-12-28T00:38:00.000Z', -30, 'Asia/Dhaka')).toBe('06:08');
    expect(moveMinutes('2026-12-28T11:20:00.000Z', 0, 'Asia/Dhaka')).toBe('17:20');
  });
});
