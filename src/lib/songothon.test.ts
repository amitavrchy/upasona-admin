import { describe, expect, it } from 'vitest';
import { shortMonth, yearFrom } from './dates';
import { DICTS } from './i18n';
import { SONGOTHON_TEXT } from './i18n-songothon';
import { COMMON_SERVICES, FUND_LABEL, KIND_LABEL, WEEKDAYS, move, percentOf } from './songothon';

describe('songothon helpers', () => {
  it('gives a committee a one-year term', () => {
    expect(yearFrom('2027-01-01')).toBe('2027-12-31');
    expect(yearFrom('2027-07-15')).toBe('2028-07-14');
    expect(yearFrom('2028-02-29')).toBe('2029-02-28');
    expect(shortMonth('2026-12')).toBe('Dec 26');
  });

  it('moves people up and down a list without losing anyone', () => {
    expect(move(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(move(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });

  it('shows progress only against a real target', () => {
    expect(percentOf(50, 200)).toBe(25);
    expect(percentOf(300, 200)).toBe(100);
    expect(percentOf(50, null)).toBeNull();
    expect(percentOf(50, 0)).toBeNull();
  });

  it('offers rites the API accepts as keys', () => {
    for (const s of COMMON_SERVICES) expect(s.key).toMatch(/^[a-z0-9-]{2,40}$/);
  });

  it('writes each translation once and covers the label tables', () => {
    const keys = SONGOTHON_TEXT.map(([en]) => en);
    expect(new Set(keys).size).toBe(keys.length);
    for (const l of [...Object.values(FUND_LABEL), ...Object.values(KIND_LABEL), ...WEEKDAYS]) {
      expect(DICTS.bn[l], l).toBeTruthy();
      expect(DICTS.hi[l], l).toBeTruthy();
    }
  });
});
