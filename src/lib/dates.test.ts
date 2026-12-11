import { describe, expect, it } from 'vitest';
import { addDaysIso, daysInMonth, monthStart, weekday, zonedHm, zonedIso } from './dates';

describe('calendar dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('knows month lengths and weekdays', () => {
    expect(monthStart('2027-02-17')).toBe('2027-02-01');
    expect(daysInMonth('2027-02-10')).toBe(28);
    expect(daysInMonth('2028-02-10')).toBe(29);
    expect(weekday('2026-12-11')).toBe(5); // Friday
  });

  it('turns a region wall time into an instant and back', () => {
    expect(zonedIso('2027-01-01', '05:45', 'Asia/Dhaka')).toBe('2026-12-31T23:45:00.000Z');
    expect(zonedIso('2027-01-01', '05:45', 'Asia/Kolkata')).toBe('2027-01-01T00:15:00.000Z');
    expect(zonedHm('2026-12-31T23:45:00.000Z', 'Asia/Dhaka')).toBe('05:45');
    // Diaspora zone with daylight saving: summer and winter offsets differ.
    expect(zonedIso('2027-07-01', '06:00', 'America/New_York')).toBe('2027-07-01T10:00:00.000Z');
    expect(zonedIso('2027-01-01', '06:00', 'America/New_York')).toBe('2027-01-01T11:00:00.000Z');
  });
});
