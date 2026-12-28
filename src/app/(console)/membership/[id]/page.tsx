'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { ParticipationTab, PracticeTab, PurohitTab, RemarksTab } from '@/components/member-activity';
import { ReceiptButton, RecordPaymentDialog, ReviewButtons, RoleSelect, TierSelect, useInvalidateMembership } from '@/components/membership';
import { errorText, useSession, useToast } from '@/components/providers';
import { DivisionSelect, TagList, TagPicker } from '@/components/songothon';
import { Badge, ConfirmButton, ErrorBox, Gate, Loading, PageHeader, Stat, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { date, dateTime, money } from '@/lib/format';
import { METHOD_NAMES, nameOf, periodLabel, toMajorText, toMinor, type MemberDetail } from '@/lib/membership';

export default function MemberPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Gate module="membership">
      <Member id={id} />
    </Gate>
  );
}

const TABS = ['membership', 'practice', 'participation', 'remarks', 'purohit'] as const;
type Tab = (typeof TABS)[number];

function Member({ id }: { id: string }) {
  const t = useT();
  const { can } = useSession();
  const q = useQuery({ queryKey: ['member', id], queryFn: () => api<MemberDetail>(`/admin/membership/members/${id}`) });
  const [recording, setRecording] = useState(false);
  const router = useRouter();
  const asked = useSearchParams().get('tab');
  const tab: Tab = TABS.find((x) => x === asked) ?? 'membership';
  const m = q.data;
  if (!m) return q.error ? <ErrorBox error={q.error} /> : <Loading />;
  const write = can('membership', 'write');
  const s = m.summary;
  return (
    <>
      <PageHeader
        title={m.fullName}
        crumbs={[{ label: t('Members'), href: '/membership' }]}
        intro={
          <>
            <Badge value={m.status} /> {m.memberNo ? <strong className="num">{m.memberNo}</strong> : null} · {nameOf(m.tier?.name)}
            {m.role ? ` · ${nameOf(m.role.name)}` : ''}
            {m.regionName ? ` · ${nameOf(m.regionName)}` : ''} <TagList tags={m.tags} />
            {m.statusReason ? <span className="muted"> · {m.statusReason}</span> : null}
          </>
        }
        actions={write ? <StatusActions m={m} onRecord={() => setRecording(true)} /> : null}
      />
      <Tabs
        value={tab}
        onChange={(v) => router.replace(`/membership/${id}${v === 'membership' ? '' : `?tab=${v}`}`, { scroll: false })}
        tabs={[
          { value: 'membership', label: t('Membership and dues') },
          { value: 'practice', label: t('Upasona and lifestyle') },
          { value: 'participation', label: t('Participation and giving') },
          { value: 'remarks', label: t('Remarks') },
          { value: 'purohit', label: t('Purohit') },
        ]}
      />
      {tab === 'practice' ? <PracticeTab id={id} /> : null}
      {tab === 'participation' ? <ParticipationTab id={id} /> : null}
      {tab === 'remarks' ? <RemarksTab id={id} /> : null}
      {tab === 'purohit' ? <PurohitTab m={m} /> : null}
      {tab === 'membership' ? <MembershipTab m={m} write={write} /> : null}
      {recording ? <RecordPaymentDialog memberId={m.id} fee={m.monthlyFee} currency={m.currency} dues={m.dues} current={s.currentPeriod} onClose={() => setRecording(false)} /> : null}
    </>
  );
}

