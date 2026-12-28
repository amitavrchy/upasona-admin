'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { ReceiptButton, ReviewButtons } from '@/components/membership';
import { DivisionSelect } from '@/components/songothon';
import { OffsetPager } from '@/components/tools';
import { Badge, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date, money } from '@/lib/format';
import { METHOD_NAMES, PAYMENT_METHODS, mismatch, periodLabel, type PaymentRow } from '@/lib/membership';

const LIMIT = 50;

export default function DuesPaymentsPage() {
  return (
    <Gate module="payments">
      <DuesPayments />
    </Gate>
  );
}

function DuesPayments() {
  const t = useT();
  const [f, setFilters] = useState({ status: 'submitted', method: '', regionId: '', q: '' });
  const [offset, setOffset] = useState(0);
  const setF = (next: typeof f) => {
    setFilters(next);
    setOffset(0);
  };
  const list = useQuery({
    queryKey: ['member-payments', f, offset],
    queryFn: () => api<PaymentRow[]>('/admin/membership/payments', { query: { status: f.status || undefined, method: f.method || undefined, q: f.q || undefined, regionId: f.regionId, limit: LIMIT, offset } }),
  });
  return (
    <>
      <PageHeader
        title={t('Dues payments')}
        intro={t('Members pay by bKash, Nagad, bank and so on, then enter the transaction ID in the app. Match each one against your statement, then verify it (the months are marked paid and a receipt is issued) or reject it with a reason.')}
      />
      <div className="filters">
        <input className="input" type="search" placeholder={t('Transaction ID, name, member no. or receipt')} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label={t('Search')} />
        <select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label={t('Status')}>
          <option value="">{t('Any status')}</option>
          <option value="submitted">{t('Awaiting verification')}</option>
          <option value="verified">{t('Verified')}</option>
          <option value="rejected">{t('Rejected')}</option>
        </select>
        <select className="select" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} aria-label={t('Method')}>
          <option value="">{t('Any method')}</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {METHOD_NAMES[m]}
            </option>
          ))}
        </select>
        <DivisionSelect value={f.regionId} onChange={(regionId) => setF({ ...f, regionId })} />
      </div>
      <ErrorBox error={list.error} />
      {list.isLoading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('Reported')}</th>
                <th>{t('Member')}</th>
                <th>{t('Months')}</th>
                <th style={{ textAlign: 'right' }}>{t('Amount')}</th>
                <th>{t('Method')}</th>
                <th>{t('Transaction ID')}</th>
                <th>{t('Status')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((p) => (
                <tr key={p.id}>
                  <td className="num">
                    {date(p.createdAt)}
                    <div className="muted small">
                      {t('Paid on')} {date(p.paidOn)}
                    </div>
                  </td>
                  <td>
                    <Link href={`/membership/${p.membershipId}`}>{p.fullName}</Link>
                    <div className="muted small">{p.memberNo ?? '—'}</div>
                  </td>
                  <td className="small">{p.periods.map((x) => periodLabel(x)).join(', ')}</td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {money(p.amount, p.currency)}
                    {mismatch(p) ? <div className="err small">{t('Months add up to {expected}', { expected: money(p.expectedAmount, p.currency) })}</div> : null}
                  </td>
                  <td>
                    {METHOD_NAMES[p.method]}
                    {p.payerAccount ? <div className="muted small">{p.payerAccount}</div> : null}
                  </td>
                  <td className="num">{p.transactionId ?? '—'}</td>
                  <td>
                    <Badge value={p.status} />
                    {p.recordedBy ? <div className="muted small">{t('Recorded by staff')}</div> : null}
                    {p.reviewNote ? <div className="muted small">{p.reviewNote}</div> : null}
                    {p.note ? <div className="muted small">“{p.note}”</div> : null}
                  </td>
                  <td>{p.status === 'submitted' ? <ReviewButtons p={p} /> : <ReceiptButton id={p.id} receiptNo={p.receiptNo} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.data?.length ? <div className="empty">{f.status === 'submitted' ? t('No payments are waiting.') : t('No payments match.')}</div> : null}
          <OffsetPager offset={offset} limit={LIMIT} count={list.data?.length ?? 0} onChange={setOffset} />
        </div>
      )}
    </>
  );
}
