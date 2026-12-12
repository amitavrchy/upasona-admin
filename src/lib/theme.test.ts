import { describe, expect, it } from 'vitest';
import { parsePref, resolveTheme, THEME_KEY, THEME_SCRIPT } from './theme';

describe('theme', () => {
  it('parses stored preferences, defaulting to system', () => {
    expect(parsePref('dark')).toBe('dark');
    expect(parsePref('light')).toBe('light');
    expect(parsePref(null)).toBe('system');
    expect(parsePref('purple')).toBe('system');
  });

  it('resolves system against the OS setting', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('the pre-paint script applies the stored choice', () => {
    const attrs: Record<string, string> = {};
    const run = (stored: string | null, systemDark: boolean) => {
      const env = {
        localStorage: { getItem: (k: string) => (k === THEME_KEY ? stored : null) },
        window: { matchMedia: () => ({ matches: systemDark }) },
        document: { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } },
      };
      new Function('localStorage', 'window', 'document', THEME_SCRIPT)(env.localStorage, env.window, env.document);
      return attrs['data-theme'];
    };
    expect(run('dark', false)).toBe('dark');
    expect(run('light', true)).toBe('light');
    expect(run(null, true)).toBe('dark');
    expect(run(null, false)).toBe('light');
  });
});
