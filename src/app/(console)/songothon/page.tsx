'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Bars, ChartCard, TimeColumns, shortDate } from '@/components/charts';
import { useT } from '@/components/locale';
import { DivisionSelect } from '@/components/songothon';
import { ErrorBox, Gate, Loading, PageHeader, Stat } from '@/components/ui';
import { api } from '@/lib/api';
import { shortMonth } from '@/lib/dates';
import { date, number, type Localized } from '@/lib/format';
import { nameOf, type TagColor } from '@/lib/membership';

type Dashboard = {
  today: string;
  members: Record<string, number>;
  app: { total: number; last7: number; last30: number };
  joins: { month: string; joined: number }[];
  byDivision: { regionId: string | null; name: Localized | null; active: number; last30: number; owing: number }[];
  byTag: { id: string; name: string; color: TagColor; n: number }[];
  practice: { date: string; upasona: number; lifestyle: number }[];
  quiet: { count: number; members: { membershipId: string; fullName: string; memberNo: string | null; phone: string | null; regionName: Localized | null; lastActiveAt: string | null }[] };
};

export default function ActivityPage() {
  return (
    <Gate module="membership">
      <Activity />
    </Gate>
  );
}

function Activity() {
  const t = useT();
  const [regionId, setRegionId] = useState('');
  const q = useQuery({ queryKey: ['songothon-dashboard', regionId], queryFn: () => api<Dashboard>('/admin/songothon/dashboard', { query: { regionId } }) });
  const d = q.data;
  const share = (n: number) => (d?.app.total ? `${number(n)} (${Math.round((n / d.app.total) * 100)}%)` : number(n));
  return (
    <>
      <PageHeader title={t('Member activity')} intro={t('Who joins, who uses the app, who practises, and who has gone quiet.')} />
      <div className="filters">
        <DivisionSelect value={regionId} onChange={setRegionId} />
      </div>
      <ErrorBox error={q.error} />
      {!d ? (
        q.error ? null : <Loading />
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 20 }}>
            <Stat label={t('Active members')} value={<Link href="/membership">{number(d.members.active ?? 0)}</Link>} />
            <Stat label={t('Used the app, last 7 days')} value={share(d.app.last7)} />
            <Stat label={t('Used the app, last 30 days')} value={share(d.app.last30)} />
            <Stat label={t('Applications to review')} value={number(d.members.pending ?? 0)} />
            <Stat label={t('Gone quiet')} value={number(d.quiet.count)} />
          </dl>
          <div className="chart-grid">
            <ChartCard title={t('Members practising each day')} subtitle={t('Members who completed an upasona or ticked their lifestyle list, last 30 days')} table={{ columns: [t('Date'), t('Upasona'), t('Lifestyle')], rows: d.practice.map((p) => [shortDate(p.date), p.upasona, p.lifestyle]) }}>
              <TimeColumns
                grouped
                data={d.practice}
                keys={[
                  { key: 'upasona', name: t('Upasona') },
                  { key: 'lifestyle', name: t('Lifestyle') },
                ]}
              />
            </ChartCard>
            <ChartCard title={t('New members by month')} table={{ columns: [t('Month'), t('Joined')], rows: d.joins.map((j) => [shortMonth(j.month), j.joined]) }}>
              <TimeColumns data={d.joins.map((j) => ({ date: `${j.month}-01`, joined: j.joined }))} keys={[{ key: 'joined', name: t('Joined') }]} tick={shortMonth} />
            </ChartCard>
            {d.byDivision.length > 1 ? (
              <ChartCard title={t('Active members by division')} table={{ columns: [t('Division'), t('Active members'), t('Used the app, last 30 days'), t('Owes dues')], rows: d.byDivision.map((r) => [nameOf(r.name) || t('No division'), r.active, r.last30, r.owing]) }}>
                <Bars data={d.byDivision.slice(0, 10).map((r) => ({ label: nameOf(r.name) || t('No division'), n: r.active }))} label="label" value="n" />
              </ChartCard>
            ) : null}
            {d.byTag.length ? (
              <ChartCard title={t('Active members by tag')} table={{ columns: [t('Tag'), t('Members')], rows: d.byTag.map((r) => [r.name, r.n]) }}>
                <Bars data={d.byTag.slice(0, 10).map((r) => ({ label: r.name, n: r.n }))} label="label" value="n" />
              </ChartCard>
            ) : null}
          </div>
          <section className="section" style={{ marginTop: 28 }}>
            <h2>{t('Gone quiet')}</h2>
            <p className="muted small" style={{ marginBottom: 10 }}>
              {t('Active members who have not opened the app for 30 days or come to a meeting for 90. The longest away come first.')}
            </p>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t('Name')}</th>
                    <th>{t('Phone')}</th>
                    <th>{t('Division')}</th>
                    <th>{t('Last active')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.quiet.members.map((m) => (
                    <tr key={m.membershipId}>
                      <td>
                        <Link className="row-link" href={`/membership/${m.membershipId}`}>
                          {m.fullName}
                        </Link>
                        <div className="muted small">{m.memberNo ?? '—'}</div>
                      </td>
                      <td className="num">{m.phone ?? '—'}</td>
                      <td>{nameOf(m.regionName) || '—'}</td>
                      <td className="num">{m.lastActiveAt ? date(m.lastActiveAt) : t('Never')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!d.quiet.members.length ? <div className="empty">{t('Everyone has been active lately.')}</div> : null}
            </div>
            {d.quiet.count > d.quiet.members.length ? <p className="muted small">{t('Showing {shown} of {total}.', { shown: d.quiet.members.length, total: d.quiet.count })}</p> : null}
          </section>
        </>
      )}
    </>
  );
}
