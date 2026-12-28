'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { RefMulti } from '@/components/ref-select';
import { Badge, ConfirmButton, Dialog, ErrorBox, Gate, Loading, PageHeader, Stat } from '@/components/ui';
import { api } from '@/lib/api';
import { todayIso } from '@/lib/dates';
import { dateTime, money, show } from '@/lib/format';
import { METHOD_NAMES, PAYMENT_METHODS, toMajorText, toMinor } from '@/lib/membership';

type EventRow = { id: string; title: unknown; kind: string; startsAt: string; currency: string; contributionAmount: number | null; inviteOnly: boolean; cancelledAt: string | null };
type Invite = {
  userId: string;
  name: string | null;
  memberNo: string | null;
  phone: string | null;
  email: string | null;
  status: 'invited' | 'accepted' | 'declined';
  contributionAmount: number | null;
  contributionStatus: 'none' | 'submitted' | 'confirmed' | 'rejected' | 'waived';
  paidAmount: number | null;
  method: string | null;
  transactionId: string | null;
  payerAccount: string | null;
  paidOn: string | null;
  reviewNote: string | null;
};
type Invites = { currency: string; totals: { invited: number; accepted: number; declined: number; expected: number; confirmed: number; awaitingReview: number; unpaid: number }; invites: Invite[] };
type Update = { id: string; body: unknown; createdAt: string };
type UserRow = { id: string; name: string | null; email: string | null; phone: string | null };

export default function OnusthanPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Gate module="events">
      <Onusthan id={id} />
    </Gate>
  );
}

function Onusthan({ id }: { id: string }) {
  const { can } = useSession();
  const event = useQuery({ queryKey: ['row', 'events', id], queryFn: () => api<EventRow>(`/admin/events/${id}`) });
  const [filter, setFilter] = useState('');
  const invites = useQuery({ queryKey: ['onusthan-invites', id, filter], queryFn: () => api<Invites>(`/admin/event-tools/${id}/invites`, { query: { contribution: filter || undefined } }) });
  const e = event.data;
  if (!e) return event.error ? <ErrorBox error={event.error} /> : <Loading />;
  const cur = invites.data?.currency ?? e.currency;
  const t = invites.data?.totals;
  return (
    <>
      <PageHeader
        title={show(e.title)}
        crumbs={[
          { label: 'Events', href: '/c/events' },
          { label: 'Edit event', href: `/c/events/${id}` },
        ]}
        intro={`${dateTime(e.startsAt)} · ${e.inviteOnly ? 'invited people only' : 'open to everyone'}${e.contributionAmount ? ` · contribution ${money(e.contributionAmount, e.currency)}` : ''}`}
        actions={
          <>
            <Link className="btn" href={`/songothon/attendance/${id}`}>
              Attendance
            </Link>
            {can('funds') ? (
              <Link className="btn" href={`/funds/programs/${id}`}>
                Accounts
              </Link>
            ) : null}
          </>
        }
      />
      {t ? (
        <div className="stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 16 }}>
          <Stat label="Invited" value={`${t.invited} (${t.accepted} coming, ${t.declined} not)`} />
          <Stat label="Contribution expected" value={money(t.expected, cur)} />
          <Stat label="Confirmed" value={money(t.confirmed, cur)} />
          <Stat label="To check" value={t.awaitingReview} />
          <Stat label="Not paid yet" value={t.unpaid} />
        </div>
      ) : null}
      {e.cancelledAt ? <p className="panel panel-pad small">This event was cancelled; nobody new can be invited.</p> : <InviteForm event={e} />}
      <section style={{ marginTop: 16 }}>
        <div className="filters">
          <h2 style={{ margin: 0 }}>Invited people</h2>
          <select className="select" value={filter} onChange={(ev) => setFilter(ev.target.value)} aria-label="Contribution">
            <option value="">Any contribution</option>
            <option value="submitted">Waiting for a check</option>
            <option value="none">Not paid</option>
            <option value="confirmed">Confirmed</option>
            <option value="rejected">Rejected</option>
            <option value="waived">Waived</option>
          </select>
        </div>
        <ErrorBox error={invites.error} />
        {invites.isLoading ? <Loading /> : <InviteTable eventId={id} currency={cur} rows={invites.data?.invites ?? []} />}
      </section>
      <Updates eventId={id} />
    </>
  );
}

