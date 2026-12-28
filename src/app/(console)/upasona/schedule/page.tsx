'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Bars, ChartCard, TimeColumns, pct } from '@/components/charts';
import { ImportDialog } from '@/components/import-dialog';
import { errorText, useSession, useToast } from '@/components/providers';
import { RefMulti } from '@/components/ref-select';
import { SunTimesPanel } from '@/components/sun-times';
import { MonthGrid, MonthNav, RegionSelect, addDaysIso, daysInMonth, monthStart, todayIso, useDefaultRegion } from '@/components/tools';
import { ErrorBox, Gate, Loading, PageHeader, Stat, Tabs } from '@/components/ui';
import { api, exportFile } from '@/lib/api';
import { number, show } from '@/lib/format';
import type { SunInfo } from '@/lib/sun-times';

type Entry = { /** Null: no entry typed, the time comes from the sun. */ id: string | null; sun: SunInfo | null; date: string; slot: 'morning' | 'evening'; time: string; windowMinutes: number; sessionId: string | null; note: string | null; sessionTitle: unknown; sessionStatus: string | null };
type Issue = { date: string; level: 'error' | 'warning'; code: string; message: string };
type Calendar = { bySun: boolean; region: { id: string; code: string; timezone: string }; from: string; to: string; days: { date: string; morning: Entry | null; evening: Entry | null; issues: Issue[] }[] };
type Validation = { ok: boolean; regions: { region: { id: string; code: string }; from: string; to: string; coverageDays: number; bySun: boolean; errors: number; warnings: number; issues: Issue[] }[] };

type Tab = 'calendar' | 'validate' | 'copy' | 'analytics';

export default function ScheduleManagerPage() {
  return (
    <Gate module="upasona">
      <ScheduleManager />
    </Gate>
  );
}

function ScheduleManager() {
  const [tab, setTab] = useState<Tab>('calendar');
  const region = useDefaultRegion();
  const qc = useQueryClient();
  const { can } = useSession();
  const today = useQuery({
    queryKey: ['schedule', 'calendar', region.value, 'today'],
    queryFn: () => api<Calendar>('/admin/upasona/schedule-tools/calendar', { query: { regionId: region.value, from: todayIso(), days: 1 } }),
    enabled: !!region.value,
  });
  return (
    <>
      <PageHeader
        title="Upasona schedule"
        intro="Morning and evening times per date and region, by sunrise and sunset or as typed. The app keeps them on the phone so alarms ring offline."
        actions={
          can('upasona', 'write') ? (
            <>
              <ImportDialog
                path="upasona/schedules"
                title="Schedule CSV"
                endpoint="/admin/upasona/schedule-tools/import"
                templateHref="/admin/upasona/schedule-tools/template.csv"
                withDefaults={false}
                extraBody={{ overwrite: true }}
                description="Columns: region (code), date, slot (morning or evening), time (HH:MM), session (slug), window_minutes. Every row is checked; nothing is written unless the whole file is valid. Existing days are overwritten."
                onDone={() => qc.invalidateQueries({ queryKey: ['schedule'] })}
              />
              <button type="button" className="btn" onClick={() => exportFile('/admin/upasona/schedules/export', `schedule-${region.region?.code ?? 'all'}.csv`, 'csv', { regionId: region.value || undefined }).catch(() => undefined)}>
                Export CSV
              </button>
            </>
          ) : null
        }
      />
      <div className="filters">
        <RegionSelect value={region.value} onChange={region.setValue} />
      </div>
      <SunTimesPanel today={today.data ? { day: today.data.days[0], timezone: today.data.region.timezone } : undefined} />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'calendar', label: 'Calendar' },
          { value: 'validate', label: 'Validation' },
          { value: 'copy', label: 'Copy forward' },
          { value: 'analytics', label: 'Completion' },
        ]}
      />
      {!region.value ? (
        region.loading ? <Loading /> : <div className="empty">Add a region first under Platform, then Regions.</div>
      ) : tab === 'calendar' ? (
        <CalendarView regionId={region.value} />
      ) : tab === 'validate' ? (
        <ValidationView regionId={region.value} />
      ) : tab === 'copy' ? (
        <CopyForward regionId={region.value} />
      ) : (
        <Completion regionId={region.value} />
      )}
    </>
  );
}

