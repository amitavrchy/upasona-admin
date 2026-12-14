'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { errorText, useSession, useToast } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { METHOD_NAMES, PAYMENT_METHODS, type PaymentMethod } from '@/lib/membership';

type Account = { method: PaymentMethod; label: string; account: string; accountType?: string; instructions?: { bn: string; en?: string; hi?: string } };
type Values = {
  'membership.applicationsOpen': boolean;
  'membership.timezone': string;
  'membership.dueDay': number;
  'membership.reminderDays': number[];
  'membership.maxAdvanceMonths': number;
  'membership.paymentAccounts': Account[];
};

export default function MembershipSettingsPage() {
  return (
    <Gate module="settings">
      <MembershipSettings />
    </Gate>
  );
}

function MembershipSettings() {
  const t = useT();
  const s = useQuery({ queryKey: ['settings'], queryFn: () => api<Record<string, unknown>>('/admin/settings') });
  return (
    <>
      <PageHeader title={t('Membership settings')} intro={t('Where members send their dues, when dues are due and on which days reminders are pushed.')} />
      <ErrorBox error={s.error} />
      {!s.data ? <Loading /> : <Form key={JSON.stringify(s.data)} initial={s.data as unknown as Values} />}
    </>
  );
}

const DAYS = Array.from({ length: 28 }, (_, i) => i + 1);
const blank = (): Account => ({ method: 'bkash', label: '', account: '', accountType: 'Personal', instructions: { bn: '' } });

function Form({ initial }: { initial: Values }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [open, setOpen] = useState(initial['membership.applicationsOpen']);
  const [dueDay, setDueDay] = useState(initial['membership.dueDay']);
  const [days, setDays] = useState<number[]>(initial['membership.reminderDays']);
  const [ahead, setAhead] = useState(initial['membership.maxAdvanceMonths']);
  const [tz, setTz] = useState(initial['membership.timezone']);
  const [accounts, setAccounts] = useState<Account[]>(initial['membership.paymentAccounts'] ?? []);
  const [busy, setBusy] = useState(false);
  const write = can('settings', 'write');
  const setAccount = (i: number, patch: Partial<Account>) => setAccounts(accounts.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const save = async () => {
    setBusy(true);
    try {
      const clean = accounts
        .filter((a) => a.label.trim() && (a.account.trim() || a.method === 'cash'))
        .map((a) => ({ ...a, label: a.label.trim(), account: a.account.trim(), accountType: a.accountType?.trim() || undefined, instructions: a.instructions?.bn.trim() ? { ...a.instructions, bn: a.instructions.bn.trim() } : undefined }));
      const values: Values = {
        'membership.applicationsOpen': open,
        'membership.timezone': tz,
        'membership.dueDay': dueDay,
        'membership.reminderDays': [...days].sort((a, b) => a - b),
        'membership.maxAdvanceMonths': ahead,
        'membership.paymentAccounts': clean,
      };
      for (const [k, v] of Object.entries(values)) {
        if (JSON.stringify(v) !== JSON.stringify(initial[k as keyof Values])) await api(`/admin/settings/${k}`, { method: 'PUT', body: { value: v } });
      }
      toast(t('Saved'));
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: ['membership-options'] });
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <h2>{t('Applications and dues')}</h2>
        <label className="check">
          <input type="checkbox" checked={open} disabled={!write} onChange={(e) => setOpen(e.target.checked)} /> {t('People can apply for membership from the apps')}
        </label>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="ms-due">{t('Dues are due by day')}</label>
            <select id="ms-due" className="select" value={dueDay} disabled={!write} onChange={(e) => setDueDay(Number(e.target.value))}>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <p className="help">{t('Shown to members as the last day to pay each month.')}</p>
          </div>
          <div className="field">
            <label htmlFor="ms-ahead">{t('Months members may pay ahead')}</label>
            <input id="ms-ahead" type="number" min={0} max={24} className="input" value={ahead} disabled={!write} onChange={(e) => setAhead(Math.max(0, Math.min(24, Number(e.target.value) || 0)))} />
          </div>
          <div className="field">
            <label htmlFor="ms-tz">{t('Time zone')}</label>
            <input id="ms-tz" className="input" value={tz} disabled={!write} onChange={(e) => setTz(e.target.value)} />
            <p className="help">{t('Months and reminder days are counted in this time zone.')}</p>
          </div>
        </div>
        <fieldset className="field">
          <legend>{t('Reminder days')}</legend>
          <p className="help">{t('On these days of the month, every active member who owes dues gets a push reminder (at about 10 am).')}</p>
          <div className="filters">
            {DAYS.map((d) => (
              <label key={d} className="check" style={{ minWidth: 44 }}>
                <input type="checkbox" disabled={!write} checked={days.includes(d)} onChange={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} /> {d}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <h2>{t('Where members pay')}</h2>
        <p className="help">{t('Shown on the pay screen in the apps. Members pay here, then enter the transaction ID.')}</p>
        {accounts.map((a, i) => (
          <fieldset key={i} className="fieldset" style={{ display: 'grid', gap: 8 }}>
            <div className="grid-form">
              <div className="field">
                <label htmlFor={`pa-m-${i}`}>{t('Method')}</label>
                <select id={`pa-m-${i}`} className="select" value={a.method} disabled={!write} onChange={(e) => setAccount(i, { method: e.target.value as PaymentMethod })}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {METHOD_NAMES[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor={`pa-l-${i}`}>{t('Label')}</label>
                <input id={`pa-l-${i}`} className="input" placeholder="bKash (Temple fund)" value={a.label} disabled={!write} onChange={(e) => setAccount(i, { label: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`pa-a-${i}`}>{t('Number or account')}</label>
                <input id={`pa-a-${i}`} className="input" placeholder="01XXXXXXXXX" value={a.account} disabled={!write} onChange={(e) => setAccount(i, { account: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`pa-t-${i}`}>{t('Account type')}</label>
                <input id={`pa-t-${i}`} className="input" placeholder={t('Personal, Merchant, Agent…')} value={a.accountType ?? ''} disabled={!write} onChange={(e) => setAccount(i, { accountType: e.target.value })} />
              </div>
              <div className="field span-all">
                <label htmlFor={`pa-i-${i}`}>{t('Instructions (Bangla)')}</label>
                <input id={`pa-i-${i}`} className="input" placeholder="Send Money করুন, রেফারেন্সে সদস্য নম্বর লিখুন" value={a.instructions?.bn ?? ''} disabled={!write} onChange={(e) => setAccount(i, { instructions: { ...a.instructions, bn: e.target.value } })} />
              </div>
              <div className="field span-all">
                <label htmlFor={`pa-ie-${i}`}>{t('Instructions (English)')}</label>
                <input id={`pa-ie-${i}`} className="input" value={a.instructions?.en ?? ''} disabled={!write} onChange={(e) => setAccount(i, { instructions: { bn: a.instructions?.bn ?? '', ...a.instructions, en: e.target.value } })} />
              </div>
            </div>
            {write ? (
              <div className="actions">
                <button type="button" className="btn btn-sm btn-danger" onClick={() => setAccounts(accounts.filter((_, j) => j !== i))}>
                  {t('Remove')}
                </button>
              </div>
            ) : null}
          </fieldset>
        ))}
        {write && accounts.length < 10 ? (
          <button type="button" className="btn" style={{ justifySelf: 'start' }} onClick={() => setAccounts([...accounts, blank()])}>
            {t('Add a payment account')}
          </button>
        ) : null}
      </section>

      {write ? (
        <div className="actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
            {busy ? t('Working…') : t('Save')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
