'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, download } from '@/lib/api';
import { money } from '@/lib/format';
import { METHOD_NAMES, PAYMENT_METHODS, addMonths, nameOf, periodLabel, toMajorText, toMinor, type Dues, type Options, type PaymentMethod, type PaymentRow } from '@/lib/membership';
import { useT } from './locale';
import { errorText, useSession, useToast } from './providers';
import { ConfirmButton, Dialog } from './ui';

export function useMembershipOptions() {
  return useQuery({ queryKey: ['membership-options'], queryFn: () => api<Options>('/membership/options'), staleTime: 60_000 });
}

/** Everything that changes when a member, payment or dues month changes. */
export function useInvalidateMembership() {
  const qc = useQueryClient();
  return () => {
    for (const key of ['members', 'member', 'member-payments', 'membership-overview', 'dues-sheet']) qc.invalidateQueries({ queryKey: [key] });
  };
}

export function TierSelect({ id, value, onChange, allowAny, label }: { id: string; value: string; onChange: (v: string) => void; allowAny?: string; label?: string }) {
  const o = useMembershipOptions();
  const t = useT();
  return (
    <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label ?? t('Membership type')}>
      {allowAny !== undefined ? <option value="">{allowAny}</option> : null}
      {o.data?.tiers.map((x) => (
        <option key={x.id} value={x.id}>
          {nameOf(x.name)} · {money(x.monthlyFee, x.currency)}/{t('month')}
        </option>
      ))}
    </select>
  );
}

export function RoleSelect({ id, value, onChange, empty, label }: { id: string; value: string; onChange: (v: string) => void; empty: string; label?: string }) {
  const o = useMembershipOptions();
  const t = useT();
  return (
    <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label ?? t('Role')}>
      <option value="">{empty}</option>
      {o.data?.roles.map((x) => (
        <option key={x.id} value={x.id}>
          {nameOf(x.name)}
        </option>
      ))}
    </select>
  );
}

export function ReceiptButton({ id, receiptNo }: { id: string; receiptNo: string | null }) {
  const toast = useToast();
  const t = useT();
  if (!receiptNo) return null;
  return (
    <button type="button" className="btn btn-sm btn-ghost" onClick={() => download(`/admin/membership/payments/${id}/receipt`, `${receiptNo}.pdf`).catch((e) => toast(errorText(e), 'error'))}>
      {t('Receipt')}
    </button>
  );
}

