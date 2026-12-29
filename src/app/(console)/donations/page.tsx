'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Bars, ChartCard, TimeColumns } from '@/components/charts';
import { useT } from '@/components/locale';
import { errorText, useSession, useToast } from '@/components/providers';
import { RecordDonationDialog } from '@/components/record-donation';
import { RefSelect } from '@/components/ref-select';
import { RefLabel } from '@/components/resource-list';
import { DivisionSelect } from '@/components/songothon';
import { OffsetPager, addDaysIso, todayIso } from '@/components/tools';
import { Dialog, ErrorBox, Gate, Loading, PageHeader, Stat, Tabs } from '@/components/ui';
import { api, download } from '@/lib/api';
import { date, dateTime, humanize, money, number } from '@/lib/format';

type Donation = {
  id: string;
  campaignId: string;
  campaignTitle: { bn: string; en?: string } | null;
  amount: number;
  currency: string;
  method: string | null;
  transactionId: string | null;
  payerAccount: string | null;
  paidOn: string | null;
  /** Old gateway donations only. */
  gateway: string | null;
  gatewayPaymentId: string | null;
  status: string;
  receiptNo: string | null;
  donorName: string | null;
  donorEmail: string | null;
  donorPhone: string | null;
  anonymous: boolean;
  message: string | null;
  reviewNote: string | null;
  failureReason: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  createdAt: string;
};
type ReportRow = { key: string; currency: string; count: number; amount: number; refundedCount: number; refundedAmount: number };
type Report = { from: string; to: string; groupBy: GroupBy; rows: ReportRow[] };
type GroupBy = 'day' | 'campaign' | 'method' | 'currency';

const STATUSES = ['pending', 'succeeded', 'failed', 'refunded'];
const METHODS = ['bkash', 'nagad', 'rocket', 'upay', 'bank', 'cash', 'other'];
const METHOD_NAMES: Record<string, string> = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', upay: 'Upay', bank: 'Bank', cash: 'Cash', other: 'Other', sslcommerz: 'SSLCommerz', stripe: 'Stripe', razorpay: 'Razorpay' };
const STATUS_LABEL: Record<string, string> = { pending: 'Waiting for review', succeeded: 'Received', failed: 'Rejected', cancelled: 'Cancelled', refunded: 'Refunded' };
const LIMIT = 50;
const major = (minor: number, currency: string) => minor / 10 ** (['JPY', 'KRW'].includes(currency) ? 0 : 2);
const toMinor = (major: string, currency: string) => Math.round(Number(major) * 10 ** (['JPY', 'KRW'].includes(currency) ? 0 : 2));
const STATUS_BADGE: Record<string, string> = { succeeded: 'paid', pending: 'pending', failed: 'failed', cancelled: 'cancelled', refunded: 'refunded' };
const methodName = (d: Pick<Donation, 'method' | 'gateway'>) => METHOD_NAMES[d.method ?? d.gateway ?? ''] ?? humanize(d.method ?? d.gateway ?? '—');

export default function DonationsPage() {
  return (
    <Gate module="payments">
      <Donations />
    </Gate>
  );
}

function Donations() {
  const t = useT();
  const { can } = useSession();
  const [tab, setTab] = useState<'list' | 'report'>('list');
  const params = useSearchParams();
  const [campaignId, setCampaignId] = useState<string | null>(() => params.get('campaignId'));
  const [regionId, setRegionId] = useState('');
  const [recording, setRecording] = useState(() => params.get('record') === '1');
  const reports = can('donations', 'read');
  return (
    <>
      <PageHeader
        title={t('Donations')}
        intro={t('Donors send money to your bKash, Nagad or bank account and enter the transaction ID in the app. Find each one in your statement, then mark it received (the donor gets a receipt) or reject it with a reason.')}
        actions={
          can('payments', 'review') ? (
            <button type="button" className="btn btn-primary" onClick={() => setRecording(true)}>
              {t('Record a donation')}
            </button>
          ) : null
        }
      />
      {reports ? (
        <>
          <div className="filters">
            <div style={{ minWidth: 280 }}>
              <RefSelect id="don-campaign" resource="donations/campaigns" value={campaignId} onChange={setCampaignId} nullable />
            </div>
            <DivisionSelect value={regionId} onChange={setRegionId} />
          </div>
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'list', label: t('Donations') },
              { value: 'report', label: t('Report') },
            ]}
          />
        </>
      ) : null}
      {tab === 'list' || !reports ? <List key={`${campaignId}:${regionId}`} campaignId={campaignId} regionId={regionId} /> : <ReportView campaignId={campaignId} regionId={regionId} />}
      {recording ? <RecordDonationDialog campaignId={campaignId} onClose={() => setRecording(false)} /> : null}
    </>
  );
}