function MembershipTab({ m, write }: { m: MemberDetail; write: boolean }) {
  const t = useT();
  const { can } = useSession();
  const s = m.summary;
  return (
    <>
      <dl className="stat-row" style={{ marginBottom: 16 }}>
        <Stat label={t('Monthly dues')} value={money(m.monthlyFee, m.currency)} />
        <Stat label={t('Owed')} value={s.owedMonths ? `${money(s.owedAmount, m.currency)} · ${t('{n} months', { n: s.owedMonths })}` : '—'} />
        <Stat label={t('Awaiting verification')} value={s.pendingPayments ? money(s.pendingAmount, m.currency) : '—'} />
        <Stat label={t('Paid through')} value={s.paidThrough ? periodLabel(s.paidThrough) : '—'} />
      </dl>
      {m.status === 'pending' && write ? <ApproveBox m={m} /> : null}
      <div className="split" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <section className="panel panel-pad">
          <h2>{t('Contact and application')}</h2>
          <dl className="small" style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px' }}>
            <dt className="muted">{t('Email')}</dt>
            <dd>{m.user?.email ?? '—'}</dd>
            <dt className="muted">{t('Phone')}</dt>
            <dd>{m.phone ?? m.user?.phone ?? '—'}</dd>
            <dt className="muted">{t('Address')}</dt>
            <dd>{m.address ?? '—'}</dd>
            <dt className="muted">{t('Applied')}</dt>
            <dd>{m.appliedAt ? dateTime(m.appliedAt) : t('Added by staff')}</dd>
            <dt className="muted">{t('Approved')}</dt>
            <dd>{m.approvedAt ? dateTime(m.approvedAt) : '—'}</dd>
            <dt className="muted">{t('Dues start from')}</dt>
            <dd>{m.duesStartPeriod ? periodLabel(m.duesStartPeriod) : '—'}</dd>
          </dl>
          {write ? <TagEditor m={m} /> : null}
          {m.note ? (
            <>
              <h3 style={{ marginTop: 12 }}>{t('Their message')}</h3>
              <p style={{ whiteSpace: 'pre-line' }}>{m.note}</p>
            </>
          ) : null}
        </section>
        {write ? <EditBox key={`${m.tierId}:${m.roleId}:${m.monthlyFee}:${m.adminNote}:${m.regionId}`} m={m} /> : null}
      </div>
      <Payments m={m} />
      <DuesTable m={m} />
      {can('membership', 'delete') ? <DeleteMember m={m} /> : null}
    </>
  );
}

/** Tags change at once, one tap each. */
function TagEditor({ m }: { m: MemberDetail }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const invalidate = useInvalidateMembership();
  const now = m.tags.map((x) => x.id);
  return (
    <div style={{ marginTop: 14 }}>
      <h3 style={{ marginBottom: 6 }}>{t('Tags')}</h3>
      <TagPicker
        label={t('Tags')}
        value={now}
        onChange={async (next) => {
          try {
            await api('/admin/membership/tag-members', { body: { membershipIds: [m.id], add: next.filter((x) => !now.includes(x)), remove: now.filter((x) => !next.includes(x)) } });
            invalidate();
            void qc.invalidateQueries({ queryKey: ['member-tags'] });
          } catch (e) {
            toast(errorText(e), 'error');
          }
        }}
      />
    </div>
  );
}

/** For someone added by mistake. Members who paid cannot be deleted: that would change the accounts. */
function DeleteMember({ m }: { m: MemberDetail }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const qc = useQueryClient();
  return (
    <section className="section" style={{ marginTop: 28 }}>
      <ConfirmButton
        danger
        label={t('Delete member')}
        confirm={t('For a member added by mistake. Their dues, tags and remarks are deleted for good, but their app account stays. A member with payments cannot be deleted; end the membership instead.')}
        onConfirm={async () => {
          try {
            await api(`/admin/membership/members/${m.id}`, { method: 'DELETE' });
            toast(t('Member deleted'));
            router.push('/membership');
            // Not this member's own page: it is gone.
            for (const key of ['members', 'membership-overview', 'dues-sheet', 'member-tags']) void qc.invalidateQueries({ queryKey: [key] });
          } catch (e) {
            toast(errorText(e), 'error');
          }
        }}
      />
    </section>
  );
}

