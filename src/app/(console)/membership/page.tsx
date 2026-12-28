'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { RoleSelect, TierSelect, useInvalidateMembership, useMembershipOptions } from '@/components/membership';
import { errorText, useSession, useToast } from '@/components/providers';
import { DivisionSelect, TagList, TagPicker, useTags } from '@/components/songothon';
import { OffsetPager } from '@/components/tools';
import { Badge, ConfirmButton, Dialog, ErrorBox, Gate, Loading, PageHeader, Stat } from '@/components/ui';
import { api } from '@/lib/api';
import { addDaysIso, todayIso } from '@/lib/dates';
import { date, money, number } from '@/lib/format';
import { MEMBER_STATUSES, nameOf, periodLabel, toMajorText, toMinor, type MemberDetail, type MemberRow, type MembershipStatus } from '@/lib/membership';
import type { Localized } from '@/lib/format';

type Overview = {
  currentPeriod: string;
  members: Partial<Record<MembershipStatus, number>>;
  byTier: { tierId: string; name: Localized; n: number }[];
  paymentsToReview: number;
  thisMonth: { currency: string; owed: number; paid: number; collected: number; expected: number }[];
  outstanding: { currency: string; members: number; amount: number }[];
};
const LIMIT = 50;

export default function MembersPage() {
  return (
    <Gate module="membership">
      <Members />
    </Gate>
  );
}

function OverviewStats({ regionId }: { regionId?: string }) {
  const t = useT();
  const o = useQuery({ queryKey: ['membership-overview', regionId], queryFn: () => api<Overview>('/admin/membership/overview', { query: { regionId } }) });
  if (!o.data) return <ErrorBox error={o.error} />;
  const m = o.data.thisMonth[0];
  const out = o.data.outstanding[0];
  return (
    <dl className="stat-row" style={{ marginBottom: 16 }}>
      <Stat label={t('Active members')} value={number(o.data.members.active ?? 0)} />
      <Stat label={t('Applications to review')} value={number(o.data.members.pending ?? 0)} />
      <Stat label={t('Payments to verify')} value={<Link href="/membership/payments">{number(o.data.paymentsToReview)}</Link>} />
      <Stat label={t('Collected in {month}', { month: periodLabel(o.data.currentPeriod) })} value={m ? `${money(m.collected, m.currency)} / ${money(m.expected, m.currency)}` : '—'} />
      <Stat label={t('Outstanding dues')} value={out ? `${money(out.amount, out.currency)} · ${t('{n} members', { n: out.members })}` : '—'} />
    </dl>
  );
}

