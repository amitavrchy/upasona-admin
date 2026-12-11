'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Bars, ChartCard, TimeColumns, TimeLine, compact, pct, shortDate } from '@/components/charts';
import { ErrorBox, Gate, Loading, PageHeader, Stat, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { humanize, number, show } from '@/lib/format';

type Overview = {
  from: string; to: string; dau: number; wau: number; mau: number; stickiness: number;
  totals: { users: number; consented: number; disabled: number };
  series: { date: string; dau: number; newUsers: number }[];
  platforms: { platform: string; devices: number }[];
  locales: { locale: string; users: number }[];
};
type Engagement = {
  completion: Record<string, number>;
  counts: Record<string, number>;
  upasona: { daily: { date: string; morning: number; evening: number; completionRate: number }[]; totals: { completed: number; skipped: number; minutes: number; lateShare: number; autoShare: number } };
  streakDistribution: { bucket: string; users: number }[];
  dropOff: { previous: number; retained: number; dropped: number; rate: number };
};
type Funnel = { funnel: string; label: string; steps: { name: string; where?: Record<string, unknown>; actors: number; conversion: number; dropOff: number }[] };

const stepLabel = (s: Funnel['steps'][number]) => humanize(s.name) + (s.where ? ` ${Object.values(s.where).map(String).join(' ')}` : '');
type Popular = Record<'audio' | 'books' | 'plans' | 'quizzes' | 'lessons' | 'stories' | 'names', Record<string, unknown>[]>;

const PERIODS = [7, 30, 90];

export default function DashboardPage() {
  return (
    <Gate module="dashboard">
      <Dashboard />
    </Gate>
  );
}

function Dashboard() {
  const [days, setDays] = useState(30);
  const overview = useQuery({ queryKey: ['dash-overview', days], queryFn: () => api<Overview>('/admin/dashboard/overview', { query: { days } }) });
  const engagement = useQuery({ queryKey: ['dash-engagement', days], queryFn: () => api<Engagement>('/admin/dashboard/engagement', { query: { days } }) });
  const o = overview.data;
  const e = engagement.data;

  return (
    <>
      <PageHeader
        title="Dashboard"
        intro={o ? `${shortDate(o.from)} to ${shortDate(o.to)}. Active users count everyone signed in; event funnels count only people who allowed analytics.` : undefined}
        actions={
          <div className="actions" role="group" aria-label="Period">
            {PERIODS.map((p) => (
              <button key={p} type="button" className={`btn btn-sm${p === days ? ' btn-primary' : ''}`} aria-pressed={p === days} onClick={() => setDays(p)}>
                {p} days
              </button>
            ))}
          </div>
        }
      />
      <ErrorBox error={overview.error ?? engagement.error} />
      {!o || !e ? (
        <Loading />
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 20 }}>
            <Stat label="Active today" value={number(o.dau)} />
            <Stat label="Active this week" value={number(o.wau)} />
            <Stat label="Active this month" value={number(o.mau)} />
            <Stat label="Daily / monthly" value={pct(o.stickiness)} />
            <Stat label="Users" value={number(o.totals.users)} />
            <Stat label="Allow analytics" value={o.totals.users ? pct(o.totals.consented / o.totals.users) : '—'} />
          </dl>

          <div className="chart-grid">
            <ChartCard title="Daily active users" table={{ columns: ['Date', 'Active users'], rows: o.series.map((d) => [d.date, d.dau]) }}>
              <TimeLine data={o.series} dataKey="dau" name="Active users" />
            </ChartCard>
            <ChartCard title="New sign-ups" table={{ columns: ['Date', 'New users'], rows: o.series.map((d) => [d.date, d.newUsers]) }}>
              <TimeColumns data={o.series} keys={[{ key: 'newUsers', name: 'New users' }]} />
            </ChartCard>
            <ChartCard
              title="Upasona completions"
              subtitle={`${pct(e.completion.upasona ?? 0)} of scheduled sessions completed on average`}
              table={{ columns: ['Date', 'Morning', 'Evening', 'Completion'], rows: e.upasona.daily.map((d) => [d.date, d.morning, d.evening, pct(d.completionRate)]) }}
            >
              <TimeColumns data={e.upasona.daily} keys={[{ key: 'morning', name: 'Morning' }, { key: 'evening', name: 'Evening' }]} />
            </ChartCard>
            <ChartCard title="Current upasona streaks" subtitle="People by length of their current streak, in days" table={{ columns: ['Streak', 'People'], rows: e.streakDistribution.map((s) => [s.bucket, s.users]) }}>
              <Bars data={e.streakDistribution.map((s) => ({ ...s, label: s.bucket === '0' ? 'No streak' : `${s.bucket} days` }))} label="label" value="users" />
            </ChartCard>
            <ChartCard
              title="Completion rates"
              subtitle="Finished out of started, this period"
              table={{ columns: ['Practice', 'Completion'], rows: Object.entries(e.completion).map(([k, v]) => [humanize(k), pct(v)]) }}
            >
              <Bars data={Object.entries(e.completion).map(([k, v]) => ({ label: humanize(k), value: v }))} label="label" value="value" format={pct} max={1} />
            </ChartCard>
            <section className="panel panel-pad">
              <h2>Weekly drop-off</h2>
              <p className="muted small" style={{ marginBottom: 12 }}>
                People who completed upasona last week and not yet this week.
              </p>
              <dl className="stat-row">
                <Stat label="Dropped" value={pct(e.dropOff.rate)} />
                <Stat label="Last week" value={number(e.dropOff.previous)} />
                <Stat label="Still practising" value={number(e.dropOff.retained)} />
              </dl>
              <h3 style={{ margin: '18px 0 8px' }}>Practice this period</h3>
              <table className="data">
                <tbody>
                  {Object.entries(e.counts).map(([k, v]) => (
                    <tr key={k}>
                      <td>{humanize(k)}</td>
                      <td className="num" style={{ textAlign: 'right' }}>
                        {number(v)}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td>Upasona minutes</td>
                    <td className="num" style={{ textAlign: 'right' }}>
                      {number(e.upasona.totals.minutes)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>

          <div className="section" style={{ marginTop: 28 }}>
            <Funnels days={days} />
          </div>
          <div className="section">
            <PopularContent days={days} />
          </div>
          <div className="section chart-grid">
            <Breakdown title="Devices by platform" rows={o.platforms.map((p) => [humanize(p.platform), p.devices])} />
            <Breakdown title="Users by app language" rows={o.locales.map((l) => [l.locale, l.users])} />
          </div>
        </>
      )}
    </>
  );
}

function Breakdown({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <section className="panel panel-pad">
      <h2 style={{ marginBottom: 8 }}>{title}</h2>
      <table className="data">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td>{k}</td>
              <td className="num" style={{ textAlign: 'right' }}>
                {compact(v)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length ? <p className="muted small">No data yet.</p> : null}
    </section>
  );
}

function Funnels({ days }: { days: number }) {
  const list = useQuery({ queryKey: ['funnels'], queryFn: () => api<{ key: string; label: string }[]>('/admin/dashboard/funnels') });
  const [name, setName] = useState<string | null>(null);
  const current = name ?? list.data?.[0]?.key ?? null;
  const funnel = useQuery({ queryKey: ['funnel', current, days], queryFn: () => api<Funnel>(`/admin/dashboard/funnels/${current}`, { query: { days } }), enabled: !!current });
  if (!list.data?.length) return null;
  return (
    <>
      <h2 style={{ marginBottom: 10 }}>Funnels</h2>
      <Tabs value={current ?? ''} onChange={setName} tabs={list.data.map((f) => ({ value: f.key, label: f.label }))} />
      {funnel.data ? (
        <ChartCard
          title={funnel.data.label}
          subtitle="People who reached each step after the one before it"
          table={{ columns: ['Step', 'People', 'Of first step', 'Lost from previous'], rows: funnel.data.steps.map((s) => [stepLabel(s), s.actors, pct(s.conversion), pct(s.dropOff)]) }}
        >
          <Bars data={funnel.data.steps.map((s) => ({ label: stepLabel(s), actors: s.actors }))} label="label" value="actors" />
        </ChartCard>
      ) : (
        <Loading />
      )}
    </>
  );
}

const POPULAR_TABS = [
  { value: 'audio', label: 'Bhajans', cols: ['plays', 'listeners', 'minutes'] },
  { value: 'books', label: 'Books', cols: ['readers'] },
  { value: 'plans', label: 'Reading plans', cols: ['enrollments', 'completed'] },
  { value: 'quizzes', label: 'Quizzes', cols: ['attempts', 'completed'] },
  { value: 'lessons', label: 'Sanskrit lessons', cols: ['completions'] },
  { value: 'stories', label: 'Kids stories', cols: ['readers', 'completed'] },
  { value: 'names', label: 'Names', cols: ['favorites'] },
] as const;

function PopularContent({ days }: { days: number }) {
  const [tab, setTab] = useState<(typeof POPULAR_TABS)[number]['value']>('audio');
  const data = useQuery({ queryKey: ['popular', days], queryFn: () => api<Popular>('/admin/dashboard/popular', { query: { days, limit: 10 } }) });
  const def = POPULAR_TABS.find((t) => t.value === tab)!;
  const rows = data.data?.[tab] ?? [];
  return (
    <>
      <h2 style={{ marginBottom: 10 }}>Most used content</h2>
      <Tabs value={tab} onChange={setTab} tabs={POPULAR_TABS.map((t) => ({ value: t.value, label: t.label }))} />
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Title</th>
              {def.cols.map((c) => (
                <th key={c} style={{ textAlign: 'right' }}>
                  {humanize(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td>{show(r.title)}</td>
                {def.cols.map((c) => (
                  <td key={c} className="num" style={{ textAlign: 'right' }}>
                    {number(r[c] as number)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? <div className="empty">{data.isLoading ? 'Loading…' : 'Nothing used in this period yet.'}</div> : null}
      </div>
    </>
  );
}
