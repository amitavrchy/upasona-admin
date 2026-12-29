'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ChartCard, TimeColumns, shortDate } from '@/components/charts';
import { useT } from '@/components/locale';
import { errorText, useSession, useToast } from '@/components/providers';
import { Badge, ConfirmButton, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date, type Localized } from '@/lib/format';
import { nameOf } from '@/lib/membership';
import { KIND_LABEL } from '@/lib/songothon';

type Sessions = { event: { id: string; title: Localized; kind: string; regionId: string | null }; expected: number; sessions: { date: string; taken: boolean; present: number; guests: number; note: string | null }[] };
type Roll = { event: { id: string; regionId: string | null }; date: string; taken: boolean; guests: number; note: string | null; members: { userId: string; fullName: string; memberNo: string | null; phone: string | null; regionName: Localized | null; rsvp: string | null; present: boolean }[] };

export default function EventAttendancePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Gate module="events">
      <EventAttendance id={id} />
    </Gate>
  );
}

function EventAttendance({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const asked = useSearchParams().get('date');
  const q = useQuery({ queryKey: ['event-sessions', id], queryFn: () => api<Sessions>(`/admin/songothon/events/${id}/sessions`) });
  const d = q.data;
  if (!d) return q.error ? <ErrorBox error={q.error} /> : <Loading />;
  const day = asked ?? d.sessions[0]?.date ?? '';
  // A report link can name a meeting from before this list starts.
  const days = !day || d.sessions.some((s) => s.date === day) ? d.sessions : [{ date: day, taken: false, present: 0, guests: 0, note: null }, ...d.sessions];
  const taken = d.sessions.filter((s) => s.taken).reverse();
  return (
    <>
      <PageHeader
        title={nameOf(d.event.title)}
        crumbs={[
          { label: t('Attendance'), href: '/songothon/attendance' },
          { label: t(KIND_LABEL[d.event.kind] ?? d.event.kind), href: `/events/${id}` },
        ]}
        intro={t('{n} members are expected at each meeting.', { n: d.expected })}
      />
      {!day ? (
        <div className="empty panel">{t('This programme has not met yet. Attendance opens on the day.')}</div>
      ) : (
        <>
          <div className="filters">
            <label className="check">
              {t('Meeting on')}
              <select className="select" value={day} onChange={(e) => router.replace(`/songothon/attendance/${id}?date=${e.target.value}`, { scroll: false })}>
                {days.map((s) => (
                  <option key={s.date} value={s.date}>
                    {date(s.date)}
                    {s.taken ? ` · ${t('{n} came', { n: s.present })}` : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <RollCall key={day} eventId={id} day={day} />
          {taken.length > 1 ? (
            <div style={{ marginTop: 28 }}>
              <ChartCard title={t('Attendance at each meeting')} table={{ columns: [t('Date'), t('Members'), t('Guests')], rows: taken.map((s) => [shortDate(s.date), s.present, s.guests]) }}>
                <TimeColumns
                  data={taken.map((s) => ({ date: s.date, present: s.present, guests: s.guests }))}
                  keys={[
                    { key: 'present', name: t('Members') },
                    { key: 'guests', name: t('Guests') },
                  ]}
                />
              </ChartCard>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}

function RollCall({ eventId, day }: { eventId: string; day: string }) {
  const q = useQuery({ queryKey: ['event-roll', eventId, day], queryFn: () => api<Roll>(`/admin/songothon/events/${eventId}/sessions/${day}`) });
  if (!q.data) return q.error ? <ErrorBox error={q.error} /> : <Loading />;
  return <RollForm key={q.dataUpdatedAt} eventId={eventId} roll={q.data} />;
}

function RollForm({ eventId, roll }: { eventId: string; roll: Roll }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can, division } = useSession();
  const [present, setPresent] = useState(() => new Set(roll.members.filter((m) => m.present).map((m) => m.userId)));
  const [guests, setGuests] = useState(roll.guests ? String(roll.guests) : '');
  const [note, setNote] = useState(roll.note ?? '');
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState(false);
  const write = can('events', 'write');
  // At a central programme a division marks its own members; guests and the note belong to central staff.
  const visiting = !!division && roll.event.regionId === null;
  const shown = roll.members.filter((m) => !find.trim() || [m.fullName, m.memberNo, m.phone].some((x) => x?.toLowerCase().includes(find.trim().toLowerCase())));
  const refresh = () => {
    for (const key of ['event-roll', 'event-sessions', 'attendance-report', 'member-activity']) void qc.invalidateQueries({ queryKey: [key] });
  };
  const toggle = (id: string) => {
    const next = new Set(present);
    if (!next.delete(id)) next.add(id);
    setPresent(next);
  };
  return (
    <section className="section">
      <div className="filters">
        <input className="input" type="search" placeholder={t('Name, member no. or phone')} value={find} onChange={(e) => setFind(e.target.value)} aria-label={t('Search')} />
        <strong className="num">{t('{i} of {n}', { i: present.size, n: roll.members.length })}</strong>
        {roll.taken ? <Badge value="ok" label={t('Attendance taken')} /> : <Badge value="pending" label={t('Not taken yet')} />}
        {write ? (
          <>
            <button type="button" className="btn btn-sm" onClick={() => setPresent(new Set([...present, ...shown.map((m) => m.userId)]))}>
              {t('Mark everyone shown')}
            </button>
            <button type="button" className="btn btn-sm" disabled={!present.size} onClick={() => setPresent(new Set())}>
              {t('Clear')}
            </button>
          </>
        ) : null}
      </div>
      <div className="table-wrap" style={{ maxHeight: 560, overflowY: 'auto' }}>
        <table className="data">
          <thead>
            <tr>
              <th>{t('Came')}</th>
              <th>{t('Name')}</th>
              <th>{t('Phone')}</th>
              <th>{t('Division')}</th>
              <th>{t('Said in the app')}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.userId}>
                <td>
                  <input type="checkbox" id={`roll-${m.userId}`} checked={present.has(m.userId)} disabled={!write} onChange={() => toggle(m.userId)} />
                </td>
                <td>
                  <label htmlFor={`roll-${m.userId}`}>{m.fullName}</label>
                  <div className="muted small">{m.memberNo ?? ''}</div>
                </td>
                <td className="num">{m.phone ?? '—'}</td>
                <td>{nameOf(m.regionName) || '—'}</td>
                <td>{m.rsvp ? <Badge value={m.rsvp} /> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length ? <div className="empty">{t('No members match.')}</div> : null}
      </div>
      {write ? (
        <div className="panel panel-pad" style={{ marginTop: 16, display: 'grid', gap: 12 }}>
          {visiting ? (
            <p className="small muted">{t('This is a central programme: you mark your own division’s members here.')}</p>
          ) : (
            <div className="grid-form">
              <div className="field">
                <label htmlFor="roll-guests">{t('Guests (not members)')}</label>
                <input id="roll-guests" className="input" inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value.replace(/\D/g, ''))} />
              </div>
              <div className="field">
                <label htmlFor="roll-note">{t('What was read or discussed')}</label>
                <input id="roll-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
            </div>
          )}
          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api(`/admin/songothon/events/${eventId}/sessions/${roll.date}`, { method: 'PUT', body: { present: [...present], guests: Number(guests || 0), note: note.trim() || null } });
                  toast(t('Attendance saved: {n} came', { n: present.size }));
                  refresh();
                } catch (e) {
                  toast(errorText(e), 'error');
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t('Save attendance')}
            </button>
            {roll.taken && !visiting ? (
              <ConfirmButton
                danger
                label={t('Delete this attendance')}
                confirm={t('For attendance taken on the wrong day. The marks, guests and note of {date} are removed.', { date: date(roll.date) })}
                onConfirm={async () => {
                  try {
                    await api(`/admin/songothon/events/${eventId}/sessions/${roll.date}`, { method: 'DELETE' });
                    toast(t('Attendance deleted'));
                    refresh();
                  } catch (e) {
                    toast(errorText(e), 'error');
                  }
                }}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
