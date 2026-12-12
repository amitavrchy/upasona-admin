import { describe, expect, it } from 'vitest';
import { DICTS, parseUiLocale, translate } from './i18n';
import { NAV, RESOURCES } from './resources';

describe('console i18n', () => {
  it('falls back to English and fills placeholders', () => {
    expect(translate('en', 'New {thing}', { thing: 'video' })).toBe('New video');
    expect(translate('bn', 'New {thing}', { thing: 'ভিডিও' })).toBe('নতুন ভিডিও');
    expect(translate('hi', 'Not translated yet')).toBe('Not translated yet');
    expect(parseUiLocale('hi')).toBe('hi');
    expect(parseUiLocale('fr')).toBe('en');
  });

  it('Bangla and Hindi have the same keys and keep placeholders', () => {
    const { bn, hi } = DICTS;
    expect(Object.keys(hi).sort()).toEqual(Object.keys(bn).sort());
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [key, value] of [...Object.entries(bn), ...Object.entries(hi)]) expect(ph(value), key).toEqual(ph(key));
  });

  it('translates every sidebar label and content-type title', () => {
    const labels = [...NAV.map((g) => g.label), ...NAV.flatMap((g) => g.items.map((i) => i.label)), ...RESOURCES.map((r) => r.title)];
    for (const l of new Set(labels)) {
      expect(DICTS.bn[l], l).toBeTruthy();
      expect(DICTS.hi[l], l).toBeTruthy();
    }
  });
});
