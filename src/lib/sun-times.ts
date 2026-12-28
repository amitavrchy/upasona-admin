/** `GET /admin/upasona/sun-times`: minutes from sunrise and sunset, negative = before. */
export type SunTimes = { enabled: boolean; morningOffsetMinutes: number; eveningOffsetMinutes: number };
export type SunInfo = { event: 'sunrise' | 'sunset'; at: string; offsetMinutes: number };
export type OffsetParts = { minutes: string; side: 'before' | 'after' };

export const toParts = (offset: number): OffsetParts => ({ minutes: String(Math.abs(offset)), side: offset > 0 ? 'after' : 'before' });

export function fromParts({ minutes, side }: OffsetParts) {
  const n = Math.round(Number(minutes)) || 0;
  return side === 'before' && n ? -n : n;
}

/** HH:MM in the region's time zone, `minutes` after an instant. */
export const moveMinutes = (iso: string, minutes: number, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(Date.parse(iso) + minutes * 60_000));