function List({ campaignId, regionId }: { campaignId: string | null; regionId: string }) {
  const t = useT();
  const toast = useToast();
  const { can } = useSession();
  const [f, setFilters] = useState({ status: 'pending', method: '', q: '' });
  const [offset, setOffset] = useState(0);
  const [refund, setRefund] = useState<Donation | null>(null);
  const [review, setReview] = useState<Donation | null>(null);
  const setF = (next: typeof f) => {
    setFilters(next);
    setOffset(0);
  };
  const list = useQuery({
    queryKey: ['donations', campaignId, regionId, f, offset],
    queryFn: () => api<Donation[]>('/admin/donations', { query: { campaignId: campaignId ?? undefined, regionId, status: f.status || undefined, method: f.method || undefined, q: f.q || undefined, limit: LIMIT, offset } }),
  });
  return (
    <section className="section">
      <div className="filters">
        <input className="input" type="search" placeholder={t('Transaction ID, donor, phone or receipt')} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label={t('Search')} />
        <select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label={t('Status')}>
          <option value="">{t('Any status')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(STATUS_LABEL[s])}
            </option>
          ))}
        </select>
        <select className="select" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} aria-label={t('Method')}>
          <option value="">{t('Any method')}</option>
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {METHOD_NAMES[m]}
            </option>
          ))}
        </select>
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
                <th>{t('Donor')}</th>
                <th>{t('Campaign')}</th>
                <th style={{ textAlign: 'right' }}>{t('Amount')}</th>
                <th>{t('Method')}</th>
                <th>{t('Transaction ID')}</th>
                <th>{t('Status')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((d) => (
                <tr key={d.id}>
                  <td className="num">
                    {dateTime(d.createdAt)}
                    {d.paidOn ? (
                      <div className="muted small">
                        {t('Paid on')} {date(d.paidOn)}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    {d.donorName ?? '—'}
                    {d.anonymous ? <span className="muted small"> ({t('anonymous')})</span> : null}
                    {d.donorPhone ? <div className="muted small">{d.donorPhone}</div> : null}
                    {d.donorEmail ? <div className="muted small">{d.donorEmail}</div> : null}
                  </td>
                  <td>{d.campaignTitle ? d.campaignTitle.en || d.campaignTitle.bn : <RefLabel resource="donations/campaigns" id={d.campaignId} />}</td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {money(d.amount, d.currency)}
                  </td>
                  <td>
                    {methodName(d)}
                    {d.payerAccount ? <div className="muted small">{d.payerAccount}</div> : null}
                  </td>
                  <td className="num">{d.transactionId ?? d.gatewayPaymentId ?? '—'}</td>
                  <td>
                    <span className={`badge badge-${STATUS_BADGE[d.status] ?? 'draft'}`}>{t(STATUS_LABEL[d.status] ?? d.status)}</span>
                    {d.receiptNo ? <div className="muted small">{d.receiptNo}</div> : null}
                    {d.reviewNote ? <div className="muted small">{d.reviewNote}</div> : null}
                    {d.message ? <div className="muted small">“{d.message}”</div> : null}
                  </td>
                  <td>
                    <div className="actions">
                      {d.status === 'pending' && can('payments', 'review') ? (
                        <button type="button" className="btn btn-sm btn-primary" onClick={() => setReview(d)}>
                          {t('Check')}
                        </button>
                      ) : null}
                      {d.receiptNo ? (
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => download(`/admin/donations/${d.id}/receipt`, `${d.receiptNo}.pdf`).catch((e) => toast(errorText(e), 'error'))}>
                          {t('Receipt')}
                        </button>
                      ) : null}
                      {d.status === 'succeeded' && can('donations', 'write') ? (
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => setRefund(d)}>
                          {t('Refund')}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.data?.length ? <div className="empty">{f.status === 'pending' ? t('No donations are waiting.') : t('No donations match.')}</div> : null}
          <OffsetPager offset={offset} limit={LIMIT} count={list.data?.length ?? 0} onChange={setOffset} />
        </div>
      )}
      {review ? <ReviewDialog d={review} onClose={() => setReview(null)} /> : null}
      {refund ? <RefundDialog d={refund} onClose={() => setRefund(null)} /> : null}
    </section>
  );
}

