'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EntryDialog, EntryTable, useFundOptions } from '@/components/funds';
import { useT } from '@/components/locale';
import { errorText, useSession, useToast } from '@/components/providers';
import { DivisionSelect } from '@/components/songothon';
import { OffsetPager } from '@/components/tools';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api, download } from '@/lib/api';
import { todayIso } from '@/lib/dates';
import { FUND_LABEL, type FundEntry } from '@/lib/songothon';

const LIMIT = 50;

export default function CashBookPage() {
  return (
    <Gate module="funds">
      <CashBook />
    </Gate>
  );
}

function CashBook() {
  const t = useT();
  const toast = useToast();
  const { can } = useSession();
  const o = useFundOptions();
  const [f, setFilters] = useState({ kind: '', category: '', regionId: '', from: '', to: '', q: '' });
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const setF = (p: Partial<typeof f>) => {
    setFilters({ ...f, ...p });
    setOffset(0);
  };
  const list = useQuery({ queryKey: ['fund-entries', f, offset], queryFn: () => api<FundEntry[]>('/admin/funds/entries', { query: { ...f, limit: LIMIT, offset } }) });
  const categories = [...(f.kind === 'expense' ? [] : (o.data?.incomeCategories ?? [])), ...(f.kind === 'income' ? [] : (o.data?.expenseCategories ?? []))];
  return (
    <>
      <PageHeader
        title={t('Cash book')}
        intro={t('Costs and other income, line by line. Monthly dues, donations and programme contributions are not listed here; they are counted from their own pages.')}
        actions={
          <>
            {can('funds', 'write') ? (
              <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
                {t('New entry')}
              </button>
            ) : null}
            <button type="button" className="btn" onClick={() => download('/admin/funds/entries/export', `cash-book-${todayIso()}.csv`, f).catch((e) => toast(errorText(e), 'error'))}>
              {t('Download CSV')}
            </button>
          </>
        }
      />
      <div className="filters">
        <input className="input" type="search" placeholder={t('What for, who, or voucher no.')} value={f.q} onChange={(e) => setF({ q: e.target.value })} aria-label={t('Search')} />
        <select className="select" value={f.kind} onChange={(e) => setF({ kind: e.target.value, category: '' })} aria-label={t('Kind')}>
          <option value="">{t('Income and expense')}</option>
          <option value="income">{t('Income')}</option>
          <option value="expense">{t('Expense')}</option>
        </select>
        <select className="select" value={f.category} onChange={(e) => setF({ category: e.target.value })} aria-label={t('Account head')}>
          <option value="">{t('Any head')}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {t(FUND_LABEL[c] ?? c)}
            </option>
          ))}
        </select>
        <DivisionSelect value={f.regionId} onChange={(regionId) => setF({ regionId })} />
        <label className="check">
          {t('From')} <input type="date" className="input" value={f.from} onChange={(e) => setF({ from: e.target.value })} />
        </label>
        <label className="check">
          {t('To')} <input type="date" className="input" value={f.to} onChange={(e) => setF({ to: e.target.value })} />
        </label>
      </div>
      <ErrorBox error={list.error} />
      {!list.data ? (
        list.error ? null : <Loading />
      ) : (
        <>
          <EntryTable rows={list.data} empty={t('No entries match.')} />
          <OffsetPager offset={offset} limit={LIMIT} count={list.data.length} onChange={setOffset} />
        </>
      )}
      {adding ? <EntryDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}
