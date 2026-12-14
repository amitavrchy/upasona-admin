'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { errorText, useSession, useToast } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { PAYMENT_METHODS } from '@/lib/membership';
import { PaymentAccountsEditor, cleanAccounts, type Account } from '@/components/payment-accounts';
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
  const save = async () => {
    setBusy(true);
    try {
      const clean = cleanAccounts(accounts);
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
        <PaymentAccountsEditor accounts={accounts} onChange={setAccounts} write={write} methods={PAYMENT_METHODS} />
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