function Members() {
  const t = useT();
  const { can, division } = useSession();
  const params = useSearchParams();
  const tags = useTags();
  const [f, setFilters] = useState({ status: '', tierId: '', roleId: '', regionId: '', tagId: params.get('tagId') ?? '', joined: '', q: '', owing: false });
  const [selected, setSelected] = useState<string[]>([]);
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const setF = (next: typeof f) => {
    setFilters(next);
    setOffset(0);
    setSelected([]);
  };
  const list = useQuery({
    queryKey: ['members', f, offset],
    queryFn: () => api<MemberRow[]>('/admin/membership/members', { query: { status: f.status || undefined, tierId: f.tierId || undefined, roleId: f.roleId || undefined, q: f.q || undefined, owing: f.owing || undefined, regionId: f.regionId, tagId: f.tagId, joinedFrom: f.joined ? joinedFrom(f.joined) : undefined, limit: LIMIT, offset } }),
  });
  const rows = list.data ?? [];
  const write = can('membership', 'write');
  const all = rows.length > 0 && rows.every((m) => selected.includes(m.id));
  return (
    <>
      <PageHeader
        title={t('Members')}
        intro={t('Applications, members and their monthly dues. Open a member to approve, set their role and dues, record cash or send a reminder.')}
        actions={
          write ? (
            <>
              <RemindAll />
              <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
                {t('Add member')}
              </button>
            </>
          ) : null
        }
      />
      <OverviewStats regionId={f.regionId && f.regionId !== 'none' ? f.regionId : undefined} />
      <div className="filters">
        <input className="input" type="search" placeholder={t('Name, member no., phone or email')} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label={t('Search')} />
        <select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label={t('Status')}>
          <option value="">{t('Any status')}</option>
          {MEMBER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(s[0].toUpperCase() + s.slice(1))}
            </option>
          ))}
        </select>
        <TierSelect id="f-tier" value={f.tierId} onChange={(v) => setF({ ...f, tierId: v })} allowAny={t('Any membership type')} />
        <RoleSelect id="f-role" value={f.roleId} onChange={(v) => setF({ ...f, roleId: v })} empty={t('Any role')} />
        <DivisionSelect value={f.regionId} onChange={(regionId) => setF({ ...f, regionId })} extra={[{ value: 'none', label: t('No division') }]} />
        <select className="select" value={f.tagId} onChange={(e) => setF({ ...f, tagId: e.target.value })} aria-label={t('Tag')}>
          <option value="">{t('Any tag')}</option>
          {(tags.data ?? []).map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <select className="select" value={f.joined} onChange={(e) => setF({ ...f, joined: e.target.value })} aria-label={t('Joined')}>
          <option value="">{t('Joined any time')}</option>
          <option value="30">{t('New: last 30 days')}</option>
          <option value="90">{t('New: last 90 days')}</option>
          <option value="year">{t('New: this year')}</option>
        </select>
        <label className="check">
          <input type="checkbox" checked={f.owing} onChange={(e) => setF({ ...f, owing: e.target.checked })} /> {t('Owes dues')}
        </label>
      </div>
      {selected.length ? <BulkTags ids={selected} onDone={() => setSelected([])} /> : null}
      <ErrorBox error={list.error} />
      {list.isLoading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                {write ? (
                  <th>
                    <input type="checkbox" checked={all} onChange={() => setSelected(all ? [] : rows.map((m) => m.id))} aria-label={t('Select all')} />
                  </th>
                ) : null}
                <th>{t('Member no.')}</th>
                <th>{t('Name')}</th>
                {division ? null : <th>{t('Division')}</th>}
                <th>{t('Membership type')}</th>
                <th>{t('Role')}</th>
                <th style={{ textAlign: 'right' }}>{t('Monthly dues')}</th>
                <th style={{ textAlign: 'right' }}>{t('Owed')}</th>
                <th>{t('Status')}</th>
                <th>{t('Since')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  {write ? (
                    <td>
                      <input type="checkbox" checked={selected.includes(m.id)} onChange={() => setSelected(selected.includes(m.id) ? selected.filter((x) => x !== m.id) : [...selected, m.id])} aria-label={t('Select {name}', { name: m.fullName })} />
                    </td>
                  ) : null}
                  <td className="num" style={{ whiteSpace: 'nowrap' }}>
                    {m.memberNo ?? '—'}
                  </td>
                  <td>
                    <Link href={`/membership/${m.id}`}>{m.fullName}</Link>
                    <div className="muted small">{[m.email, m.phone ?? m.userPhone].filter(Boolean).join(' · ')}</div>
                    <TagList tags={m.tags} />
                  </td>
                  {division ? null : <td>{nameOf(m.regionName) || '—'}</td>}
                  <td>{nameOf(m.tierName)}</td>
                  <td>{nameOf(m.roleName) || '—'}</td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {money(m.monthlyFee, m.currency)}
                  </td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {m.owedMonths ? (
                      <>
                        {money(m.owedAmount, m.currency)}
                        <div className="muted small">{t('{n} months', { n: m.owedMonths })}</div>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    <Badge value={m.status} />
                  </td>
                  <td className="num">{date(m.approvedAt ?? m.appliedAt ?? m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length ? <div className="empty">{t('No members match.')}</div> : null}
          <OffsetPager offset={offset} limit={LIMIT} count={rows.length}
            onChange={(o) => {
              setOffset(o);
              setSelected([]);
            }}
          />
        </div>
      )}
      {adding ? <AddMemberDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}

const joinedFrom = (v: string) => (v === 'year' ? `${todayIso().slice(0, 4)}-01-01` : addDaysIso(todayIso(), -Number(v)));

/** Put tags on, or take them off, everyone selected. */
function BulkTags({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const invalidate = useInvalidateMembership();
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const run = async (what: 'add' | 'remove') => {
    setBusy(true);
    try {
      const r = await api<{ members: number }>('/admin/membership/tag-members', { body: { membershipIds: ids, [what]: tagIds } });
      toast(what === 'add' ? t('Tags added to {n} members', { n: r.members }) : t('Tags taken off {n} members', { n: r.members }));
      invalidate();
      void qc.invalidateQueries({ queryKey: ['member-tags'] });
      onDone();
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="panel panel-pad actions" style={{ marginBottom: 12 }}>
      <strong>{t('{n} selected', { n: ids.length })}</strong>
      <TagPicker value={tagIds} onChange={setTagIds} label={t('Tags')} />
      <button type="button" className="btn btn-sm btn-primary" disabled={busy || !tagIds.length} onClick={() => run('add')}>
        {t('Add tags')}
      </button>
      <button type="button" className="btn btn-sm" disabled={busy || !tagIds.length} onClick={() => run('remove')}>
        {t('Take tags off')}
      </button>
    </div>
  );
}

function RemindAll() {
  const t = useT();
  const toast = useToast();
  return (
    <ConfirmButton
      label={t('Remind everyone who owes')}
      confirm={t('A push notification goes now to every active member with unpaid dues (months awaiting verification are left out). Reminders also go automatically on the reminder days set in membership settings.')}
      onConfirm={async () => {
        try {
          const r = await api<{ owing: number; reminded: number }>('/admin/membership/reminders', { body: {} });
          toast(t('{owing} members owe; {reminded} reminders delivered', r));
        } catch (e) {
          toast(errorText(e), 'error');
        }
      }}
    />
  );
}

function AddMemberDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const invalidate = useInvalidateMembership();
  const o = useMembershipOptions();
  const [v, setV] = useState({ fullName: '', email: '', phone: '', tierId: '', roleId: '', fee: '', start: '', address: '', adminNote: '', regionId: '', tagIds: [] as string[] });
  const { division } = useSession();
  const [busy, setBusy] = useState(false);
  const tierId = v.tierId || o.data?.tiers[0]?.id || '';
  const tier = o.data?.tiers.find((x) => x.id === tierId);
  const fee = v.fee === '' ? null : toMinor(v.fee);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={t('Add member')} description={t('Adds the person as an active member at once. If they have no account yet, one is made for the email or phone; they sign in with it later.')} wide>
      <div className="grid-form">
        <div className="field span-all">
          <label htmlFor="am-name">{t('Full name')} *</label>
          <input id="am-name" className="input" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="am-email">{t('Email')}</label>
          <input id="am-email" type="email" className="input" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="am-phone">{t('Phone')}</label>
          <input id="am-phone" type="tel" className="input" placeholder="+8801…" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="am-tier">{t('Membership type')} *</label>
          <TierSelect id="am-tier" value={tierId} onChange={(x) => setV({ ...v, tierId: x, fee: '' })} />
        </div>
        <div className="field">
          <label htmlFor="am-role">{t('Role')}</label>
          <RoleSelect id="am-role" value={v.roleId} onChange={(x) => setV({ ...v, roleId: x })} empty={t('No role')} />
        </div>
        <div className="field">
          <label htmlFor="am-fee">
            {t('Monthly dues')} ({tier?.currency ?? 'BDT'})
          </label>
          <input id="am-fee" className="input" inputMode="decimal" placeholder={tier ? toMajorText(tier.monthlyFee) : ''} value={v.fee} onChange={(e) => setV({ ...v, fee: e.target.value })} />
          <p className="help">{t('Leave empty to use the membership type’s fee.')}</p>
        </div>
        <div className="field">
          <label htmlFor="am-start">{t('Dues start from')}</label>
          <input id="am-start" type="month" className="input" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} />
          <p className="help">{t('Empty means this month. An earlier month makes those months owed.')}</p>
        </div>
        {division ? null : (
          <div className="field">
            <label htmlFor="am-region">{t('Division')}</label>
            <DivisionSelect id="am-region" value={v.regionId} onChange={(regionId) => setV({ ...v, regionId })} empty={t('No division')} />
          </div>
        )}
        <div className="field span-all">
          <span className="label">{t('Tags')}</span>
          <TagPicker value={v.tagIds} onChange={(tagIds) => setV({ ...v, tagIds })} label={t('Tags')} />
        </div>
        <div className="field span-all">
          <label htmlFor="am-address">{t('Address')}</label>
          <input id="am-address" className="input" value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} />
        </div>
        <div className="field span-all">
          <label htmlFor="am-note">{t('Admin note (only staff see this)')}</label>
          <input id="am-note" className="input" value={v.adminNote} onChange={(e) => setV({ ...v, adminNote: e.target.value })} />
        </div>
      </div>
      <div className="actions" style={{ marginTop: 14 }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || v.fullName.trim().length < 2 || !(v.email.trim() || v.phone.trim()) || !tierId || (v.fee !== '' && fee === null)}
          onClick={async () => {
            setBusy(true);
            try {
              const m = await api<MemberDetail>('/admin/membership/members', {
                body: {
                  fullName: v.fullName.trim(),
                  email: v.email.trim() || undefined,
                  phone: v.phone.trim() || undefined,
                  tierId,
                  roleId: v.roleId || null,
                  regionId: v.regionId || undefined,
                  tagIds: v.tagIds.length ? v.tagIds : undefined,
                  monthlyFee: fee ?? undefined,
                  duesStartPeriod: v.start || undefined,
                  address: v.address.trim() || undefined,
                  adminNote: v.adminNote.trim() || undefined,
                },
              });
              toast(t('Member {no} added; they were notified', { no: m.memberNo ?? '' }));
              invalidate();
              onClose();
              router.push(`/membership/${m.id}`);
            } catch (e) {
              toast(errorText(e), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('Add member')}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          {t('Cancel')}
        </button>
      </div>
    </Dialog>
  );
}
