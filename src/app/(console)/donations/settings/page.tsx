'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { PaymentAccountsEditor, cleanAccounts, type Account } from '@/components/payment-accounts';
import { errorText, useSession, useToast } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import type { PaymentMethod } from '@/lib/membership';

/** Donors send money by wallet or bank and give the transaction ID; there is no cash option in the apps. */
const DONATION_METHODS: PaymentMethod[] = ['bkash', 'nagad', 'rocket', 'upay', 'bank', 'other'];
const KEY = 'donations.paymentAccounts';

export default function DonationAccountsPage() {
  return (
    <Gate module="settings">
      <DonationAccounts />
    </Gate>
  );
}

function DonationAccounts() {
  const t = useT();
  const s = useQuery({ queryKey: ['settings'], queryFn: () => api<Record<string, unknown>>('/admin/settings') });
  return (
    <>
      <PageHeader
        title={t('Donation accounts')}
        intro={t('Where donors send money. The apps show these on the donate screen; donors pay, then enter the transaction ID, and a moderator checks it against your statement. Leave empty to use the membership accounts.')}
      />
      <ErrorBox error={s.error} />
      {!s.data ? <Loading /> : <Form key={JSON.stringify(s.data[KEY])} initial={(s.data[KEY] as Account[] | undefined) ?? []} />}
    </>
  );
}

function Form({ initial }: { initial: Account[] }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const write = can('settings', 'write');
  const [accounts, setAccounts] = useState<Account[]>(initial);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api(`/admin/settings/${KEY}`, { method: 'PUT', body: { value: cleanAccounts(accounts) } });
      toast(t('Saved'));
      void qc.invalidateQueries({ queryKey: ['settings'] });
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <h2>{t('Where donors pay')}</h2>
        <PaymentAccountsEditor accounts={accounts} onChange={setAccounts} write={write} methods={DONATION_METHODS} />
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