function useAct() {
  const toast = useToast();
  const invalidate = useInvalidateMembership();
  return async (path: string, body: unknown, done: string) => {
    try {
      await api(path, { body });
      toast(done);
      invalidate();
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };
}

function StatusActions({ m, onRecord }: { m: MemberDetail; onRecord: () => void }) {
  const t = useT();
  const act = useAct();
  const base = `/admin/membership/members/${m.id}`;
  return (
    <>
      {['active', 'suspended', 'cancelled'].includes(m.status) ? (
        <button type="button" className="btn btn-primary" onClick={onRecord}>
          {t('Record a payment')}
        </button>
      ) : null}
      {m.status === 'active' && m.summary.owedMonths ? (
        <ConfirmButton label={t('Send dues reminder')} confirm={t('A push notification with the amount owed goes to this member now.')} onConfirm={() => act(`${base}/remind`, {}, t('Reminder sent'))} />
      ) : null}
      {m.status === 'active' ? (
        <ConfirmButton danger label={t('Suspend')} confirm={t('No new monthly dues while suspended. The member is notified.')} withReason={t('Reason (sent to the member)')} onConfirm={(reason) => act(`${base}/status`, { to: 'suspended', reason }, t('Membership suspended'))} />
      ) : null}
      {['suspended', 'cancelled'].includes(m.status) ? (
        <ConfirmButton label={t('Reactivate')} confirm={t('Monthly dues start again from this month. Months owed earlier stay owed.')} onConfirm={() => act(`${base}/status`, { to: 'active' }, t('Membership active again'))} />
      ) : null}
      {['active', 'suspended'].includes(m.status) ? (
        <ConfirmButton danger label={t('End membership')} confirm={t('The member is notified. Unpaid months stay on record.')} withReason={t('Reason (sent to the member)')} onConfirm={(reason) => act(`${base}/status`, { to: 'cancelled', reason }, t('Membership ended'))} />
      ) : null}
    </>
  );
}

function ApproveBox({ m }: { m: MemberDetail }) {
  const t = useT();
  const act = useAct();
  const [tierId, setTierId] = useState(m.tierId);
  const [roleId, setRoleId] = useState(m.roleId ?? '');
  const [fee, setFee] = useState('');
  const [start, setStart] = useState('');
  const feeMinor = fee === '' ? undefined : toMinor(fee);
  return (
    <section className="panel panel-pad" style={{ marginBottom: 16, display: 'grid', gap: 10 }}>
      <h2>{t('Review application')}</h2>
      <div className="filters">
        <TierSelect id="ap-tier" value={tierId} onChange={setTierId} />
        <RoleSelect id="ap-role" value={roleId} onChange={setRoleId} empty={t('No role')} />
        <input className="input" inputMode="decimal" placeholder={t('Monthly dues ({fee})', { fee: toMajorText(m.monthlyFee) })} value={fee} onChange={(e) => setFee(e.target.value)} aria-label={t('Monthly dues')} />
        <input className="input" type="month" value={start} onChange={(e) => setStart(e.target.value)} aria-label={t('Dues start from')} />
      </div>
      <div className="actions">
        <ConfirmButton
          label={t('Approve')}
          disabled={feeMinor === null}
          confirm={t('They become an active member with a member number, and are notified.')}
          onConfirm={() => act(`/admin/membership/members/${m.id}/approve`, { tierId, roleId: roleId || null, monthlyFee: feeMinor ?? undefined, duesStartPeriod: start || undefined }, t('Approved; the member was notified'))}
        />
        <ConfirmButton danger label={t('Reject')} confirm={t('They are told why, and may apply again later.')} withReason={t('Reason (sent to the applicant)')} onConfirm={(reason) => act(`/admin/membership/members/${m.id}/reject`, { reason: reason ?? '' }, t('Application rejected'))} />
      </div>
    </section>
  );
}

function EditBox({ m }: { m: MemberDetail }) {
  const t = useT();
  const [tierId, setTierId] = useState(m.tierId);
  const [roleId, setRoleId] = useState(m.roleId ?? '');
  const [regionId, setRegionId] = useState(m.regionId ?? '');
  const { division } = useSession();
  const [fee, setFee] = useState(toMajorText(m.monthlyFee));
  const [applyToUnpaid, setApply] = useState(false);
  const [phone, setPhone] = useState(m.phone ?? '');
  const [address, setAddress] = useState(m.address ?? '');
  const [adminNote, setNote] = useState(m.adminNote ?? '');
  const feeMinor = toMinor(fee);
  const feeChanged = feeMinor !== null && feeMinor !== m.monthlyFee;
  return (
    <section className="panel panel-pad" style={{ display: 'grid', gap: 10 }}>
      <h2>{t('Membership details')}</h2>
      <div className="field">
        <label htmlFor="ed-tier">{t('Membership type')}</label>
        <TierSelect id="ed-tier" value={tierId} onChange={setTierId} />
      </div>
      <div className="field">
        <label htmlFor="ed-role">{t('Role')}</label>
        <RoleSelect id="ed-role" value={roleId} onChange={setRoleId} empty={t('No role')} />
      </div>
      {division ? null : (
        <div className="field">
          <label htmlFor="ed-region">{t('Division')}</label>
          <DivisionSelect id="ed-region" value={regionId} onChange={setRegionId} empty={t('No division')} />
        </div>
      )}
      <div className="field">
        <label htmlFor="ed-fee">
          {t('Monthly dues')} ({m.currency})
        </label>
        <input id="ed-fee" className="input" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
        {feeChanged ? (
          <label className="check small">
            <input type="checkbox" checked={applyToUnpaid} onChange={(e) => setApply(e.target.checked)} /> {t('Also change months already owed')}
          </label>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor="ed-phone">{t('Phone')}</label>
        <input id="ed-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="ed-address">{t('Address')}</label>
        <input id="ed-address" className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="ed-note">{t('Admin note (only staff see this)')}</label>
        <textarea id="ed-note" className="textarea" value={adminNote} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="actions">
        <SaveButton
          disabled={feeMinor === null}
          run={() =>
            api(`/admin/membership/members/${m.id}`, {
              method: 'PATCH',
              body: {
                tierId,
                roleId: roleId || null,
                regionId: division || regionId === (m.regionId ?? '') ? undefined : regionId || null,
                monthlyFee: feeMinor ?? undefined,
                applyToUnpaid: feeChanged ? applyToUnpaid : undefined,
                phone: phone.trim() || null,
                address: address.trim() || null,
                adminNote: adminNote.trim() || null,
              },
            })
          }
          done={feeChanged ? t('Saved; the member was told about the new dues') : t('Saved')}
        />
      </div>
    </section>
  );
}

function SaveButton({ run, done, disabled }: { run: () => Promise<unknown>; done: string; disabled?: boolean }) {
  const t = useT();
  const toast = useToast();
  const invalidate = useInvalidateMembership();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-primary"
      disabled={busy || disabled}
      onClick={async () => {
        setBusy(true);
        try {
          await run();
          toast(done);
          invalidate();
        } catch (e) {
          toast(errorText(e), 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      {t('Save')}
    </button>
  );
}

function Payments({ m }: { m: MemberDetail }) {
  const t = useT();
  if (!m.payments.length) return null;
  return (
    <section className="section">
      <h2>{t('Payments')}</h2>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t('Paid on')}</th>
              <th>{t('Months')}</th>
              <th style={{ textAlign: 'right' }}>{t('Amount')}</th>
              <th>{t('Method')}</th>
              <th>{t('Transaction ID')}</th>
              <th>{t('Status')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {m.payments.map((p) => {
              const expected = p.periods.reduce((n, per) => n + (m.dues.find((d) => d.period === per)?.amount ?? 0), 0);
              return (
                <tr key={p.id}>
                  <td className="num">{date(p.paidOn)}</td>
                  <td className="small">{p.periods.map((x) => periodLabel(x)).join(', ')}</td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {money(p.amount, p.currency)}
                  </td>
                  <td>
                    {METHOD_NAMES[p.method]}
                    {p.payerAccount ? <div className="muted small">{p.payerAccount}</div> : null}
                  </td>
                  <td className="num">{p.transactionId ?? '—'}</td>
                  <td>
                    <Badge value={p.status} />
                    {p.recordedByAdmin ? <div className="muted small">{t('Recorded by staff')}</div> : null}
                    {p.reviewNote ? <div className="muted small">{p.reviewNote}</div> : null}
                    {p.note ? <div className="muted small">“{p.note}”</div> : null}
                  </td>
                  <td>
                    {p.status === 'submitted' ? <ReviewButtons p={{ ...p, expectedAmount: expected }} /> : <ReceiptButton id={p.id} receiptNo={p.receiptNo} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DuesTable({ m }: { m: MemberDetail }) {
  const t = useT();
  const act = useAct();
  const { can } = useSession();
  if (!m.dues.length) return null;
  return (
    <section className="section">
      <h2>{t('Monthly dues')}</h2>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t('Month')}</th>
              <th style={{ textAlign: 'right' }}>{t('Amount')}</th>
              <th>{t('Status')}</th>
              <th>{t('Paid')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {m.dues.map((d) => (
              <tr key={d.id}>
                <td>{periodLabel(d.period)}</td>
                <td className="num" style={{ textAlign: 'right' }}>
                  {money(d.amount, d.currency)}
                </td>
                <td>
                  <Badge value={d.status} />
                  {d.waivedReason ? <div className="muted small">{d.waivedReason}</div> : null}
                </td>
                <td className="num">{d.paidAt ? date(d.paidAt) : '—'}</td>
                <td>
                  {can('membership', 'write') && d.status === 'due' ? (
                    <ConfirmButton small label={t('Waive')} confirm={t('This month will not be owed. Use for hardship or months the committee forgives.')} withReason={t('Reason')} onConfirm={(reason) => act(`/admin/membership/members/${m.id}/dues/${d.period}/waive`, { reason: reason ?? 'Waived' }, t('Month waived'))} />
                  ) : null}
                  {can('membership', 'write') && d.status === 'waived' ? (
                    <ConfirmButton small label={t('Undo waiver')} confirm={t('The month is owed again.')} onConfirm={() => act(`/admin/membership/members/${m.id}/dues/${d.period}/unwaive`, {}, t('Month owed again'))} />
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
