'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Bars, ChartCard } from '@/components/charts';
import { Balance, EntryDialog, EntryTable } from '@/components/funds';
import { useT } from '@/components/locale';
import { useSession } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader, Stat } from '@/components/ui';
import { api } from '@/lib/api';
import { date, money } from '@/lib/format';
import { nameOf } from '@/lib/membership';
import { FUND_LABEL, type FundKind, type ProgramDetail } from '@/lib/songothon';

export default function ProgramPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Gate module="funds">
      <ProgramView id={id} />
    </Gate>
  );
}

function ProgramView({ id }: { id: string }) {
  const t = useT();
  const { can } = useSession();
  const [adding, setAdding] = useState<FundKind | null>(null);
  const q = useQuery({ queryKey: ['fund-program', id], queryFn: () => api<ProgramDetail>(`/admin/funds/programs/${id}`) });
  const p = q.data;
  if (!p) return q.error ? <ErrorBox error={q.error} /> : <Loading />;
  const m = (n: number) => money(n, p.currency);
  const costs = p.byCategory.filter((c) => c.kind === 'expense');
  return (
    <>
      <PageHeader
        title={nameOf(p.title)}
        crumbs={[{ label: t('Programme accounts'), href: '/funds/programs' }]}
        intro={`${date(p.startsAt)} · ${nameOf(p.regionName) || t('Central')}`}
        actions={
          <>
            {can('funds', 'write') ? (
              <>
                <button type="button" className="btn btn-primary" onClick={() => setAdding('expense')}>
                  {t('Add expense')}
                </button>
                <button type="button" className="btn" onClick={() => setAdding('income')}>
                  {t('Add income')}
                </button>
              </>
            ) : null}
            {can('events') ? (
              <Link className="btn" href={`/events/${id}`}>
                {t('Invitations and contributions')}
              </Link>
            ) : null}
          </>
        }
      />
      <dl className="stat-row" style={{ marginBottom: 20 }}>
        <Stat label={t('Budget')} value={p.budget ? m(p.budget) : '—'} />
        <Stat label={t('Raised')} value={m(p.raised)} />
        <Stat label={t('Spent')} value={m(p.spent)} />
        <Stat label={t('Left')} value={<Balance amount={p.balance} currency={p.currency} />} />
      </dl>
      <div className="chart-grid" style={{ marginBottom: 28 }}>
        <section className="panel panel-pad">
          <h2>{t('Money raised')}</h2>
          <table className="data">
            <tbody>
              <tr>
                <td>
                  {t('Programme contributions')}
                  <div className="muted small">{t('of {amount} asked from the people invited', { amount: m(p.expectedContributions) })}</div>
                </td>
                <td className="num right">{m(p.contributions)}</td>
              </tr>
              <tr>
                <td>
                  {t('Donations')}
                  <div className="muted small">{p.campaigns.length ? p.campaigns.map((c) => nameOf(c.title)).join(', ') : t('No campaign is linked to this programme.')}</div>
                </td>
                <td className="num right">{m(p.donations)}</td>
              </tr>
              <tr>
                <td>{t('Other income')}</td>
                <td className="num right">{m(p.otherIncome)}</td>
              </tr>
            </tbody>
          </table>
        </section>
        {costs.length ? (
          <ChartCard title={t('Where it went')} table={{ columns: [t('Account head'), t('Amount')], rows: costs.map((c) => [t(FUND_LABEL[c.category] ?? c.category), m(c.amount)]) }}>
            <Bars data={costs.slice(0, 8).map((c) => ({ label: t(FUND_LABEL[c.category] ?? c.category), amount: c.amount / 100 }))} label="label" value="amount" />
          </ChartCard>
        ) : null}
      </div>
      <section className="section">
        <h2>{t('Cash book')}</h2>
        <EntryTable compact rows={p.entries} empty={t('No costs or other income entered for this programme yet.')} />
      </section>
      {adding ? <EntryDialog preset={{ kind: adding, eventId: id, currency: p.currency }} onClose={() => setAdding(null)} /> : null}
    </>
  );
}
