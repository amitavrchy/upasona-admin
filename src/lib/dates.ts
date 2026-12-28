/** Calendar maths on plain YYYY-MM-DD strings (UTC), so time zones never shift a date. */
export const todayIso = () => new Date().toISOString().slice(0, 10);
export const addDaysIso = (d: string, n: number) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
export const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
export const daysInMonth = (d: string) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 0)).getUTCDate();
export const monthLabel = (d: string) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
/** "2026-12-01" → "Dec 26", for month axes. */
export const shortMonth = (d: string) => new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${d.slice(0, 7)}-01T00:00:00Z`));
/** The last day of a one-year term starting on `d` (29 February ends on 28 February). */
export const yearFrom = (d: string) => (d.slice(4) === '-02-29' ? `${Number(d.slice(0, 4)) + 1}-02-28` : addDaysIso(`${Number(d.slice(0, 4)) + 1}${d.slice(4)}`, -1));
export const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();

/** Local wall time in a zone → ISO instant (for times entered as HH:MM for a region). */
export function zonedIso(date: string, hm: string, timeZone: string) {
  const guess = new Date(`${date}T${hm}:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(guess)
      .map((p) => [p.type, p.value]),
  );
  const asLocal = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  return new Date(guess.getTime() - (asLocal - guess.getTime())).toISOString();
}
/** ISO instant → HH:MM in a zone. */
export const zonedHm = (iso: string | null | undefined, timeZone: string) =>
  iso ? new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)) : '';
