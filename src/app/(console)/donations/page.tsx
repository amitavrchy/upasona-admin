'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Bars, ChartCard, TimeColumns } from '@/components/charts';
import { errorText, useSession, useToast } from '@/components/providers';
import { RefSelect } from '@/components/ref-select';
import { RefLabel } from '@/components/resource-list';
import { OffsetPager, addDaysIso, todayIso } from '@/components/tools';
import { Dialog, ErrorBox, Gate, Loading, PageHeader, Stat, Tabs } from '@/components/ui';
import { api, download } from '@/lib/api';
import { dateTime, humanize, money, number } from '@/lib/format';

type Donation = {
  id: string;
  campaignId: string;
  amount: number;
  currency: string;
  gateway: string;
  status: string;
  receiptNo: string | null;
  gatewayPaymentId: string | null;
  donorName: string | null;
  donorEmail: string | null;
  anonymous: boolean;
  message: string | null;
  failureReason: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  createdAt: string;
};
type ReportRow = { key: string; currency: string; count: number; amount: number; refundedCount: number; refundedAmount: number };
type Report = { from: string; to: string; groupBy: GroupBy; rows: ReportRow[] };
type GroupBy = 'day' | 'campaign' | 'gateway' | 'currency';

const STATUSES = ['pending', 'succeeded', 'failed', 'cancelled', 'refunded'];
const GATEWAYS = ['bkash', 'sslcommerz', 'stripe', 'razorpay'];
const LIMIT = 50;
const major = (minor: number, currency: string) => minor / 10 ** (['JPY', 'KRW'].includes(currency) ? 0 : 2);
const STATUS_BADGE: Record<string, string> = { succeeded: 'paid', pending: 'pending', failed: 'failed', cancelled: 'cancelled', refunded: 'refunded' };

export default function DonationsPage() {
  return (
    <Gate module="donations">
      <Donations />
    </Gate>
  );
}

function Donations() {
  const [tab, setTab] = useState<'list' | 'report'>('list');
  const params = useSearchParams();
  const [campaignId, setCampaignId] = useState<string | null>(() => params.get('campaignId'));
  return (
    <>
      <PageHeader title="Donations" intro="Payments made through bKash, SSLCommerz, Stripe and Razorpay. Amounts are recorded by the gateway's confirmation, never by the app; reconcile a pending payment to ask the gateway again." />
      <div className="filters">
        <div style={{ minWidth: 280 }}>
          <RefSelect id="don-campaign" resource="donations/campaigns" value={campaignId} onChange={setCampaignId} nullable />
        </div>
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'list', label: 'Payments' },
          { value: 'report', label: 'Report' },
        ]}
      />
      {tab === 'list' ? <List key={campaignId ?? 'all'} campaignId={campaignId} /> : <ReportView campaignId={campaignId} />}
    </>
  );
}

