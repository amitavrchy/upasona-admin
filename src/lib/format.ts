export type Localized = { bn?: string; en?: string; hi?: string; sa?: string };
export const LOCALES = ['bn', 'en', 'hi', 'sa'] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_NAMES: Record<Locale, string> = { bn: 'বাংলা', en: 'English', hi: 'हिन्दी', sa: 'संस्कृतम्' };

export const isLocalized = (v: unknown): v is Localized =>
  !!v && typeof v === 'object' && !Array.isArray(v) && 'bn' in (v as object);

/** Best display string for any cell value: localized text prefers English, then Bangla. */
export function show(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (isLocalized(v)) return v.en || v.bn || '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.length ? v.map(show).join(', ') : '—';
  if (typeof v === 'object') return JSON.stringify(v);
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return dateTime(s);
  return s;
}

export const dateTime = (v: string | Date | null | undefined) =>
  v ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v)) : '—';
export const date = (v: string | Date | null | undefined) =>
  v ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(v)) : '—';
export const number = (n: number | null | undefined) => (n === null || n === undefined ? '—' : new Intl.NumberFormat('en-IN').format(n));

/** Minor units → "৳1,500.00"-style text. */
export const money = (minor: number, currency: string) => {
  const decimals = ['JPY', 'KRW'].includes(currency) ? 0 : 2;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(minor / 10 ** decimals);
};

export const humanize = (key: string) =>
  key
    .replace(/Id$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .replace(/\b(Url|Ics|Pdf|Id|Xp|Srs|Otp)\b/gi, (m) => m.toUpperCase());

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