/** Verify (with the amount that actually arrived) or reject with a reason the donor sees. */
function ReviewDialog({ d, onClose }: { d: Donation; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const [received, setReceived] = useState(String(major(d.amount, d.currency)));
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (path: 'verify' | 'reject', body: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      await api(`/admin/donations/${d.id}/${path}`, { body });
      toast(done);
      void qc.invalidateQueries({ queryKey: ['donations'] });
      onClose();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };
  const amount = toMinor(received, d.currency);
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t('Check {method} transaction {trx}', { method: methodName(d), trx: d.transactionId ?? '—' })}
      description={t('{donor} reported {amount}. Find this transaction in your statement first.', { donor: d.donorName ?? t('A donor'), amount: money(d.amount, d.currency) })}
    >
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="field">
          <label htmlFor="dr-amount">{t('Amount received ({currency})', { currency: d.currency })}</label>
          <input id="dr-amount" className="input" inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value.replace(/[^\d.]/g, ''))} />
          {amount !== d.amount ? <p className="err small">{t('Differs from the {amount} the donor reported; the receipt shows what you enter.', { amount: money(d.amount, d.currency) })}</p> : null}
        </div>
        <div className="field">
          <label htmlFor="dr-note">{t('Note (optional)')}</label>
          <input id="dr-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !(amount > 0)}
            onClick={() => void run('verify', { ...(amount !== d.amount && { amount }), ...(note.trim() && { note: note.trim() }) }, t('Marked received; the donor gets a receipt'))}
          >
            {t('Mark received')}
          </button>
        </div>
        <hr />
        <div className="field">
          <label htmlFor="dr-reason">{t('Reason (sent to the donor)')}</label>
          <input id="dr-reason" className="input" placeholder={t('Not in the statement')} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <div className="actions">
          <button type="button" className="btn btn-danger" disabled={busy || reason.trim().length < 3} onClick={() => void run('reject', { reason: reason.trim() }, t('Rejected; the donor was told why'))}>
            {t('Reject')}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            {t('Close')}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function RefundDialog({ d, onClose }: { d: Donation; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('Refund {amount}', { amount: money(d.amount, d.currency) })} description={t('Record money you gave back to the donor outside the app (receipt {receipt}).', { receipt: d.receiptNo ?? '—' })}>
      <div className="field" style={{ marginBottom: 14 }}>
        <label htmlFor="rf-note">{t('Note (optional)')}</label>
        <input id="rf-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="actions">
        <button
          type="button"
          className="btn btn-danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api(`/admin/donations/${d.id}/refund`, { body: note.trim() ? { note: note.trim() } : {} });
              toast(t('Refund recorded'));
              void qc.invalidateQueries({ queryKey: ['donations'] });
              onClose();
            } catch (err) {
              toast(errorText(err), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('Record refund')}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          {t('Keep donation')}
        </button>
      </div>
    </Dialog>
  );
}

