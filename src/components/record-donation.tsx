'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { todayIso } from '@/lib/dates';
import { METHOD_NAMES, PAYMENT_METHODS, nameOf, toMinor, type MemberRow, type PaymentMethod } from '@/lib/membership';
import { CURRENCIES, useFundOptions, useInvalidateFunds } from './funds';
import { useT } from './locale';
import { errorText, useSession, useToast } from './providers';
import { RefSelect } from './ref-select';
import { DivisionSelect, MemberPicker } from './songothon';
import { Dialog } from './ui';

/** Enter a donation staff received themselves, with the donor's details. It counts at once. */
export function RecordDonationDialog({ campaignId: preset, onClose }: { campaignId?: string | null; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const refreshFunds = useInvalidateFunds();
  const { can, division } = useSession();
  const [campaignId, setCampaignId] = useState<string | null>(preset ?? null);
  const [who, setWho] = useState<'member' | 'other' | 'anonymous'>(can('membership') ? 'member' : 'other');
  const [member, setMember] = useState<MemberRow | null>(null);
  const [v, setV] = useState({ amount: '', currency: 'BDT', method: 'cash' as PaymentMethod, trx: '', payer: '', paidOn: todayIso(), name: '', email: '', phone: '', regionId: '', message: '' });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const amount = toMinor(v.amount);
  const needsTrx = !['cash', 'other'].includes(v.method);
  const donorOk = who === 'anonymous' || (who === 'member' ? !!member : v.name.trim().length >= 2);
  const save = async () => {
    setBusy(true);
    try {
      const d = await api<{ receiptNo: string | null }>('/admin/donations/record', {
        body: {
          campaignId,
          amount,
          currency: v.currency,
          method: v.method,
          transactionId: v.trx.trim() || undefined,
          payerAccount: v.payer.trim() || undefined,
          paidOn: v.paidOn,
          membershipId: who === 'member' ? member?.id : undefined,
          donorName: who === 'other' ? v.name.trim() : undefined,
          donorEmail: who === 'other' ? v.email.trim() || undefined : undefined,
          donorPhone: who === 'other' ? v.phone.trim() || undefined : undefined,
          regionId: v.regionId || undefined,
          anonymous: who === 'anonymous',
          message: v.message.trim() || undefined,
        },
      });
      toast(t('Donation recorded: receipt {receipt}', { receipt: d.receiptNo ?? '—' }));
      void qc.invalidateQueries({ queryKey: ['donations'] });
      void qc.invalidateQueries({ queryKey: ['donation-report'] });
      refreshFunds();
      onClose();
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t('Record a donation')} description={t('For money you received yourself, in cash or straight to the account. It counts at once and gets a receipt number.')}>
      <div className="grid-form">
        <div className="field span-all">
          <label htmlFor="rd-campaign">{t('Campaign')} *</label>
          {can('donations') ? <RefSelect id="rd-campaign" resource="donations/campaigns" value={campaignId} onChange={setCampaignId} /> : <CampaignSelect id="rd-campaign" value={campaignId} onChange={setCampaignId} />}
        </div>
        <div className="field">
          <label htmlFor="rd-amount">{t('Amount')} *</label>
          <div className="actions" style={{ flexWrap: 'nowrap' }}>
            <input id="rd-amount" className="input" inputMode="decimal" value={v.amount} onChange={(e) => set({ amount: e.target.value })} />
            <select className="select" style={{ width: 'auto' }} value={v.currency} onChange={(e) => set({ currency: e.target.value })} aria-label={t('Currency')}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="rd-date">{t('Paid on')} *</label>
          <input id="rd-date" type="date" className="input" max={todayIso()} value={v.paidOn} onChange={(e) => set({ paidOn: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="rd-method">{t('Method')}</label>
          <select id="rd-method" className="select" value={v.method} onChange={(e) => set({ method: e.target.value as PaymentMethod })}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {METHOD_NAMES[m]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rd-trx">
            {t('Transaction ID')}
            {needsTrx ? ' *' : ''}
          </label>
          <input id="rd-trx" className="input" value={v.trx} onChange={(e) => set({ trx: e.target.value })} />
        </div>
        <div className="field span-all">
          <span className="label">{t('Donor')}</span>
          <div className="actions" role="radiogroup" aria-label={t('Donor')}>
            {(
              [
                ['member', 'A member'],
                ['other', 'Someone else'],
                ['anonymous', 'Anonymous'],
              ] as const
            )
              .filter(([k]) => k !== 'member' || can('membership'))
              .map(([k, label]) => (
                <label key={k} className="check">
                  <input type="radio" name="rd-who" checked={who === k} onChange={() => setWho(k)} /> {t(label)}
                </label>
              ))}
          </div>
        </div>
        {who === 'member' ? (
          <div className="field span-all">
            <label htmlFor="rd-member">{t('Member')} *</label>
            {member ? (
              <div className="actions">
                <strong>{member.fullName}</strong> <span className="muted">{member.memberNo}</span>
                <button type="button" className="btn btn-sm" onClick={() => setMember(null)}>
                  {t('Change')}
                </button>
              </div>
            ) : (
              <MemberPicker id="rd-member" activeOnly={false} onPick={setMember} />
            )}
          </div>
        ) : null}
        {who === 'other' ? (
          <>
            <div className="field">
              <label htmlFor="rd-name">{t('Name')} *</label>
              <input id="rd-name" className="input" maxLength={120} value={v.name} onChange={(e) => set({ name: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="rd-phone">{t('Phone')}</label>
              <input id="rd-phone" type="tel" className="input" value={v.phone} onChange={(e) => set({ phone: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="rd-email">{t('Email')}</label>
              <input id="rd-email" type="email" className="input" value={v.email} onChange={(e) => set({ email: e.target.value })} />
            </div>
          </>
        ) : null}
        <div className="field">
          <label htmlFor="rd-payer">{t('Paid from (number or account)')}</label>
          <input id="rd-payer" className="input" maxLength={60} value={v.payer} onChange={(e) => set({ payer: e.target.value })} />
        </div>
        {division ? null : (
          <div className="field">
            <label htmlFor="rd-region">{t('Collected by')}</label>
            <DivisionSelect id="rd-region" value={v.regionId} onChange={(regionId) => set({ regionId })} empty={t('Same as the campaign')} />
          </div>
        )}
        <div className="field span-all">
          <label htmlFor="rd-note">{t('Note (optional)')}</label>
          <input id="rd-note" className="input" maxLength={500} value={v.message} onChange={(e) => set({ message: e.target.value })} />
        </div>
      </div>
      <div className="actions" style={{ marginTop: 14 }}>
        <button type="button" className="btn btn-primary" disabled={busy || !campaignId || !amount || !v.paidOn || !donorOk || (needsTrx && v.trx.trim().length < 4)} onClick={save}>
          {t('Record donation')}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          {t('Cancel')}
        </button>
      </div>
    </Dialog>
  );
}

/** For staff who handle payments but not the campaigns themselves. */
function CampaignSelect({ id, value, onChange }: { id: string; value: string | null; onChange: (v: string | null) => void }) {
  const t = useT();
  const o = useFundOptions();
  return (
    <select id={id} className="select" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{t('Choose…')}</option>
      {o.data?.campaigns.map((c) => (
        <option key={c.id} value={c.id}>
          {nameOf(c.title)}
        </option>
      ))}
    </select>
  );
}