function CalendarView({ regionId }: { regionId: string }) {
  const [month, setMonth] = useState(monthStart(todayIso()));
  const cal = useQuery({
    queryKey: ['schedule', 'calendar', regionId, month],
    queryFn: () => api<Calendar>('/admin/upasona/schedule-tools/calendar', { query: { regionId, from: month, days: daysInMonth(month) } }),
  });
  const byDate = new Map(cal.data?.days.map((d) => [d.date, d]));
  const errors = cal.data?.days.filter((d) => d.date >= todayIso()).reduce((n, d) => n + d.issues.filter((i) => i.level === 'error').length, 0) ?? 0;
  const today = todayIso();
  const entry = (date: string, slot: 'morning' | 'evening', e: Entry | null) =>
    !e && date < today ? null : e && !e.id ? (
      <span className={`chip${slot === 'evening' ? ' chip-evening' : ''}`} title={`${slot} ${e.time.slice(0, 5)}`}>
        {e.time.slice(0, 5)} Default session
      </span>
    ) : e ? (
      <Link href={`/c/upasona/schedules/${e.id}`} className={`chip${slot === 'evening' ? ' chip-evening' : ''}`} title={`${slot} ${e.time.slice(0, 5)} · ${show(e.sessionTitle)}`}>
        {e.time.slice(0, 5)} {e.sessionTitle ? show(e.sessionTitle) : 'Default session'}
      </Link>
    ) : (
      <Link href={`/c/upasona/schedules/new?regionId=${regionId}&date=${date}&slot=${slot}`} className="chip chip-missing">
        No {slot} time
      </Link>
    );
  return (
    <section className="section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
        <MonthNav month={month} onChange={setMonth} />
        <span className="muted small">
          {cal.data ? (errors ? `${errors} problems in the days ahead. Days in red need a time.` : 'Every upcoming day this month has both sessions.') : null} {cal.data?.bySun ? 'Times follow sunrise and sunset.' : null} Times are local to {cal.data?.region.timezone ?? 'the region'}.
        </span>
      </div>
      <ErrorBox error={cal.error} />
      {cal.isLoading ? (
        <Loading />
      ) : (
        <MonthGrid
          month={month}
          render={(date) => {
            const d = byDate.get(date);
            if (!d) return null;
            return (
              <>
                {entry(date, 'morning', d.morning)}
                {entry(date, 'evening', d.evening)}
                {d.issues
                  .filter((i) => i.code !== 'missing_slot' && date >= today)
                  .map((i) => (
                    <span key={i.code + i.message} className={`chip ${i.level === 'error' ? 'chip-missing' : 'chip-special'}`} title={i.message}>
                      {i.message}
                    </span>
                  ))}
              </>
            );
          }}
        />
      )}
    </section>
  );
}