function ReportView({ campaignId, regionId }: { campaignId: string | null; regionId: string }) {
  const [from, setFrom] = useState(addDaysIso(todayIso(), -29));
  const [to, setTo] = useState(todayIso());
  const [groupBy, setGroupBy] = useState<GroupBy>('day');
  const query = { from, to: addDaysIso(to, 1), groupBy, campaignId: campaignId ?? undefined, regionId };
  const r = useQuery({ queryKey: ['donation-report', query], queryFn: () => api<Report>('/admin/donations/report', { query }) });
  const currencies = [...new Set(r.data?.rows.map((x) => x.currency))];
  const [currency, setCurrency] = useState('');
  const cur = currency && currencies.includes(currency) ? currency : (currencies[0] ?? '');
  const rows = (r.data?.rows ?? []).filter((x) => x.currency === cur);
  const total = rows.reduce((n, x) => n + x.amount, 0);
  const refunded = rows.reduce((n, x) => n + x.refundedAmount, 0);
  const count = rows.reduce((n, x) => n + x.count, 0);
  const label = (k: string) => (groupBy === 'method' ? (METHOD_NAMES[k] ?? humanize(k)) : k);
  return (
    <section className="section">
      <div className="filters">
        <label className="check">
          From <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="check">
          To <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <select className="select" value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)} aria-label="Group by">
          <option value="day">By day</option>
          <option value="campaign">By campaign</option>
          <option value="method">By payment method</option>
          <option value="currency">By currency</option>
        </select>
        {currencies.length > 1 ? (
          <select className="select" value={cur} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency">
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        ) : null}
        <button type="button" className="btn" onClick={() => download('/admin/donations/report', `donations-${groupBy}-${from}-${to}.csv`, { ...query, format: 'csv' })}>
          Download CSV
        </button>
      </div>
      <ErrorBox error={r.error} />
      {!r.data ? (
        <Loading />
      ) : !rows.length ? (
        <div className="empty">No completed donations in this period.</div>
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 16 }}>
            <Stat label={`Received (${cur})`} value={money(total, cur)} />
            <Stat label="Donations" value={number(count)} />
            <Stat label="Average" value={count ? money(Math.round(total / count), cur) : '—'} />
            <Stat label="Refunded" value={money(refunded, cur)} />
          </dl>
          <ChartCard
            title={`Amount received in ${cur}`}
            table={{ columns: [humanize(groupBy), 'Donations', 'Amount', 'Refunded'], rows: rows.map((x) => [label(x.key), x.count, money(x.amount, cur), money(x.refundedAmount, cur)]) }}
          >
            {groupBy === 'day' ? (
              <TimeColumns data={rows.map((x) => ({ date: x.key, amount: major(x.amount, cur) }))} keys={[{ key: 'amount', name: `Amount (${cur})` }]} />
            ) : groupBy === 'campaign' ? (
              <CampaignBars rows={rows} cur={cur} />
            ) : (
              <Bars data={rows.map((x) => ({ label: label(x.key), amount: major(x.amount, cur) }))} label="label" value="amount" />
            )}
          </ChartCard>
        </>
      )}
    </section>
  );
}

/** Campaign rows carry ids; resolve titles for the chart labels. */
function CampaignBars({ rows, cur }: { rows: ReportRow[]; cur: string }) {
  const titles = useQuery({
    queryKey: ['campaign-titles', rows.map((r) => r.key).join()],
    queryFn: async () => Object.fromEntries(await Promise.all(rows.map(async (r) => [r.key, await api<{ title: { en?: string; bn: string } }>(`/admin/donations/campaigns/${r.key}`).then((c) => c.title.en || c.title.bn).catch(() => r.key.slice(0, 8))] as const))),
  });
  return <Bars data={rows.map((x) => ({ label: titles.data?.[x.key] ?? x.key.slice(0, 8), amount: major(x.amount, cur) }))} label="label" value="amount" />;
}
