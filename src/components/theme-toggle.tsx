'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useT } from './locale';
import { parsePref, resolveTheme, THEME_KEY, THEME_PREFS, type ThemePref } from '@/lib/theme';

const LABEL: Record<ThemePref, string> = { system: 'System theme', light: 'Light theme', dark: 'Dark theme' };
const EVENT = 'upasona-theme';

function read(): ThemePref {
  try {
    return parsePref(localStorage.getItem(THEME_KEY));
  } catch {
    return 'system';
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function apply(pref: ThemePref) {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-theme', resolveTheme(pref, dark));
}

/** Light / dark / system switch, saved per browser (other tabs follow via the storage event). */
export function ThemeToggle() {
  const pref = useSyncExternalStore(subscribe, read, () => 'system' as ThemePref);
  const t = useT();

  useEffect(() => {
    apply(pref);
    if (pref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => apply('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [pref]);

  return (
    <label className="theme-toggle">
      <span className="sr-only">{t('Theme')}</span>
      <select
        className="select"
        value={pref}
        onChange={(e) => {
          const next = parsePref(e.target.value);
          try {
            if (next === 'system') localStorage.removeItem(THEME_KEY);
            else localStorage.setItem(THEME_KEY, next);
          } catch {
            // Storage can be unavailable (private mode); the choice still applies to this page.
          }
          apply(next);
          window.dispatchEvent(new Event(EVENT));
        }}
      >
        {THEME_PREFS.map((p) => (
          <option key={p} value={p}>
            {t(LABEL[p])}
          </option>
        ))}
      </select>
    </label>
  );
}