function List({ campaignId }: { campaignId: string | null }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [f, setFilters] = useState({ status: '', gateway: '', q: '' });
  const [offset, setOffset] = useState(0);
  const [refund, setRefund] = useState<Donation | null>(null);
  const setF = (next: typeof f) => {
    setFilters(next);
    setOffset(0);
  };
  const list = useQuery({
    queryKey: ['donations', campaignId, f, offset],
    queryFn: () => api<Donation[]>('/admin/donations', { query: { campaignId: campaignId ?? undefined, status: f.status || undefined, gateway: f.gateway || undefined, q: f.q || undefined, limit: LIMIT, offset } }),
  });
  const reconcile = async (d: Donation) => {
    try {
      const r = await api<Donation>(`/admin/donations/${d.id}/reconcile`, { body: {} });
      toast(r.status === d.status ? `Still ${r.status} at ${humanize(d.gateway)}` : `Now ${r.status}`);
      qc.invalidateQueries({ queryKey: ['donations'] });
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  return (
    <section className="section">
      <div className="filters">
        <input className="input" type="search" placeholder="Donor, email, receipt or payment id" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search" />
        <select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Status">
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </select>
        <select className="select" value={f.gateway} onChange={(e) => setF({ ...f, gateway: e.target.value })} aria-label="Gateway">
          <option value="">Any gateway</option>
          {GATEWAYS.map((g) => (
            <option key={g} value={g}>
              {humanize(g)}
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
                <th>Started</th>
                <th>Donor</th>
                <th>Campaign</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th>Gateway</th>
                <th>Status</th>
                <th>Receipt</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((d) => (
                <tr key={d.id}>
                  <td className="num">{dateTime(d.createdAt)}</td>
                  <td>
                    {d.anonymous ? <span className="muted">Anonymous</span> : (d.donorName ?? '—')}
                    {d.donorEmail ? <div className="muted small">{d.donorEmail}</div> : null}
                  </td>
                  <td>
                    <RefLabel resource="donations/campaigns" id={d.campaignId} />
                  </td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {money(d.amount, d.currency)}
                  </td>
                  <td>{humanize(d.gateway)}</td>
                  <td>
                    <span className={`badge badge-${STATUS_BADGE[d.status] ?? 'draft'}`}>{d.status}</span>
                    {d.failureReason ? <div className="muted small">{d.failureReason}</div> : null}
                  </td>
                  <td className="num">{d.receiptNo ?? '—'}</td>
                  <td>
                    {can('donations', 'write') ? (
                      <div className="actions">
                        {d.status === 'pending' ? (
                          <button type="button" className="btn btn-sm" onClick={() => reconcile(d)}>
                            Check with gateway
                          </button>
                        ) : null}
                        {d.status === 'succeeded' ? (
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => setRefund(d)}>
                            Refund
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.data?.length ? <div className="empty">No payments match.</div> : null}
          <OffsetPager offset={offset} limit={LIMIT} count={list.data?.length ?? 0} onChange={setOffset} />
        </div>
      )}
      {refund ? <RefundDialog d={refund} onClose={() => setRefund(null)} /> : null}
    </section>
  );
}

function RefundDialog({ d, onClose }: { d: Donation; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [manual, setManual] = useState(d.gateway === 'bkash' || d.gateway === 'sslcommerz');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Refund ${money(d.amount, d.currency)}`} description={`Receipt ${d.receiptNo ?? '—'} via ${humanize(d.gateway)}. The donor is emailed a refund notice.`}>
      <label className="check" style={{ marginBottom: 14 }}>
        <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} /> I already refunded this in the gateway&apos;s merchant panel (record it only)
      </label>
      <div className="actions">
        <button
          type="button"
          className="btn btn-danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api(`/admin/donations/${d.id}/refund`, { body: { manual } });
              toast('Refund recorded');
              qc.invalidateQueries({ queryKey: ['donations'] });
              onClose();
            } catch (err) {
              toast(errorText(err), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          {manual ? 'Record refund' : 'Refund through gateway'}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Keep payment
        </button>
      </div>
    </Dialog>
  );
}

function ReportView({ campaignId }: { campaignId: string | null }) {
  const [from, setFrom] = useState(addDaysIso(todayIso(), -29));
  const [to, setTo] = useState(todayIso());
  const [groupBy, setGroupBy] = useState<GroupBy>('day');
  const query = { from, to: addDaysIso(to, 1), groupBy, campaignId: campaignId ?? undefined };
  const r = useQuery({ queryKey: ['donation-report', query], queryFn: () => api<Report>('/admin/donations/report', { query }) });
  const currencies = [...new Set(r.data?.rows.map((x) => x.currency))];
  const [currency, setCurrency] = useState('');
  const cur = currency && currencies.includes(currency) ? currency : (currencies[0] ?? '');
  const rows = (r.data?.rows ?? []).filter((x) => x.currency === cur);
  const total = rows.reduce((n, x) => n + x.amount, 0);
  const refunded = rows.reduce((n, x) => n + x.refundedAmount, 0);
  const count = rows.reduce((n, x) => n + x.count, 0);
  const label = (k: string) => (groupBy === 'gateway' ? humanize(k) : k);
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
          <option value="gateway">By gateway</option>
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
