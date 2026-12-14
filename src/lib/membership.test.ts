import { describe, expect, it } from 'vitest';
import { addMonths, mismatch, nameOf, periodLabel, periodRange, toMajorText, toMinor } from './membership';

describe('membership helpers', () => {
  it('moves and lists dues months', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(periodRange('2026-11', '2027-01')).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(periodRange('2027-01', '2026-11')).toEqual([]);
    expect(periodLabel('2026-12')).toMatch(/Dec.*2026/);
  });

  it('reads taka amounts as paisa', () => {
    expect(toMinor('200')).toBe(20000);
    expect(toMinor('1,250.50')).toBe(125050);
    expect(toMinor('৳ 75')).toBe(7500);
    expect(toMinor('12.345')).toBeNull();
    expect(toMinor('-5')).toBeNull();
    expect(toMinor('')).toBeNull();
    expect(toMajorText(20000)).toBe('200');
    expect(toMajorText(125050)).toBe('1250.50');
  });

  it('names and mismatches', () => {
    expect(nameOf({ bn: 'সাধারণ', en: 'General' })).toBe('General');
    expect(nameOf({ bn: 'সাধারণ' })).toBe('সাধারণ');
    expect(nameOf(null)).toBe('');
    expect(mismatch({ amount: 100, expectedAmount: 100 })).toBe(false);
    expect(mismatch({ amount: 90, expectedAmount: 100 })).toBe(true);
  });
});