function ValidationView({ regionId }: { regionId: string }) {
  const [all, setAll] = useState(false);
  const [days, setDays] = useState(35);
  const v = useQuery({ queryKey: ['schedule', 'validate', all ? null : regionId, days], queryFn: () => api<Validation>('/admin/upasona/schedule-tools/validate', { query: { regionId: all ? undefined : regionId, days } }) });
  return (
    <section className="section">
      <div className="filters">
        <label className="check">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> All active regions
        </label>
        <label className="check">
          Next
          <select className="select" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Days to check">
            {[30, 35, 60, 90, 120].map((d) => (
              <option key={d} value={d}>
                {d} days
              </option>
            ))}
          </select>
        </label>
      </div>
      <ErrorBox error={v.error} />
      {!v.data ? (
        <Loading />
      ) : (
        v.data.regions.map((r) => (
          <div key={r.region.id} className="panel panel-pad" style={{ marginBottom: 14 }}>
            <h2 style={{ marginBottom: 8 }}>
              {r.region.code} <span className={`badge badge-${r.errors ? 'error' : 'ok'}`}>{r.errors ? `${r.errors} errors` : 'Ready'}</span>
            </h2>
            <dl className="stat-row" style={{ marginBottom: 10 }}>
              <Stat label="Covered ahead" value={r.bySun ? 'Every day' : `${r.coverageDays} days`} />
              <Stat label="Errors" value={r.errors} />
              <Stat label="Warnings" value={r.warnings} />
            </dl>
            {r.issues.length ? (
              <div className="table-wrap" style={{ maxHeight: 280, overflowY: 'auto' }}>
                <table className="data">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Level</th>
                      <th>Problem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.issues.map((i, n) => (
                      <tr key={n}>
                        <td className="num">{i.date}</td>
                        <td>
                          <span className={`badge badge-${i.level === 'error' ? 'error' : 'pending'}`}>{i.level}</span>
                        </td>
                        <td>{i.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">No problems from {r.from} to {r.to}.</p>
            )}
          </div>
        ))
      )}
    </section>
  );
}

function CopyForward({ regionId }: { regionId: string }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const t = todayIso();
  const [f, setF] = useState({ sourceFrom: t, sourceTo: addDaysIso(t, 6), targetFrom: addDaysIso(t, 7), until: addDaysIso(t, 34), overwrite: false });
  const [toRegionIds, setTo] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; updated: number; skipped: number; regions: number; days: number } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <section className="section panel panel-pad">
      <p className="muted" style={{ marginBottom: 14 }}>
        Repeat a block of days (for example one week) forward until a date. Add other regions to copy the same times there too.
      </p>
      <form
        className="grid-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const r = await api<NonNullable<typeof result>>('/admin/upasona/schedule-tools/copy-forward', { body: { regionId, ...f, toRegionIds: toRegionIds.length ? toRegionIds : undefined } });
            setResult(r);
            toast(`Copied: ${r.created} new, ${r.updated} replaced`);
            qc.invalidateQueries({ queryKey: ['schedule'] });
          } catch (err) {
            toast(errorText(err), 'error');
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="field">
          <label htmlFor="cf-sf">Copy from</label>
          <input id="cf-sf" type="date" className="input" value={f.sourceFrom} onChange={set('sourceFrom')} required />
        </div>
        <div className="field">
          <label htmlFor="cf-st">to (inclusive)</label>
          <input id="cf-st" type="date" className="input" value={f.sourceTo} onChange={set('sourceTo')} required />
        </div>
        <div className="field">
          <label htmlFor="cf-tf">Paste starting</label>
          <input id="cf-tf" type="date" className="input" value={f.targetFrom} onChange={set('targetFrom')} required />
        </div>
        <div className="field">
          <label htmlFor="cf-u">Repeat until</label>
          <input id="cf-u" type="date" className="input" value={f.until} onChange={set('until')} required />
        </div>
        <div className="field span-all">
          <label htmlFor="cf-to">Paste into these regions instead (optional)</label>
          <RefMulti id="cf-to" resource="regions" value={toRegionIds} onChange={setTo} />
        </div>
        <label className="check span-all">
          <input type="checkbox" checked={f.overwrite} onChange={set('overwrite')} /> Replace days that already have times
        </label>
        <div className="actions span-all">
          <button className="btn btn-primary" disabled={busy || !can('upasona', 'write')}>
            {busy ? 'Copying…' : 'Copy forward'}
          </button>
        </div>
      </form>
      {result ? (
        <dl className="stat-row" style={{ marginTop: 16 }}>
          <Stat label="New entries" value={result.created} />
          <Stat label="Replaced" value={result.updated} />
          <Stat label="Kept (already set)" value={result.skipped} />
          <Stat label="Days × regions" value={`${result.days} × ${result.regions}`} />
        </dl>
      ) : null}
    </section>
  );
}

type Analytics = {
  from: string;
  to: string;
  daily: { date: string; morning: number; evening: number; users: number; eligible: number; completionRate: number }[];
  totals: { completed: number; skipped: number; minutes: number; lateShare: number; autoShare: number };
  bySlot: { morning: number; evening: number };
  streakDistribution: { bucket: string; users: number }[];
  dropOff: { previous: number; retained: number; dropped: number; rate: number };
  byRegion: { region: string; completed: number; users: number }[];
};

function Completion({ regionId }: { regionId: string }) {
  const [scope, setScope] = useState<'region' | 'all'>('region');
  const a = useQuery({ queryKey: ['schedule', 'analytics', scope === 'all' ? null : regionId], queryFn: () => api<Analytics>('/admin/upasona/analytics', { query: { regionId: scope === 'all' ? undefined : regionId } }) });
  return (
    <section className="section">
      <div className="filters">
        <select className="select" value={scope} onChange={(e) => setScope(e.target.value as 'region' | 'all')} aria-label="Scope">
          <option value="region">This region</option>
          <option value="all">All regions</option>
        </select>
      </div>
      <ErrorBox error={a.error} />
      {!a.data ? (
        <Loading />
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 16 }}>
            <Stat label="Completed (30 days)" value={number(a.data.totals.completed)} />
            <Stat label="Skipped" value={number(a.data.totals.skipped)} />
            <Stat label="Minutes" value={number(a.data.totals.minutes)} />
            <Stat label="Marked late" value={pct(a.data.totals.lateShare)} />
            <Stat label="Auto-marked" value={pct(a.data.totals.autoShare)} />
            <Stat label="Weekly drop-off" value={pct(a.data.dropOff.rate)} />
          </dl>
          <div className="chart-grid">
            <ChartCard title="Completions per day" table={{ columns: ['Date', 'Morning', 'Evening', 'Rate'], rows: a.data.daily.map((d) => [d.date, d.morning, d.evening, pct(d.completionRate)]) }}>
              <TimeColumns data={a.data.daily} keys={[{ key: 'morning', name: 'Morning' }, { key: 'evening', name: 'Evening' }]} />
            </ChartCard>
            <ChartCard title="Current streaks" table={{ columns: ['Days', 'People'], rows: a.data.streakDistribution.map((s) => [s.bucket, s.users]) }}>
              <Bars data={a.data.streakDistribution.map((s) => ({ label: s.bucket === '0' ? 'No streak' : `${s.bucket} days`, users: s.users }))} label="label" value="users" />
            </ChartCard>
          </div>
          {scope === 'all' && a.data.byRegion.length ? (
            <div className="table-wrap section">
              <table className="data">
                <thead>
                  <tr>
                    <th>Region</th>
                    <th style={{ textAlign: 'right' }}>Completed</th>
                    <th style={{ textAlign: 'right' }}>People</th>
                  </tr>
                </thead>
                <tbody>
                  {a.data.byRegion.map((r) => (
                    <tr key={r.region}>
                      <td>{r.region}</td>
                      <td className="num" style={{ textAlign: 'right' }}>
                        {number(r.completed)}
                      </td>
                      <td className="num" style={{ textAlign: 'right' }}>
                        {number(r.users)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
