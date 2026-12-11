'use client';

import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { api, type Page } from '@/lib/api';
import { show } from '@/lib/format';

export type Region = { id: string; code: string; name: unknown; timezone: string; isDefault: boolean; active: boolean };

export { addDaysIso, daysInMonth, monthLabel, monthStart, todayIso, weekday, zonedHm, zonedIso } from '@/lib/dates';
import { addDaysIso, daysInMonth, monthLabel, monthStart, todayIso, weekday } from '@/lib/dates';

export function useRegions() {
  return useQuery({
    queryKey: ['regions-all'],
    queryFn: () => api<Page<Region>>('/admin/regions', { query: { limit: 100 } }).then((p) => p.items),
    staleTime: 300_000,
  });
}

export function RegionSelect({ value, onChange, by = 'id', allowAll }: { value: string; onChange: (v: string) => void; by?: 'id' | 'code'; allowAll?: string }) {
  const regions = useRegions();
  return (
    <select className="select" aria-label="Region" value={value} onChange={(e) => onChange(e.target.value)}>
      {allowAll ? <option value="">{allowAll}</option> : null}
      {!allowAll && !value ? <option value="">Choose a region</option> : null}
      {(regions.data ?? []).map((r) => (
        <option key={r.id} value={by === 'id' ? r.id : r.code}>
          {show(r.name)} ({r.code})
        </option>
      ))}
    </select>
  );
}

/** Picks the default region once regions load. */
export function useDefaultRegion(by: 'id' | 'code' = 'id') {
  const regions = useRegions();
  const [value, setValue] = useState('');
  const fallback = regions.data?.find((r) => r.isDefault) ?? regions.data?.[0];
  const current = value || (fallback ? (by === 'id' ? fallback.id : fallback.code) : '');
  const region = regions.data?.find((r) => (by === 'id' ? r.id : r.code) === current) ?? null;
  return { value: current, setValue, region, loading: regions.isLoading };
}

/** A month grid; `render` draws the inside of each in-range day. */
export function MonthGrid({ month, render, today = todayIso() }: { month: string; render: (date: string) => ReactNode; today?: string }) {
  const first = monthStart(month);
  const lead = (weekday(first) + 6) % 7; // weeks start on Monday
  const count = daysInMonth(first);
  const cells = Array.from({ length: Math.ceil((lead + count) / 7) * 7 }, (_, i) => (i < lead || i >= lead + count ? null : addDaysIso(first, i - lead)));
  return (
    <div className="cal" role="grid" aria-label={monthLabel(first)}>
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
        <div key={d} className="cal-head" role="columnheader">
          {d}
        </div>
      ))}
      {cells.map((d, i) =>
        d ? (
          <div key={d} className={`cal-day${d === today ? ' today' : ''}`} role="gridcell">
            <div className="d">{Number(d.slice(8))}</div>
            {render(d)}
          </div>
        ) : (
          <div key={`x${i}`} className="cal-day out" aria-hidden />
        ),
      )}
    </div>
  );
}

export function MonthNav({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const step = (n: number) => {
    const d = new Date(`${monthStart(month)}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + n);
    onChange(d.toISOString().slice(0, 10));
  };
  return (
    <div className="actions" role="group" aria-label="Month">
      <button type="button" className="btn btn-sm" onClick={() => step(-1)} aria-label="Previous month">
        Previous
      </button>
      <strong style={{ minWidth: 150, textAlign: 'center' }}>{monthLabel(month)}</strong>
      <button type="button" className="btn btn-sm" onClick={() => step(1)} aria-label="Next month">
        Next
      </button>
    </div>
  );
}

/** Offset paging for endpoints that take limit/offset and return a plain array. */
export function OffsetPager({ offset, limit, count, onChange }: { offset: number; limit: number; count: number; onChange: (o: number) => void }) {
  if (offset === 0 && count < limit) return null;
  return (
    <div className="table-foot">
      <span className="muted small">
        Showing {offset + 1}–{offset + count}
      </span>
      <div className="actions">
        <button type="button" className="btn btn-sm" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>
          Newer
        </button>
        <button type="button" className="btn btn-sm" disabled={count < limit} onClick={() => onChange(offset + limit)}>
          Older
        </button>
      </div>
    </div>
  );
}

/** Key/value view of a record (submission data, audit diffs). */
export function KeyValues({ data }: { data: Record<string, unknown> }) {
  return (
    <table className="data">
      <tbody>
        {Object.entries(data).map(([k, v]) => (
          <tr key={k}>
            <th style={{ width: 180, textAlign: 'left' }}>{k}</th>
            <td style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{typeof v === 'object' && v !== null ? JSON.stringify(v, null, 2) : show(v)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
