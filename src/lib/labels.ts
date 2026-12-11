import { show } from './format';

const LABEL_KEYS = ['title', 'name', 'label', 'question', 'latin', 'devanagari', 'sanskrit', 'pattern', 'text', 'body', 'code', 'slug', 'date'];

/** A human label for any row: its title/name/etc., localized to English or Bangla. */
export function rowLabel(row: Record<string, unknown> | undefined | null, labelField?: string): string {
  if (!row) return '';
  const keys = labelField ? [labelField, ...LABEL_KEYS] : LABEL_KEYS;
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null && v !== '') {
      const s = show(v);
      const extra = typeof row.number === 'number' && typeof row.chapter === 'number' ? ` ${row.chapter}.${row.number}` : '';
      return (s.length > 90 ? `${s.slice(0, 88)}…` : s) + extra;
    }
  }
  if (typeof row.chapter === 'number' && typeof row.number === 'number') return `${row.chapter}.${row.number}`;
  return String(row.id ?? '');
}
