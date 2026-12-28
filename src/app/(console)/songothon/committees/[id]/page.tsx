'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { CommitteeDialog, useInvalidateCommittees } from '@/components/committee';
import { useT } from '@/components/locale';
import { RoleSelect } from '@/components/membership';
import { errorText, useSession, useToast } from '@/components/providers';
import { MemberPicker } from '@/components/songothon';
import { Badge, ConfirmButton, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date } from '@/lib/format';
import { nameOf } from '@/lib/membership';
import { move, type CommitteeDetail } from '@/lib/songothon';

export default function CommitteePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Gate module="membership">
      <CommitteeView id={id} />
    </Gate>
  );
}

function CommitteeView({ id }: { id: string }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const { can } = useSession();
  const invalidate = useInvalidateCommittees();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<'renew' | 'edit' | null>(null);
  const q = useQuery({ queryKey: ['committee', id], queryFn: () => api<CommitteeDetail>(`/admin/songothon/committees/${id}`) });
  const c = q.data;
  if (!c) return q.error ? <ErrorBox error={q.error} /> : <Loading />;
  const write = can('membership', 'write');
  const act = async (what: 'activate' | 'end', done: string) => {
    try {
      await api(`/admin/songothon/committees/${id}/${what}`, { method: 'POST' });
      toast(done);
      invalidate();
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };
  return (
    <>
      <PageHeader
        title={nameOf(c.name)}
        crumbs={[{ label: t('Committees'), href: '/songothon/committees' }]}
        intro={
          <>
            <Badge value={c.status} label={c.status === 'active' ? t('Current') : undefined} /> {c.regionId ? nameOf(c.regionName) : t('Central')} · {date(c.startsOn)} – {date(c.endsOn)}
          </>
        }
        actions={
          write ? (
            <>
              {c.status === 'draft' ? (
                <ConfirmButton
                  label={t('Start this term')}
                  disabled={!c.members.length}
                  confirm={t('The committee before it ends, and every member’s role changes to their position here. People who are no longer on it lose the role it gave them.')}
                  onConfirm={() => act('activate', t('The new term has started'))}
                />
              ) : (
                <button type="button" className="btn btn-primary" onClick={() => setDialog('renew')}>
                  {t('Renew for next year')}
                </button>
              )}
              <button type="button" className="btn" onClick={() => setDialog('edit')}>
                {t('Edit')}
              </button>
              {c.status === 'active' ? <ConfirmButton danger label={t('End term')} confirm={t('Its members lose the roles this committee gave them. The committee stays on record.')} onConfirm={() => act('end', t('Term ended'))} /> : null}
              {c.status === 'draft' ? (
                <ConfirmButton
                  danger
                  label={t('Delete draft')}
                  confirm={t('This draft is deleted for good. No member’s role changes.')}
                  onConfirm={async () => {
                    try {
                      await api(`/admin/songothon/committees/${id}`, { method: 'DELETE' });
                      toast(t('Draft deleted'));
                      router.push('/songothon/committees');
                      void qc.invalidateQueries({ queryKey: ['committees'] });
                    } catch (e) {
                      toast(errorText(e), 'error');
                    }
                  }}
                />
              ) : null}
            </>
          ) : null
        }
      />
      {c.note ? <p style={{ whiteSpace: 'pre-line', marginBottom: 16 }}>{c.note}</p> : null}
      {c.previousId ? (
        <p className="small" style={{ marginBottom: 12 }}>
          <Link href={`/songothon/committees/${c.previousId}`}>{t('See the committee before this one')}</Link>
        </p>
      ) : null}
      {write && c.status !== 'ended' ? <SeatEditor key={c.members.map((m) => m.id).join()} c={c} /> : <SeatTable c={c} />}
      {dialog ? <CommitteeDialog mode={dialog} committee={c} onClose={() => setDialog(null)} /> : null}
    </>
  );
}

function SeatTable({ c }: { c: CommitteeDetail }) {
  const t = useT();
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th>{t('Position')}</th>
            <th>{t('Name')}</th>
            <th>{t('Phone')}</th>
          </tr>
        </thead>
        <tbody>
          {c.members.map((m) => (
            <tr key={m.id}>
              <td>{nameOf(m.roleName)}</td>
              <td>
                {m.membershipId ? <Link href={`/membership/${m.membershipId}`}>{m.fullName}</Link> : m.fullName}
                <div className="muted small">{m.memberNo ?? ''}</div>
              </td>
              <td className="num">{m.phone ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!c.members.length ? <div className="empty">{t('Nobody is on this committee.')}</div> : null}
    </div>
  );
}

type Seat = { membershipId: string; fullName: string; memberNo: string | null; roleId: string };

function SeatEditor({ c }: { c: CommitteeDetail }) {
  const t = useT();
  const toast = useToast();
  const invalidate = useInvalidateCommittees();
  // Someone whose membership or position was deleted since cannot be saved again, so they are left out here.
  const start: Seat[] = c.members.flatMap((m) => (m.membershipId ? [{ membershipId: m.membershipId, fullName: m.fullName, memberNo: m.memberNo, roleId: m.roleId ?? '' }] : []));
  const [seats, setSeats] = useState(start);
  const [busy, setBusy] = useState(false);
  const changed = JSON.stringify(seats) !== JSON.stringify(start);
  return (
    <section className="section">
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t('Name')}</th>
              <th>{t('Position')}</th>
              <th>{t('Order')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {seats.map((s, i) => (
              <tr key={s.membershipId}>
                <td>
                  <Link href={`/membership/${s.membershipId}`}>{s.fullName}</Link>
                  <div className="muted small">{s.memberNo ?? ''}</div>
                </td>
                <td>
                  <RoleSelect id={`seat-${i}`} label={t('Position of {name}', { name: s.fullName })} value={s.roleId} onChange={(roleId) => setSeats(seats.map((x, j) => (j === i ? { ...x, roleId } : x)))} empty={t('Choose…')} />
                </td>
                <td>
                  <div className="actions">
                    <button type="button" className="btn btn-sm btn-ghost" disabled={i === 0} onClick={() => setSeats(move(seats, i, -1))} aria-label={t('Move {name} up', { name: s.fullName })}>
                      ↑
                    </button>
                    <button type="button" className="btn btn-sm btn-ghost" disabled={i === seats.length - 1} onClick={() => setSeats(move(seats, i, 1))} aria-label={t('Move {name} down', { name: s.fullName })}>
                      ↓
                    </button>
                  </div>
                </td>
                <td>
                  <button type="button" className="btn btn-sm" onClick={() => setSeats(seats.filter((_, j) => j !== i))}>
                    {t('Remove')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!seats.length ? <div className="empty">{t('Search for a member below to add them.')}</div> : null}
      </div>
      <div className="panel panel-pad" style={{ marginTop: 16, display: 'grid', gap: 12 }}>
        <div className="field">
          <label htmlFor="seat-add">{t('Add a member to the committee')}</label>
          <MemberPicker id="seat-add" regionId={c.regionId} exclude={seats.map((s) => s.membershipId)} onPick={(m) => setSeats([...seats, { membershipId: m.id, fullName: m.fullName, memberNo: m.memberNo, roleId: m.roleId ?? '' }])} />
          <p className="help">{t('Positions come from Member roles. The order here is the order people see.')}</p>
        </div>
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !changed || seats.some((s) => !s.roleId)}
            onClick={async () => {
              setBusy(true);
              try {
                await api(`/admin/songothon/committees/${c.id}/members`, { method: 'PUT', body: { members: seats.map(({ membershipId, roleId }) => ({ membershipId, roleId })) } });
                toast(c.status === 'active' ? t('Committee saved; the members’ roles were updated') : t('Committee saved'));
                invalidate();
              } catch (e) {
                toast(errorText(e), 'error');
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('Save committee')}
          </button>
          {changed ? (
            <button type="button" className="btn" onClick={() => setSeats(start)}>
              {t('Undo changes')}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
