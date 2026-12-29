'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Bars, ChartCard, TimeColumns } from '@/components/charts';
import { useT } from '@/components/locale';
import { DivisionSelect } from '@/components/songothon';
import { ErrorBox, Gate, Loading, PageHeader, Stat, Tabs } from '@/components/ui';
import { api, type Page } from '@/lib/api';
import { addDaysIso, shortMonth, todayIso } from '@/lib/dates';
import { date, number, type Localized } from '@/lib/format';
import { nameOf } from '@/lib/membership';
import { EVENT_KINDS, KIND_LABEL, type AttendanceReport } from '@/lib/songothon';

export default function AttendancePage() {
  return (
    <Gate module="events">
      <Attendance />
    </Gate>
  );
}

function Attendance() {
  const t = useT();
  const [tab, setTab] = useState<'take' | 'report'>('take');
  return (
    <>
      <PageHeader title={t('Attendance')} intro={t('Mark who came to each weekly or monthly sadhay and every other programme, and see how participation is going.')} />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'take', label: t('Take attendance') },
          { value: 'report', label: t('Report') },
        ]}
      />
      {tab === 'take' ? <PickEvent /> : <Report />}
    </>
  );
}

type EventRow = { id: string; title: Localized; kind: string; startsAt: string; recurrence: 'none' | 'weekly' | 'monthly'; cancelledAt: string | null };
const REPEATS = { none: 'Once', weekly: 'Every week', monthly: 'Every month' };
const repeats = (e: EventRow) => e.recurrence !== 'none';

function PickEvent() {
  const t = useT();
  const [q, setQ] = useState('');
  const list = useQuery({ queryKey: ['attendance-events', q], queryFn: () => api<Page<EventRow>>('/admin/events', { query: { q, limit: 100 } }) });
  const today = todayIso();
  // Regular meetings first, then the newest one-off programmes that have already begun.
  const rows = (list.data?.items ?? []).filter((e) => !e.cancelledAt && (repeats(e) || e.startsAt.slice(0, 10) <= addDaysIso(today, 1))).sort((a, b) => Number(repeats(b)) - Number(repeats(a)) || b.startsAt.localeCompare(a.startsAt));
  return (
    <section className="section">
      <div className="filters">
        <input className="input" type="search" placeholder={t('Programme name')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Search')} />
        <Link className="btn" href="/c/events/new">
          {t('New programme')}
        </Link>
      </div>
      <ErrorBox error={list.error} />
      {!list.data ? (
        list.error ? null : <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('Programme')}</th>
                <th>{t('Kind')}</th>
                <th>{t('When')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td>
                    <Link className="row-link" href={`/songothon/attendance/${e.id}`}>
                      {nameOf(e.title)}
                    </Link>
                  </td>
                  <td>{t(KIND_LABEL[e.kind] ?? e.kind)}</td>
                  <td>{repeats(e) ? t(REPEATS[e.recurrence]) : date(e.startsAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length ? <div className="empty">{t('No programmes yet. Add the weekly sadhay as a repeating event first.')}</div> : null}
        </div>
      )}
    </section>
  );
}

function Report() {
  const t = useT();
  const [f, setF] = useState({ from: addDaysIso(todayIso(), -180), to: todayIso(), kind: '', regionId: '' });
  const q = useQuery({ queryKey: ['attendance-report', f], queryFn: () => api<AttendanceReport>('/admin/songothon/attendance', { query: f }), enabled: !!f.from && !!f.to });
  const r = q.data;
  return (
    <section className="section">
      <div className="filters">
        <label className="check">
          {t('From')} <input type="date" className="input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        </label>
        <label className="check">
          {t('To')} <input type="date" className="input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        </label>
        <select className="select" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} aria-label={t('Kind')}>
          <option value="">{t('Any kind')}</option>
          {EVENT_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(KIND_LABEL[k])}
            </option>
          ))}
        </select>
        <DivisionSelect value={f.regionId} onChange={(regionId) => setF({ ...f, regionId })} />
      </div>
      <ErrorBox error={q.error} />
      {!r ? (
        q.error ? null : <Loading />
      ) : !r.sessions.length ? (
        <div className="empty">{t('No attendance was taken in this period.')}</div>
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 20 }}>
            <Stat label={t('Meetings')} value={number(r.totals.meetings)} />
            <Stat label={t('Members per meeting')} value={number(Math.round((r.totals.present / r.totals.meetings) * 10) / 10)} />
            <Stat label={t('Share of members who came')} value={`${r.totals.rate}%`} />
            <Stat label={t('Guests')} value={number(r.totals.guests)} />
          </dl>
          <div className="chart-grid" style={{ marginBottom: 28 }}>
            <ChartCard
              title={t('Attendance by month')}
              table={{ columns: [t('Month'), t('Meetings'), t('Members'), t('Guests'), '%'], rows: r.byMonth.map((m) => [shortMonth(m.month), m.meetings, m.present, m.guests, `${m.rate}%`]) }}
            >
              <TimeColumns
                data={r.byMonth.map((m) => ({ date: `${m.month}-01`, present: m.present, guests: m.guests }))}
                keys={[
                  { key: 'present', name: t('Members') },
                  { key: 'guests', name: t('Guests') },
                ]}
                tick={shortMonth}
              />
            </ChartCard>
            {r.byDivision.length > 1 ? (
              <ChartCard title={t('Share of members who came, by division')} table={{ columns: [t('Division'), t('Meetings'), t('Members'), '%'], rows: r.byDivision.map((d) => [nameOf(d.name) || t('Central'), d.meetings, d.present, `${d.rate}%`]) }}>
                <Bars data={r.byDivision.slice(0, 10).map((d) => ({ label: nameOf(d.name) || t('Central'), rate: d.rate }))} label="label" value="rate" max={100} format={(n) => `${n}%`} />
              </ChartCard>
            ) : null}
            {r.top.length ? (
              <ChartCard title={t('Came most often')} table={{ columns: [t('Name'), t('Member no.'), t('Division'), t('Meetings')], rows: r.top.map((m) => [m.fullName, m.memberNo ?? '—', nameOf(m.regionName) || '—', m.attended]) }}>
                <Bars data={r.top.slice(0, 8).map((m) => ({ label: m.fullName, n: m.attended }))} label="label" value="n" />
              </ChartCard>
            ) : null}
          </div>
          <section className="section">
            <h2>{t('Meetings')}</h2>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t('Date')}</th>
                    <th>{t('Programme')}</th>
                    <th>{t('Division')}</th>
                    <th className="right">{t('Members')}</th>
                    <th className="right">{t('Guests')}</th>
                  </tr>
                </thead>
                <tbody>
                  {r.sessions.slice(0, 200).map((s) => (
                    <tr key={`${s.eventId}:${s.date}`}>
                      <td className="num">{date(s.date)}</td>
                      <td>
                        <Link className="row-link" href={`/songothon/attendance/${s.eventId}?date=${s.date}`}>
                          {nameOf(s.title)}
                        </Link>
                        <div className="muted small">{t(KIND_LABEL[s.kind] ?? s.kind)}</div>
                      </td>
                      <td>{s.regionId ? nameOf(s.regionName) : t('Central')}</td>
                      <td className="num right">{t('{i} of {n}', { i: s.present, n: s.expected })}</td>
                      <td className="num right">{s.guests || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {r.sessions.length > 200 ? <p className="muted small">{t('Showing {shown} of {total}.', { shown: 200, total: r.sessions.length })}</p> : null}
          </section>
        </>
      )}
    </section>
  );
}
