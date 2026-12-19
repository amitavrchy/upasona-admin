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
  'membership.reminderOffsets': number[];
  'membership.signupTierCode': string | null;
  'membership.maxAdvanceMonths': number;
  'membership.paymentAccounts': Account[];
  'premium.graceDays': number;
  'premium.features': string[];
  'premium.packages': number[];
};

/** Features that can be premium-only, as the server names them. */
const PREMIUM_FEATURES: [string, string][] = [
  ['panjika', 'Panjika'],
  ['temples', 'Temples (Mondir)'],
  ['chatbot', 'Ask (Jiggasa)'],
  ['sanskrit', 'Sanskrit and Hindi lessons'],
  ['audio', 'Bhajans'],
  ['videos', 'Videos and sadhay class recordings'],
  ['library', 'Library'],
  ['scripture', 'Scripture'],
  ['quiz', 'Quiz'],
  ['names', 'Baby names'],
  ['kids', 'Kids corner'],
  ['pandits', 'Purohit booking'],
];
const OFFSETS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 14];
const PACKAGES = [1, 2, 3, 6, 12, 24];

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
      <PageHeader title={t('Membership and premium settings')} intro={t('Where members send their dues, when dues are due, when reminders are pushed, and what premium members get.')} />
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
  const [offsets, setOffsets] = useState<number[]>(initial['membership.reminderOffsets'] ?? [5, 2, 0]);
  const [signupTier, setSignupTier] = useState<string>(initial['membership.signupTierCode'] ?? '');
  const [grace, setGrace] = useState(initial['premium.graceDays'] ?? 15);
  const [features, setFeatures] = useState<string[]>(initial['premium.features'] ?? []);
  const [packages, setPackages] = useState<number[]>(initial['premium.packages'] ?? [1, 3, 6, 12]);
  const tiers = useQuery({ queryKey: ['membership-tiers-all'], queryFn: () => api<{ items: { id: string; code: string; name: Record<string, string> }[] }>('/admin/membership/tiers?limit=100') });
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
        'membership.reminderOffsets': [...offsets].sort((a, b) => b - a),
        'membership.signupTierCode': signupTier || null,
        'membership.maxAdvanceMonths': ahead,
        'membership.paymentAccounts': clean,
        'premium.graceDays': grace,
        'premium.features': features,
        'premium.packages': packages.length ? [...packages].sort((a, b) => a - b) : [1],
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
          <legend>{t('Reminders before the due day')}</legend>
          <p className="help">{t('Every active member who still owes gets a push reminder this many days before the due day (at about 10 am). 0 = on the due day.')}</p>
          <div className="filters">
            {OFFSETS.map((d) => (
              <label key={d} className="check" style={{ minWidth: 92 }}>
                <input type="checkbox" disabled={!write} checked={offsets.includes(d)} onChange={() => setOffsets(offsets.includes(d) ? offsets.filter((x) => x !== d) : [...offsets, d])} />{' '}
                {d === 0 ? t('On the day') : `${d} ${t('days before')}`}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="ms-signup">{t('Everyone who signs up joins as')}</label>
          <select id="ms-signup" className="select" value={signupTier} disabled={!write} onChange={(e) => setSignupTier(e.target.value)}>
            <option value="">{t('Nobody (people apply or are added)')}</option>
            {(tiers.data?.items ?? []).map((tier) => (
              <option key={tier.id} value={tier.code}>
                {tier.name?.en ?? tier.name?.bn ?? tier.code} ({tier.code})
              </option>
            ))}
          </select>
          <p className="help">{t('New app users become active members of this type at once, with its monthly fee (e.g. Sodosso). Organisational and follower members are added by you, with their own fee.')}</p>
        </div>
      </section>

      <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <h2>{t('Premium')}</h2>
        <p className="help">
          {t('Premium follows the dues: an active member has premium while no month is unpaid past its due day plus the grace days. Paying (and you verifying the transaction ID) turns it on; staff always have it.')}
        </p>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="pr-grace">{t('Grace days after the due day')}</label>
            <input id="pr-grace" type="number" min={0} max={90} className="input" value={grace} disabled={!write} onChange={(e) => setGrace(Math.max(0, Math.min(90, Number(e.target.value) || 0)))} />
            <p className="help">{t('New members get this many days from joining, too.')}</p>
          </div>
        </div>
        <fieldset className="field">
          <legend>{t('Premium-only features')}</legend>
          <p className="help">{t('People without premium see what these include and a button to get premium.')}</p>
          <div className="filters">
            {PREMIUM_FEATURES.map(([key, label]) => (
              <label key={key} className="check" style={{ minWidth: 220 }}>
                <input type="checkbox" disabled={!write} checked={features.includes(key)} onChange={() => setFeatures(features.includes(key) ? features.filter((x) => x !== key) : [...features, key])} /> {t(label)}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="field">
          <legend>{t('Packages offered')}</legend>
          <p className="help">{t('Months of dues paid at once, shown as packages on the premium screen.')}</p>
          <div className="filters">
            {PACKAGES.map((m) => (
              <label key={m} className="check" style={{ minWidth: 92 }}>
                <input type="checkbox" disabled={!write} checked={packages.includes(m)} onChange={() => setPackages(packages.includes(m) ? packages.filter((x) => x !== m) : [...packages, m])} /> {m} {t(m === 1 ? 'month' : 'months')}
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
