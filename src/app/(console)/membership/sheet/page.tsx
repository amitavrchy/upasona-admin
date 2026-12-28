'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Bars, ChartCard } from '@/components/charts';
import { useT } from '@/components/locale';
import { useMembershipOptions } from '@/components/membership';
import { errorText, useToast } from '@/components/providers';
import { DivisionSelect } from '@/components/songothon';
import { Badge, ErrorBox, Gate, Loading, PageHeader, Stat, Tabs } from '@/components/ui';
import { api, download } from '@/lib/api';
import { date, money, number, type Localized } from '@/lib/format';
import { METHOD_NAMES, addMonths, nameOf, periodLabel, type PaymentMethod } from '@/lib/membership';

type SheetRow = {
  membershipId: string;
  memberNo: string | null;
  fullName: string;
  phone: string | null;
  memberStatus: string;
  tierName: Localized;
  roleName: Localized | null;
  amount: number | null;
  currency: string;
  status: 'due' | 'paid' | 'waived' | 'none';
  paidAt: string | null;
  receiptNo: string | null;
  method: PaymentMethod | null;
  transactionId: string | null;
};
type Collection = { month: string; method: PaymentMethod; currency: string; count: number; amount: number };

export default function DuesSheetPage() {
  return (
    <Gate module="membership">
      <DuesSheet />
    </Gate>
  );
}

function DuesSheet() {
  const t = useT();
  const [tab, setTab] = useState<'sheet' | 'collections'>('sheet');
  const [regionId, setRegionId] = useState('');
  return (
    <>
      <PageHeader title={t('Monthly dues sheet')} intro={t('Who has paid for a month and who still owes, and what was collected each month. Download the sheet as CSV for the committee.')} />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'sheet', label: t('Month sheet') },
          { value: 'collections', label: t('Collections') },
        ]}
      />
      <div className="filters">
        <DivisionSelect value={regionId} onChange={setRegionId} />
      </div>
      {tab === 'sheet' ? <Sheet regionId={regionId} /> : <Collections regionId={regionId} />}
    </>
  );
}

function Sheet({ regionId }: { regionId: string }) {
  const t = useT();
  const toast = useToast();
  const o = useMembershipOptions();
  const [chosen, setPeriod] = useState('');
  const period = chosen || o.data?.currentPeriod || '';
  const q = useQuery({ queryKey: ['dues-sheet', period, regionId], queryFn: () => api<SheetRow[]>('/admin/membership/sheet', { query: { period, regionId } }), enabled: !!period });
  const rows = q.data ?? [];
  const cur = rows.find((r) => r.amount !== null)?.currency ?? 'BDT';
  const paid = rows.filter((r) => r.status === 'paid');
  const due = rows.filter((r) => r.status === 'due');
  const sum = (rs: SheetRow[]) => rs.reduce((n, r) => n + (r.amount ?? 0), 0);
  return (
    <section className="section">
      <div className="filters">
        <button type="button" className="btn btn-sm" onClick={() => setPeriod(addMonths(period, -1))} aria-label={t('Previous month')}>
          ‹
        </button>
        <input type="month" className="input" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label={t('Month')} />
        <button type="button" className="btn btn-sm" onClick={() => setPeriod(addMonths(period, 1))} aria-label={t('Next month')}>
          ›
        </button>
        <button type="button" className="btn" disabled={!period} onClick={() => download('/admin/membership/sheet', `dues-${period}.csv`, { period, regionId, format: 'csv' }).catch((e) => toast(errorText(e), 'error'))}>
          {t('Download CSV')}
        </button>
      </div>
      <ErrorBox error={q.error} />
      {!q.data ? (
        <Loading />
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 16 }}>
            <Stat label={t('Paid')} value={`${number(paid.length)} · ${money(sum(paid), cur)}`} />
            <Stat label={t('Still owed')} value={`${number(due.length)} · ${money(sum(due), cur)}`} />
            <Stat label={t('Waived')} value={number(rows.filter((r) => r.status === 'waived').length)} />
            <Stat label={t('No dues')} value={number(rows.filter((r) => r.status === 'none').length)} />
          </dl>
          <div className="table-wrap">
            <table className="data">
              <caption className="muted small" style={{ textAlign: 'left' }}>
                {periodLabel(period)}
              </caption>
              <thead>
                <tr>
                  <th>{t('Member no.')}</th>
                  <th>{t('Name')}</th>
                  <th>{t('Membership type')}</th>
                  <th>{t('Role')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Amount')}</th>
                  <th>{t('Status')}</th>
                  <th>{t('Paid')}</th>
                  <th>{t('Receipt')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.membershipId}>
                    <td className="num">{r.memberNo ?? '—'}</td>
                    <td>
                      <Link href={`/membership/${r.membershipId}`}>{r.fullName}</Link>
                      {r.memberStatus !== 'active' ? (
                        <>
                          {' '}
                          <Badge value={r.memberStatus} />
                        </>
                      ) : null}
                      {r.phone ? <div className="muted small">{r.phone}</div> : null}
                    </td>
                    <td>{nameOf(r.tierName)}</td>
                    <td>{nameOf(r.roleName) || '—'}</td>
                    <td className="num" style={{ textAlign: 'right' }}>
                      {r.amount === null ? '—' : money(r.amount, r.currency)}
                    </td>
                    <td>
                      <Badge value={r.status} label={r.status === 'none' ? t('No dues') : undefined} />
                    </td>
                    <td className="small">
                      {r.paidAt ? date(r.paidAt) : '—'}
                      {r.method ? <div className="muted">{METHOD_NAMES[r.method]}</div> : null}
                    </td>
                    <td className="num small">{r.receiptNo ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length ? <div className="empty">{t('No members yet.')}</div> : null}
          </div>
        </>
      )}
    </section>
  );
}

function Collections({ regionId }: { regionId: string }) {
  const t = useT();
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year}-01-01`);
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const q = useQuery({ queryKey: ['dues-collections', from, to, regionId], queryFn: () => api<Collection[]>('/admin/membership/collections', { query: { from, to, regionId } }) });
  const rows = q.data ?? [];
  const months = [...new Set(rows.map((r) => r.month))];
  const cur = rows[0]?.currency ?? 'BDT';
  const total = rows.reduce((n, r) => n + r.amount, 0);
  return (
    <section className="section">
      <div className="filters">
        <label className="check">
          {t('From')} <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="check">
          {t('To')} <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <ErrorBox error={q.error} />
      {!q.data ? (
        <Loading />
      ) : !rows.length ? (
        <div className="empty">{t('No verified payments in this period.')}</div>
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 16 }}>
            <Stat label={t('Collected')} value={money(total, cur)} />
            <Stat label={t('Payments')} value={number(rows.reduce((n, r) => n + r.count, 0))} />
          </dl>
          <ChartCard
            title={t('Dues collected by month')}
            table={{ columns: [t('Month'), t('Method'), t('Payments'), t('Amount')], rows: rows.map((r) => [periodLabel(r.month), METHOD_NAMES[r.method], r.count, money(r.amount, r.currency)]) }}
          >
            <Bars data={months.map((m) => ({ label: periodLabel(m), amount: rows.filter((r) => r.month === m).reduce((n, r) => n + r.amount, 0) / 100 }))} label="label" value="amount" />
          </ChartCard>
        </>
      )}
    </section>
  );
}
