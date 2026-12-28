'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Bars, ChartCard, TimeColumns, TimeLine, compact, pct, shortDate } from '@/components/charts';
import { useSession } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader, Stat, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { contentByModule, contentTotals, donationTotals, type ContentCount, type DonationRow } from '@/lib/dashboard';
import { humanize, money, number, show } from '@/lib/format';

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
  const router = useRouter();
  const { ready, can } = useSession();
  // Staff without the app-wide dashboard (such as a division's own) start from their members instead.
  const away = ready && !can('dashboard') && can('membership');
  useEffect(() => {
    if (away) router.replace('/songothon');
  }, [away, router]);
  if (away) return <Loading />;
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
      {overview.isError || engagement.isError ? (
        <div className="panel panel-pad">
          <p className="muted">The dashboard could not load. Check that the API is running, then try again.</p>
          <button type="button" className="btn btn-sm" style={{ marginTop: 10 }} onClick={() => void Promise.all([overview.refetch(), engagement.refetch()])}>
            Try again
          </button>
        </div>
      ) : !o || !e ? (
        <Loading />
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 20 }}>
            <Stat label="Active today" value={number(o.dau)} />
            <Stat label="Active this week" value={number(o.wau)} />
            <Stat label="Active this month" value={number(o.mau)} />
            <Stat label="Daily / monthly" value={pct(o.stickiness)} />
            <Stat label="App users" value={number(o.totals.users)} />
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

          <div className="section chart-grid" style={{ marginTop: 28 }}>
            <ContentInventory />
            <DonationSummary days={days} />
          </div>
          <div className="section">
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

function ContentInventory() {
  const [all, setAll] = useState(false);
  const q = useQuery({ queryKey: ['dash-content'], queryFn: () => api<ContentCount[]>('/admin/dashboard/content') });
  const t = q.data ? contentTotals(q.data) : null;
  return (
    <section className="panel panel-pad" aria-label="Content">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <h2>Content</h2>
        <button type="button" className="btn btn-sm btn-ghost" aria-pressed={all} onClick={() => setAll((v) => !v)}>
          {all ? 'Hide empty types' : 'Show empty types'}
        </button>
      </div>
      <ErrorBox error={q.error} />
      {q.isLoading ? <Loading /> : null}
      {t && q.data ? (
        <>
          <dl className="stat-row" style={{ margin: '10px 0 14px' }}>
            <Stat label="Items" value={number(t.total)} />
            <Stat label="Live" value={number(t.published)} />
            <Stat label="Waiting for review" value={t.inReview ? <Link href="/review">{number(t.inReview)}</Link> : '0'} />
            <Stat label="Drafts" value={number(t.drafts)} />
          </dl>
          <div style={{ maxHeight: 360, overflowY: 'auto' }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Type</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                  <th style={{ textAlign: 'right' }}>Live</th>
                  <th style={{ textAlign: 'right' }}>In review</th>
                  <th style={{ textAlign: 'right' }}>Draft</th>
                </tr>
              </thead>
              <tbody>
                {contentByModule(q.data, all).flatMap(([module, types]) =>
                  types.map((c, i) => (
                    <tr key={c.entityType}>
                      <td>
                        {i === 0 ? <div className="muted small">{humanize(module)}</div> : null}
                        {c.path ? <Link className="row-link" href={`/c/${c.path}`}>{humanize(c.entityType)}</Link> : humanize(c.entityType)}
                      </td>
                      <td className="num" style={{ textAlign: 'right' }}>{number(c.total)}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{number(c.workflow ? (c.byStatus.published ?? 0) : c.total)}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{c.workflow ? number(c.byStatus.review ?? 0) : '—'}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{c.workflow ? number(c.byStatus.draft ?? 0) : '—'}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
            {!contentByModule(q.data, all).length ? <p className="muted small">No content yet. Run the seed or add items from the sidebar.</p> : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

function DonationSummary({ days }: { days: number }) {
  const { can } = useSession();
  const allowed = can('donations');
  // Whole UTC days: from the start of the first day to the end of today.
  const to = new Date();
  to.setUTCHours(24, 0, 0, 0);
  const from = new Date(to.getTime() - days * 86_400_000);
  const q = useQuery({
    queryKey: ['dash-donations', days, to.toISOString()],
    queryFn: () => api<{ rows: DonationRow[] }>('/admin/donations/report', { query: { from: from.toISOString(), to: to.toISOString(), groupBy: 'currency' } }),
    enabled: allowed,
  });
  if (!allowed) return null;
  const rows = q.data ? donationTotals(q.data.rows) : [];
  return (
    <section className="panel panel-pad" aria-label="Donations">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <h2>Donations</h2>
        <Link className="btn btn-sm btn-ghost" href="/donations">
          All donations
        </Link>
      </div>
      <p className="muted small" style={{ marginBottom: 10 }}>
        Confirmed payments in the last {days} days, by currency. Refunds are shown separately.
      </p>
      <ErrorBox error={q.error} />
      {q.isLoading ? (
        <Loading />
      ) : rows.length ? (
        <table className="data">
          <thead>
            <tr>
              <th>Currency</th>
              <th style={{ textAlign: 'right' }}>Donations</th>
              <th style={{ textAlign: 'right' }}>Amount</th>
              <th style={{ textAlign: 'right' }}>Refunded</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.currency}>
                <td>{r.currency}</td>
                <td className="num" style={{ textAlign: 'right' }}>{number(r.count)}</td>
                <td className="num" style={{ textAlign: 'right' }}>{money(r.amount, r.currency)}</td>
                <td className="num" style={{ textAlign: 'right' }}>{r.refundedCount ? `${money(r.refundedAmount, r.currency)} (${r.refundedCount})` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : q.isSuccess ? (
        <p className="empty">No donations in this period.</p>
      ) : null}
    </section>
  );
}

function Funnels({ days }: { days: number }) {
  const list = useQuery({ queryKey: ['funnels'], queryFn: () => api<{ key: string; label: string }[]>('/admin/dashboard/funnels') });
  const [name, setName] = useState<string | null>(null);
  const current = name ?? list.data?.[0]?.key ?? null;
  const funnel = useQuery({ queryKey: ['funnel', current, days], queryFn: () => api<Funnel>(`/admin/dashboard/funnels/${current}`, { query: { days } }), enabled: !!current });
  if (list.error) return <ErrorBox error={list.error} />;
  if (!list.data?.length) return null;
  return (
    <>
      <h2 style={{ marginBottom: 10 }}>Funnels</h2>
      <Tabs value={current ?? ''} onChange={setName} tabs={list.data.map((f) => ({ value: f.key, label: f.label }))} />
      <ErrorBox error={funnel.error} />
      {funnel.data ? (
        <ChartCard
          title={funnel.data.label}
          subtitle="People who reached each step after the one before it"
          table={{ columns: ['Step', 'People', 'Of first step', 'Lost from previous'], rows: funnel.data.steps.map((s) => [stepLabel(s), s.actors, pct(s.conversion), pct(s.dropOff)]) }}
        >
          <Bars data={funnel.data.steps.map((s) => ({ label: stepLabel(s), actors: s.actors }))} label="label" value="actors" />
        </ChartCard>
      ) : funnel.isLoading ? (
        <Loading />
      ) : null}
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
      <ErrorBox error={data.error} />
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
        {!rows.length ? <div className="empty">{data.isLoading ? 'Loading…' : data.isError ? 'Could not load this list.' : 'Nothing used in this period yet.'}</div> : null}
      </div>
    </>
  );
}
