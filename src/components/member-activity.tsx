'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { shortMonth } from '@/lib/dates';
import { date, dateTime, humanize, money, number } from '@/lib/format';
import { METHOD_NAMES, nameOf, type MemberDetail, type PaymentMethod } from '@/lib/membership';
import { KIND_LABEL, WEEKDAYS, type Activity } from '@/lib/songothon';
import { ChartCard, TimeColumns } from './charts';
import { useT } from './locale';
import { errorText, useSession, useToast } from './providers';
import { PurohitDialog } from './purohit';
import { Badge, ConfirmButton, ErrorBox, Loading, Stat } from './ui';

export function useActivity(id: string) {
  return useQuery({ queryKey: ['member-activity', id], queryFn: () => api<Activity>(`/admin/songothon/members/${id}/activity`) });
}

/** Upasona and lifestyle history, from what the member records in the app. */
export function PracticeTab({ id }: { id: string }) {
  const t = useT();
  const q = useActivity(id);
  const a = q.data;
  if (!a) return q.error ? <ErrorBox error={q.error} /> : <Loading />;
  const { upasona: u, lifestyle: l } = a;
  const month = u.months[u.months.length - 1];
  const life = l.months[l.months.length - 1];
  return (
    <>
      <section className="section">
        <h2>{t('Upasona')}</h2>
        <dl className="stat-row" style={{ marginBottom: 16 }}>
          <Stat label={t('Days this month')} value={number(month.activeDays)} />
          <Stat label={t('Current streak')} value={t('{n} days', { n: u.streak.current })} />
          <Stat label={t('Longest streak this year')} value={t('{n} days', { n: u.streak.longest })} />
          <Stat label={t('Last upasona')} value={u.lastOn ? date(u.lastOn) : t('Never')} />
        </dl>
        <div className="chart-grid">
          <ChartCard
            title={t('Upasona by month')}
            table={{ columns: [t('Month'), t('Completed'), t('Skipped'), t('Late'), t('Days'), t('Minutes')], rows: u.months.map((m) => [shortMonth(m.month), m.completed, m.skipped, m.late, m.activeDays, m.minutes]) }}
          >
            <TimeColumns
              data={u.months.map((m) => ({ date: `${m.month}-01`, completed: m.completed, skipped: m.skipped }))}
              keys={[
                { key: 'completed', name: t('Completed') },
                { key: 'skipped', name: t('Skipped') },
              ]}
              tick={shortMonth}
            />
          </ChartCard>
          <ChartCard title={t('Lifestyle list completed, by month')} table={{ columns: [t('Month'), '%', t('Days filled in'), t('Full days')], rows: l.months.map((m) => [shortMonth(m.month), `${m.percent}%`, m.activeDays, m.fullDays]) }}>
            <TimeColumns data={l.months.map((m) => ({ date: `${m.month}-01`, percent: m.percent }))} keys={[{ key: 'percent', name: t('Completed') }]} tick={shortMonth} format={(n) => `${n}%`} />
          </ChartCard>
        </div>
      </section>
      <section className="section" style={{ marginTop: 28 }}>
        <h2>{t('Lifestyle this month')}</h2>
        {l.items.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{t('Practice')}</th>
                  <th>{t('Days')}</th>
                  <th style={{ width: '40%' }} />
                </tr>
              </thead>
              <tbody>
                {l.items.map((i) => {
                  const n = l.thisMonth[i.key] ?? 0;
                  return (
                    <tr key={i.key}>
                      <td>{nameOf(i.name)}</td>
                      <td className="num">{t('{i} of {n}', { i: n, n: life.days })}</td>
                      <td style={{ verticalAlign: 'middle' }}>
                        <div className="meter" aria-hidden>
                          <span style={{ width: `${life.days ? (n / life.days) * 100 : 0}%` }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
      <section className="section">
        <h2>{t('Latest upasona')}</h2>
        <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
          <table className="data">
            <thead>
              <tr>
                <th>{t('Date')}</th>
                <th>{t('Time of day')}</th>
                <th>{t('Status')}</th>
                <th className="right">{t('Minutes')}</th>
              </tr>
            </thead>
            <tbody>
              {u.recent.map((r) => (
                <tr key={`${r.date}:${r.slot}`}>
                  <td className="num">{date(r.date)}</td>
                  <td>{t(humanize(r.slot))}</td>
                  <td>
                    <Badge value={r.status} /> {r.late ? <span className="muted small">{t('Late')}</span> : null}
                  </td>
                  <td className="num right">{r.status === 'completed' ? Math.round(r.durationSeconds / 60) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!u.recent.length ? <div className="empty">{t('Nothing recorded in the app in the last 12 months.')}</div> : null}
        </div>
      </section>
    </>
  );
}

/** Meetings attended, gifts, programme contributions and committee positions. */
export function ParticipationTab({ id }: { id: string }) {
  const t = useT();
  const q = useActivity(id);
  const a = q.data;
  if (!a) return q.error ? <ErrorBox error={q.error} /> : <Loading />;
  const p = a.participation;
  return (
    <>
      <section className="section">
        <h2>{t('Participation, last 12 months')}</h2>
        <dl className="stat-row" style={{ marginBottom: 16 }}>
          <Stat label={t('Meetings attended')} value={t('{i} of {n}', { i: p.attended, n: p.held })} />
          <Stat label={t('Attendance')} value={p.rate === null ? '—' : `${p.rate}%`} />
          <Stat label={t('Last came')} value={p.recent[0] ? date(p.recent[0].date) : t('Never')} />
        </dl>
        <Table
          columns={[t('Date'), t('Programme'), t('Kind')]}
          rows={p.recent.map((r) => [
            date(r.date),
            <Link key="l" href={`/songothon/attendance/${r.eventId}?date=${r.date}`}>
              {nameOf(r.title)}
            </Link>,
            t(KIND_LABEL[r.kind] ?? r.kind),
          ])}
          empty={t('No attendance recorded.')}
        />
      </section>
      <section className="section">
        <h2>{t('Donations')}</h2>
        <Table
          columns={[t('Date'), t('Campaign'), t('Amount'), t('Method'), t('Status')]}
          rows={a.donations.map((d) => [date(d.paidOn ?? d.createdAt), nameOf(d.campaignTitle), money(d.amount, d.currency), d.method ? (METHOD_NAMES[d.method as PaymentMethod] ?? d.method) : '—', <Badge key="s" value={d.status === 'succeeded' ? 'paid' : d.status} label={d.status === 'succeeded' ? t('Received') : undefined} />])}
          empty={t('No donations yet.')}
        />
      </section>
      <section className="section">
        <h2>{t('Programme contributions')}</h2>
        <Table
          columns={[t('Programme'), t('Asked'), t('Paid'), t('Paid on'), t('Status')]}
          rows={a.contributions.map((c) => [nameOf(c.title), c.asked ? money(c.asked, c.currency) : '—', c.paid ? money(c.paid, c.currency) : '—', c.paidOn ? date(c.paidOn) : '—', <Badge key="s" value={c.status === 'confirmed' ? 'paid' : c.status} label={t(humanize(c.status))} />])}
          empty={t('Not invited to a programme with a contribution.')}
        />
      </section>
      <section className="section">
        <h2>{t('Committee positions')}</h2>
        <Table
          columns={[t('Position'), t('Committee'), t('Division'), t('Term')]}
          rows={a.positions.map((x) => [
            nameOf(x.role),
            <Link key="l" href={`/songothon/committees/${x.committeeId}`}>
              {nameOf(x.committee)}
            </Link>,
            nameOf(x.regionName) || t('Central'),
            `${date(x.startsOn)} – ${date(x.endsOn)}`,
          ])}
          empty={t('Has not served on a committee.')}
        />
      </section>
    </>
  );
}

function Table({ columns, rows, empty }: { columns: string[]; rows: ReactNode[][]; empty: string }) {
  return (
    <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
      <table className="data">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j} className="num">
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length ? <div className="empty">{empty}</div> : null}
    </div>
  );
}

export function PurohitTab({ m }: { m: MemberDetail }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [editing, setEditing] = useState(false);
  const q = useActivity(m.id);
  if (!q.data) return q.error ? <ErrorBox error={q.error} /> : <Loading />;
  const p = q.data.purohit;
  const write = can('membership', 'write');
  const count = (s: string) => number(p?.bookings[s] ?? 0);
  return (
    <section className="section">
      {p?.active ? (
        <>
          <dl className="stat-row" style={{ marginBottom: 16 }}>
            <Stat label={t('Waiting for an answer')} value={count('requested')} />
            <Stat label={t('Accepted')} value={count('accepted')} />
            <Stat label={t('Completed')} value={count('completed')} />
            <Stat label={t('Rating')} value={p.ratingCount ? `${Number(p.ratingAvg).toFixed(1)} (${p.ratingCount})` : '—'} />
          </dl>
          <div className="panel panel-pad small" style={{ display: 'grid', gap: 8 }}>
            <p>{p.acceptingBookings ? <Badge value="active" label={t('Taking bookings')} /> : <Badge value="none" label={t('Not taking bookings')} />}</p>
            <p>
              <strong>{t('Rites')}:</strong> {p.services.map((s) => `${nameOf(s.name)} (${t('{n} min', { n: s.durationMinutes })}${s.fee ? `, ${s.currency ?? 'BDT'} ${s.fee}` : ''})`).join(', ')}
            </p>
            <p>
              <strong>{t('Areas')}:</strong> {[p.city, p.serviceArea].filter(Boolean).join(' · ') || '—'}
            </p>
            <p>
              <strong>{t('Phone')}:</strong> {p.phone ?? '—'}
            </p>
            <p>
              <strong>{t('Free hours each week')}:</strong> {p.weeklyHours.map((h) => `${t(WEEKDAYS[h.day])} ${h.start}–${h.end}`).join(', ') || '—'}
            </p>
          </div>
        </>
      ) : (
        <div className="empty panel">{p ? t('This member was a purohit before. Assigning them again brings the profile back.') : t('This member is not a purohit.')}</div>
      )}
      {write ? (
        <div className="actions" style={{ marginTop: 14 }}>
          <button type="button" className="btn btn-primary" disabled={m.status !== 'active'} onClick={() => setEditing(true)}>
            {p?.active ? t('Edit profile') : t('Make purohit')}
          </button>
          {p?.active ? (
            <ConfirmButton
              danger
              label={t('Remove as purohit')}
              confirm={t('They can no longer be booked in the app. Bookings already accepted and reviews stay.')}
              onConfirm={async () => {
                try {
                  await api(`/admin/songothon/members/${m.id}/purohit`, { method: 'DELETE' });
                  toast(t('Removed as purohit'));
                  for (const key of ['purohits', 'member-activity']) void qc.invalidateQueries({ queryKey: [key] });
                } catch (e) {
                  toast(errorText(e), 'error');
                }
              }}
            />
          ) : null}
        </div>
      ) : null}
      {editing ? <PurohitDialog membershipId={m.id} fullName={m.fullName} phone={m.phone ?? m.user?.phone ?? null} current={p} onClose={() => setEditing(false)} /> : null}
    </section>
  );
}

type Remark = { id: string; body: string; createdBy: string | null; authorName: string | null; createdAt: string };

/** Staff remarks: dated, signed, never shown to the member. */
export function RemarksTab({ id }: { id: string }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ['member-remarks', id], queryFn: () => api<Remark[]>(`/admin/membership/members/${id}/remarks`) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['member-remarks', id] });
  const write = can('membership', 'write');
  return (
    <section className="section">
      <p className="muted small" style={{ marginBottom: 12 }}>
        {t('Only staff see remarks. Each one keeps its date and who wrote it.')}
      </p>
      {write ? (
        <form
          className="panel panel-pad"
          style={{ display: 'grid', gap: 10, marginBottom: 16 }}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await api(`/admin/membership/members/${id}/remarks`, { body: { body: body.trim() } });
              setBody('');
              await refresh();
            } catch (err) {
              toast(errorText(err), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="field">
            <label htmlFor="remark">{t('New remark')}</label>
            <textarea id="remark" className="textarea" maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={busy || body.trim().length < 2}>
              {t('Add remark')}
            </button>
          </div>
        </form>
      ) : null}
      <ErrorBox error={q.error} />
      <div style={{ display: 'grid', gap: 10 }}>
        {(q.data ?? []).map((r) => (
          <article key={r.id} className="panel panel-pad">
            <p style={{ whiteSpace: 'pre-line' }}>{r.body}</p>
            <div className="actions muted small" style={{ marginTop: 6 }}>
              {r.authorName ?? t('Staff')} · {dateTime(r.createdAt)}
              {write ? (
                <ConfirmButton
                  small
                  danger
                  label={t('Delete')}
                  confirm={t('You can delete remarks you wrote; a super admin can delete any.')}
                  onConfirm={async () => {
                    try {
                      await api(`/admin/membership/members/${id}/remarks/${r.id}`, { method: 'DELETE' });
                      await refresh();
                    } catch (e) {
                      toast(errorText(e), 'error');
                    }
                  }}
                />
              ) : null}
            </div>
          </article>
        ))}
        {q.data && !q.data.length ? <div className="empty panel">{t('No remarks yet.')}</div> : null}
      </div>
    </section>
  );
}
