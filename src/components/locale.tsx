'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { parseUiLocale, translate, UI_LOCALE_KEY, UI_LOCALES, type UiLocale } from '@/lib/i18n';

const EVENT = 'upasona-locale';

function read(): UiLocale {
  try {
    return parseUiLocale(localStorage.getItem(UI_LOCALE_KEY));
  } catch {
    return 'en';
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

/** The console's interface language (saved per browser; English on the server). */
export function useUiLocale(): UiLocale {
  return useSyncExternalStore(subscribe, read, () => 'en' as UiLocale);
}

export type T = (key: string, vars?: Record<string, string | number>) => string;

/** `t('New {thing}', { thing })`: English keys, Bangla/Hindi where translated. */
export function useT(): T {
  const locale = useUiLocale();
  return useCallback<T>((key, vars) => translate(locale, key, vars), [locale]);
}

export function LanguageSelect() {
  const locale = useUiLocale();
  const t = useT();
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return (
    <label className="theme-toggle">
      <span className="sr-only">{t('Language')}</span>
      <select
        className="select"
        value={locale}
        onChange={(e) => {
          try {
            localStorage.setItem(UI_LOCALE_KEY, parseUiLocale(e.target.value));
          } catch {
            // Storage unavailable: nothing to persist.
          }
          window.dispatchEvent(new Event(EVENT));
        }}
      >
        {UI_LOCALES.map((l) => (
          <option key={l.value} value={l.value} lang={l.value}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