/** Verify or reject a payment the member reported. */
export function ReviewButtons({ p }: { p: Pick<PaymentRow, 'id' | 'amount' | 'currency' | 'expectedAmount' | 'transactionId' | 'method'> }) {
  const toast = useToast();
  const t = useT();
  const { can } = useSession();
  const invalidate = useInvalidateMembership();
  if (!can('membership', 'write')) return null;
  const off = p.amount !== p.expectedAmount;
  return (
    <div className="actions">
      <ConfirmButton
        small
        label={t('Verify')}
        confirm={
          off
            ? t('Paid {paid} but the months add up to {expected}. Verify only if you accept the difference.', { paid: money(p.amount, p.currency), expected: money(p.expectedAmount, p.currency) })
            : t('Check {method} transaction {trx} in your statement first. The months are marked paid and the member gets a receipt.', { method: METHOD_NAMES[p.method], trx: p.transactionId ?? '—' })
        }
        onConfirm={async () => {
          try {
            await api(`/admin/membership/payments/${p.id}/verify`, { body: {} });
            toast(t('Payment verified; the member was notified'));
            invalidate();
          } catch (e) {
            toast(errorText(e), 'error');
          }
        }}
      />
      <ConfirmButton
        small
        danger
        label={t('Reject')}
        confirm={t('The member is told why and can send a corrected payment.')}
        withReason={t('Reason (sent to the member)')}
        onConfirm={async (reason) => {
          if (!reason || reason.trim().length < 2) {
            toast(t('Write a reason'), 'error');
            return;
          }
          try {
            await api(`/admin/membership/payments/${p.id}/reject`, { body: { reason } });
            toast(t('Payment rejected; the member was notified'));
            invalidate();
          } catch (e) {
            toast(errorText(e), 'error');
          }
        }}
      />
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

/** Record money an admin received (cash, bank): verified at once. */
export function RecordPaymentDialog({ memberId, fee, currency, dues, current, onClose }: { memberId: string; fee: number; currency: string; dues: Dues[]; current: string; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const invalidate = useInvalidateMembership();
  const owed = dues.filter((d) => d.status === 'due').map((d) => d.period).sort();
  const ahead = [1, 2, 3, 4, 5, 6].map((n) => addMonths(current, n)).filter((p) => !dues.some((d) => d.period === p));
  const choices = [...owed, ...ahead];
  const [periods, setPeriods] = useState<string[]>(owed.slice(0, 1));
  const amountOf = (ps: string[]) => ps.reduce((n, p) => n + (dues.find((d) => d.period === p)?.amount ?? fee), 0);
  const [amount, setAmount] = useState(toMajorText(amountOf(owed.slice(0, 1))));
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [trx, setTrx] = useState('');
  const [payer, setPayer] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const toggle = (p: string) => {
    const next = periods.includes(p) ? periods.filter((x) => x !== p) : [...periods, p].sort();
    setPeriods(next);
    setAmount(toMajorText(amountOf(next)));
  };
  const minor = toMinor(amount);
  const needsTrx = !['cash', 'other'].includes(method);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('Record a payment')} description={t('For money you received yourself (cash, bank). It is verified at once and the member gets a receipt.')} wide>
      <div className="grid-form">
        <fieldset className="field span-all">
          <legend>{t('Months paid')}</legend>
          {choices.length ? (
            <div className="filters">
              {choices.map((p) => (
                <label key={p} className="check">
                  <input type="checkbox" checked={periods.includes(p)} onChange={() => toggle(p)} /> {periodLabel(p)}
                  {owed.includes(p) ? '' : ` (${t('advance')})`}
                </label>
              ))}
            </div>
          ) : (
            <p className="small muted">{t('Nothing is owed.')}</p>
          )}
        </fieldset>
        <div className="field">
          <label htmlFor="rp-amount">
            {t('Amount')} ({currency})
          </label>
          <input id="rp-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {minor !== null && minor !== amountOf(periods) ? <p className="help">{t('The months add up to {expected}.', { expected: money(amountOf(periods), currency) })}</p> : null}
        </div>
        <div className="field">
          <label htmlFor="rp-method">{t('Method')}</label>
          <select id="rp-method" className="select" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {METHOD_NAMES[m]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rp-trx">
            {t('Transaction ID')}
            {needsTrx ? ' *' : ''}
          </label>
          <input id="rp-trx" className="input" value={trx} onChange={(e) => setTrx(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rp-payer">{t('Paid from (number or account)')}</label>
          <input id="rp-payer" className="input" value={payer} onChange={(e) => setPayer(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rp-date">{t('Paid on')}</label>
          <input id="rp-date" type="date" className="input" value={paidOn} max={today()} onChange={(e) => setPaidOn(e.target.value)} />
        </div>
        <div className="field span-all">
          <label htmlFor="rp-note">{t('Note')}</label>
          <input id="rp-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <div className="actions" style={{ marginTop: 14 }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !periods.length || minor === null || minor <= 0 || (needsTrx && trx.trim().length < 4)}
          onClick={async () => {
            setBusy(true);
            try {
              await api(`/admin/membership/members/${memberId}/payments`, {
                body: { amount: minor, method, transactionId: trx.trim() || undefined, payerAccount: payer.trim() || undefined, paidOn, periods, note: note.trim() || undefined },
              });
              toast(t('Payment recorded'));
              invalidate();
              onClose();
            } catch (e) {
              toast(errorText(e), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('Record payment')}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          {t('Cancel')}
        </button>
      </div>
    </Dialog>
  );
}
