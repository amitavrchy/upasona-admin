import { describe, expect, it } from 'vitest';
import { humanize, money, show } from './format';
import { rowLabel } from './labels';

describe('display helpers', () => {
  it('shows localized text in English, falling back to Bangla', () => {
    expect(show({ bn: 'গীতা', en: 'Gita' })).toBe('Gita');
    expect(show({ bn: 'গীতা' })).toBe('গীতা');
    expect(show(null)).toBe('—');
    expect(show([true, false])).toBe('Yes, No');
  });

  it('formats minor currency units', () => {
    expect(money(150000, 'BDT')).toContain('1,500.00');
    expect(money(500, 'JPY')).toContain('500');
  });

  it('turns keys into labels', () => {
    expect(humanize('regionId')).toBe('Region');
    expect(humanize('audio_key')).toBe('Audio key');
    expect(humanize('sourceUrl')).toBe('Source URL');
  });

  it('labels rows by their most meaningful field', () => {
    expect(rowLabel({ id: 'x', title: { bn: 'অধ্যায়', en: 'Chapter' } })).toBe('Chapter');
    expect(rowLabel({ id: 'x', chapter: 2, number: 47, translation: 'ignored' })).toBe('2.47');
    expect(rowLabel({ id: 'abc' })).toBe('abc');
  });
});