function InviteForm({ event }: { event: EventRow }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [regionIds, setRegionIds] = useState<string[]>([]);
  const [tierIds, setTierIds] = useState<string[]>([]);
  const [people, setPeople] = useState<UserRow[]>([]);
  const [allMembers, setAllMembers] = useState(false);
  const [amount, setAmount] = useState(event.contributionAmount ? toMajorText(event.contributionAmount) : '');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const found = useQuery({ queryKey: ['user-search', q], queryFn: () => api<UserRow[]>('/admin/users', { query: { q, limit: 8 } }), enabled: q.trim().length >= 2 && can('users', 'read') });
  if (!can('events', 'write')) return null;
  const minor = amount.trim() ? toMinor(amount) : null;
  const ready = (allMembers || regionIds.length || tierIds.length || people.length) && (amount.trim() === '' || minor !== null);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await api<{ invited: number; alreadyInvited: number }>(`/admin/event-tools/${event.id}/invites`, {
        body: { allMembers: allMembers || undefined, regionIds: regionIds.length ? regionIds : undefined, tierIds: tierIds.length ? tierIds : undefined, userIds: people.length ? people.map((p) => p.id) : undefined, contributionAmount: minor },
      });
      toast(`${r.invited} invited and notified${r.alreadyInvited ? `; ${r.alreadyInvited} were already invited` : ''}`);
      setPeople([]);
      setRegionIds([]);
      setTierIds([]);
      setAllMembers(false);
      qc.invalidateQueries({ queryKey: ['onusthan-invites', event.id] });
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
      <h2 style={{ margin: 0 }}>Invite people</h2>
      <p className="small muted">Everyone you invite gets a push. They see a countdown on their home screen, or a button to pay the contribution until it is confirmed.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
        <div className="field">
          <label htmlFor="inv-region">Everyone in these divisions</label>
          <RefMulti id="inv-region" resource="regions" value={regionIds} onChange={setRegionIds} />
        </div>
        <div className="field">
          <label htmlFor="inv-tier">Active members of these types</label>
          <RefMulti id="inv-tier" resource="membership/tiers" value={tierIds} onChange={setTierIds} />
        </div>
        <div className="field">
          <label htmlFor="inv-user">Particular people</label>
          {people.length ? (
            <ul className="small" style={{ paddingLeft: 18 }}>
              {people.map((p) => (
                <li key={p.id}>
                  {p.name ?? p.phone ?? p.email}{' '}
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPeople(people.filter((x) => x.id !== p.id))}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <input id="inv-user" className="input" type="search" placeholder="Name, email or phone" value={q} onChange={(ev) => setQ(ev.target.value)} />
          {found.data?.length ? (
            <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
              {found.data
                .filter((u) => !people.some((p) => p.id === u.id))
                .map((u) => (
                  <li key={u.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                    <span className="small">
                      {u.name ?? 'Unnamed'} <span className="muted">{u.phone ?? u.email}</span>
                    </span>
                    <button type="button" className="btn btn-sm" onClick={() => setPeople([...people, u])}>
                      Add
                    </button>
                  </li>
                ))}
            </ul>
          ) : null}
        </div>
      </div>
      <label className="check">
        <input type="checkbox" checked={allMembers} onChange={(ev) => setAllMembers(ev.target.checked)} /> Every active member
      </label>
      <div className="field" style={{ maxWidth: 320 }}>
        <label htmlFor="inv-amount">Contribution each ({event.currency})</label>
        <input id="inv-amount" className="input" inputMode="decimal" placeholder="Empty = no contribution" value={amount} onChange={(ev) => setAmount(ev.target.value)} />
        <span className="help">Filled in from the event; change it for this group only.</span>
      </div>
      <div>
        <button type="button" className="btn btn-primary" disabled={!ready || busy} onClick={submit}>
          {busy ? 'Inviting…' : 'Invite and notify'}
        </button>
      </div>
    </section>
  );
}

function InviteTable({ eventId, currency, rows }: { eventId: string; currency: string; rows: Invite[] }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [recording, setRecording] = useState<Invite | null>(null);
  const review = can('payments', 'review');
  const run = async (path: string, body: unknown, done: string, method?: 'DELETE') => {
    try {
      await api(`/admin/event-tools/${eventId}/invites/${path}`, method ? { method } : { body });
      toast(done);
      qc.invalidateQueries({ queryKey: ['onusthan-invites', eventId] });
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  if (!rows.length) return <p className="small muted">Nobody yet.</p>;
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th>Name</th>
            <th>Answer</th>
            <th>Contribution</th>
            <th>Payment</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.userId}>
              <td>
                {r.name ?? 'Unnamed'}
                <div className="small muted">{[r.memberNo, r.phone ?? r.email].filter(Boolean).join(' · ')}</div>
              </td>
              <td>
                <Badge value={r.status} />
              </td>
              <td className="num">
                {r.contributionAmount ? money(r.contributionAmount, currency) : '—'} {r.contributionAmount ? <Badge value={r.contributionStatus} /> : null}
              </td>
              <td className="small">
                {r.paidAmount ? `${money(r.paidAmount, currency)} by ${METHOD_NAMES[r.method as keyof typeof METHOD_NAMES] ?? r.method}` : ''}
                {r.transactionId ? <div className="num">TrxID {r.transactionId}</div> : null}
                {r.payerAccount ? <div className="muted">from {r.payerAccount}</div> : null}
                {r.reviewNote ? <div className="muted">{r.reviewNote}</div> : null}
              </td>
              <td style={{ whiteSpace: 'nowrap' }}>
                {review && r.contributionStatus === 'submitted' ? (
                  <>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => run(`${r.userId}/confirm`, {}, 'Contribution confirmed; they were notified')}>
                      Confirm
                    </button>{' '}
                    <ConfirmButton small danger label="Reject" withReason="Why, sent to them" confirm="They can send the payment again." onConfirm={(reason) => run(`${r.userId}/reject`, { reason }, 'Rejected; they were notified')} />{' '}
                  </>
                ) : null}
                {review && r.contributionAmount && ['none', 'rejected', 'submitted'].includes(r.contributionStatus) ? (
                  <>
                    <button type="button" className="btn btn-sm" onClick={() => setRecording(r)}>
                      Record payment
                    </button>{' '}
                  </>
                ) : null}
                {review && r.contributionAmount && ['none', 'rejected'].includes(r.contributionStatus) ? (
                  <>
                    <ConfirmButton small label="Waive" withReason="Reason" confirm="They will not be asked to pay." onConfirm={(reason) => run(`${r.userId}/waive`, { reason }, 'Contribution waived')} />{' '}
                  </>
                ) : null}
                {can('events', 'write') && r.contributionStatus !== 'confirmed' ? (
                  <ConfirmButton small danger label="Remove" confirm="They will no longer see this event." onConfirm={() => run(r.userId, null, 'Invitation removed', 'DELETE')} />
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {recording ? <RecordDialog eventId={eventId} currency={currency} invite={recording} onClose={() => setRecording(null)} /> : null}
    </div>
  );
}

function RecordDialog({ eventId, currency, invite, onClose }: { eventId: string; currency: string; invite: Invite; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [amount, setAmount] = useState(toMajorText(invite.paidAmount ?? invite.contributionAmount ?? 0));
  const [method, setMethod] = useState('cash');
  const [trx, setTrx] = useState(invite.transactionId ?? '');
  const [paidOn, setPaidOn] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const minor = toMinor(amount);
  const needsTrx = !['cash', 'other'].includes(method);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Record ${invite.name ?? 'their'} contribution`} description="For money you received yourself. It is confirmed at once and they get a notification.">
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="field">
          <label htmlFor="rc-amount">Amount ({currency})</label>
          <input id="rc-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rc-method">Method</label>
          <select id="rc-method" className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {METHOD_NAMES[m]}
              </option>
            ))}
          </select>
        </div>
        {needsTrx ? (
          <div className="field">
            <label htmlFor="rc-trx">Transaction ID</label>
            <input id="rc-trx" className="input" value={trx} onChange={(e) => setTrx(e.target.value)} />
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="rc-date">Paid on</label>
          <input id="rc-date" className="input" type="date" value={paidOn} max={todayIso()} onChange={(e) => setPaidOn(e.target.value)} />
        </div>
        <div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !minor || (needsTrx && trx.trim().length < 4)}
            onClick={async () => {
              setBusy(true);
              try {
                await api(`/admin/event-tools/${eventId}/invites/${invite.userId}/record`, { body: { amount: minor, method, transactionId: needsTrx ? trx.trim() : undefined, paidOn } });
                toast('Contribution recorded');
                qc.invalidateQueries({ queryKey: ['onusthan-invites', eventId] });
                onClose();
              } catch (err) {
                toast(errorText(err), 'error');
              } finally {
                setBusy(false);
              }
            }}
          >
            Record
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function Updates({ eventId }: { eventId: string }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const list = useQuery({ queryKey: ['onusthan-updates', eventId], queryFn: () => api<Update[]>(`/admin/event-tools/${eventId}/updates`) });
  const [bn, setBn] = useState('');
  const [en, setEn] = useState('');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const write = can('events', 'write');
  return (
    <section className="panel panel-pad" style={{ display: 'grid', gap: 12, marginTop: 16 }}>
      <h2 style={{ margin: 0 }}>Updates</h2>
      <p className="small muted">News shown on the event page in the app, newest first. Invited people and those who RSVPed get a push.</p>
      {write ? (
        <>
          <div className="field">
            <label htmlFor="up-bn">বাংলা</label>
            <textarea id="up-bn" className="input" rows={3} value={bn} onChange={(e) => setBn(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="up-en">English (optional)</label>
            <textarea id="up-en" className="input" rows={2} value={en} onChange={(e) => setEn(e.target.value)} />
          </div>
          <label className="check">
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Send a push
          </label>
          <div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || bn.trim().length < 2}
              onClick={async () => {
                setBusy(true);
                try {
                  await api(`/admin/event-tools/${eventId}/updates`, { body: { body: en.trim() ? { bn: bn.trim(), en: en.trim() } : { bn: bn.trim() }, notify } });
                  toast(notify ? 'Update posted and sent' : 'Update posted');
                  setBn('');
                  setEn('');
                  qc.invalidateQueries({ queryKey: ['onusthan-updates', eventId] });
                } catch (err) {
                  toast(errorText(err), 'error');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Post update
            </button>
          </div>
        </>
      ) : null}
      <ErrorBox error={list.error} />
      {(list.data ?? []).map((u) => (
        <article key={u.id} style={{ borderTop: '1px solid var(--line, #e5e5e5)', paddingTop: 8, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div className="small muted">{dateTime(u.createdAt)}</div>
            <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{show(u.body)}</p>
          </div>
          {write ? (
            <ConfirmButton
              small
              danger
              label="Delete"
              confirm="The update disappears from the app."
              onConfirm={async () => {
                try {
                  await api(`/admin/event-tools/${eventId}/updates/${u.id}`, { method: 'DELETE' });
                  qc.invalidateQueries({ queryKey: ['onusthan-updates', eventId] });
                } catch (err) {
                  toast(errorText(err), 'error');
                }
              }}
            />
          ) : null}
        </article>
      ))}
    </section>
  );
}
