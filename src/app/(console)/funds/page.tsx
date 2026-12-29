'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Bars, ChartCard, TimeColumns } from '@/components/charts';
import { Balance, EntryDialog } from '@/components/funds';
import { useT } from '@/components/locale';
import { useSession } from '@/components/providers';
import { DivisionSelect } from '@/components/songothon';
import { ErrorBox, Gate, Loading, PageHeader, Stat } from '@/components/ui';
import { api } from '@/lib/api';
import { monthStart, shortMonth, todayIso } from '@/lib/dates';
import { date, money, number } from '@/lib/format';
import { addMonths, nameOf } from '@/lib/membership';
import { FUND_LABEL, type FundKind, type FundSummary } from '@/lib/songothon';

export default function FundsPage() {
  return (
    <Gate module="funds">
      <Funds />
    </Gate>
  );
}

function periods(today: string) {
  const year = Number(today.slice(0, 4));
  return {
    year: { from: `${addMonths(today.slice(0, 7), -11)}-01`, to: today },
    month: { from: monthStart(today), to: today },
    thisYear: { from: `${year}-01-01`, to: today },
    lastYear: { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` },
  };
}

function Funds() {
  const t = useT();
  const { can } = useSession();
  const presets = periods(todayIso());
  const [f, setF] = useState({ ...presets.year, currency: 'BDT', regionId: '' });
  const [adding, setAdding] = useState<FundKind | null>(null);
  const q = useQuery({ queryKey: ['fund-summary', f], queryFn: () => api<FundSummary>('/admin/funds/summary', { query: f }), enabled: !!f.from && !!f.to });
  const s = q.data;
  const cur = f.currency;
  const m = (n: number) => money(n, cur);
  const major = (n: number) => n / 100;
  const list = (kind: FundKind) => (s?.sources ?? []).filter((x) => x.kind === kind);
  return (
    <>
      <PageHeader
        title={t('Fund and costs')}
        intro={t('Everything that came in and went out. Verified dues, donations and programme contributions are counted by themselves; other income and every cost come from the cash book.')}
        actions={
          can('funds', 'write') ? (
            <>
              <button type="button" className="btn btn-primary" onClick={() => setAdding('expense')}>
                {t('Add expense')}
              </button>
              <button type="button" className="btn" onClick={() => setAdding('income')}>
                {t('Add income')}
              </button>
            </>
          ) : null
        }
      />
      <div className="filters">
        {(
          [
            ['year', 'Last 12 months'],
            ['month', 'This month'],
            ['thisYear', 'This year'],
            ['lastYear', 'Last year'],
          ] as const
        ).map(([key, label], i, all) => {
          const same = (k: keyof typeof presets) => f.from === presets[k].from && f.to === presets[k].to;
          // In December the last 12 months and this year are the same dates: light one button.
          const on = same(key) && !all.slice(0, i).some(([k]) => same(k));
          return (
            <button key={key} type="button" className={`btn btn-sm${on ? ' btn-primary' : ''}`} aria-pressed={on} onClick={() => setF({ ...f, ...presets[key] })}>
              {t(label)}
            </button>
          );
        })}
        <label className="check">
          {t('From')} <input type="date" className="input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        </label>
        <label className="check">
          {t('To')} <input type="date" className="input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        </label>
        <DivisionSelect value={f.regionId} onChange={(regionId) => setF({ ...f, regionId })} empty={t('Whole organisation')} />
        {(s?.currencies.length ?? 0) > 1 || cur !== 'BDT' ? (
          <select className="select" value={cur} onChange={(e) => setF({ ...f, currency: e.target.value })} aria-label={t('Currency')}>
            {[...new Set(['BDT', ...(s?.currencies ?? []), cur])].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        ) : null}
      </div>
      <ErrorBox error={q.error} />
      {!s ? (
        q.error ? null : <Loading />
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 20 }}>
            <Stat label={t('Balance on {date}', { date: date(s.to) })} value={<Balance amount={s.balance} currency={cur} />} />
            <Stat label={t('Income')} value={m(s.income)} />
            <Stat label={t('Expense')} value={m(s.expense)} />
            <Stat label={t('Balance before {date}', { date: date(s.from) })} value={<Balance amount={s.opening} currency={cur} />} />
          </dl>
          {s.opening === 0 && s.income === 0 && s.expense === 0 ? (
            <div className="empty panel">{t('No money recorded in this period. If the organisation already holds money, add it once as income under “Opening balance”.')}</div>
          ) : (
            <div className="chart-grid">
              <ChartCard title={t('Income and expense by month')} table={{ columns: [t('Month'), t('Income'), t('Expense'), t('Difference')], rows: s.months.map((x) => [shortMonth(x.month), m(x.income), m(x.expense), m(x.income - x.expense)]) }}>
                <TimeColumns
                  grouped
                  data={s.months.map((x) => ({ date: `${x.month}-01`, income: major(x.income), expense: major(x.expense) }))}
                  keys={[
                    { key: 'income', name: t('Income') },
                    { key: 'expense', name: t('Expense') },
                  ]}
                  tick={shortMonth}
                />
              </ChartCard>
              {(['income', 'expense'] as const).map((kind) =>
                list(kind).length ? (
                  <ChartCard key={kind} title={kind === 'income' ? t('Where it came from') : t('Where it went')} table={{ columns: [t('Account head'), t('Amount'), t('Entries')], rows: list(kind).map((x) => [t(FUND_LABEL[x.source] ?? x.source), m(x.amount), number(x.count)]) }}>
                    <Bars data={list(kind).slice(0, 8).map((x) => ({ label: t(FUND_LABEL[x.source] ?? x.source), amount: major(x.amount) }))} label="label" value="amount" />
                  </ChartCard>
                ) : null,
              )}
            </div>
          )}
          {s.divisions.length > 1 ? (
            <section className="section" style={{ marginTop: 28 }}>
              <h2>{t('By division')}</h2>
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>{t('Division')}</th>
                      <th className="right">{t('Income')}</th>
                      <th className="right">{t('Expense')}</th>
                      <th className="right">{t('Balance on {date}', { date: date(s.to) })}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.divisions.map((d) => (
                      <tr key={d.regionId ?? 'central'}>
                        <td>{d.regionId ? nameOf(d.name) : t('Central')}</td>
                        <td className="num right">{m(d.income)}</td>
                        <td className="num right">{m(d.expense)}</td>
                        <td className="right">
                          <Balance amount={d.balance} currency={cur} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          <p className="small" style={{ marginTop: 16 }}>
            <Link href="/funds/entries">{t('Open the cash book')}</Link>
          </p>
        </>
      )}
      {adding ? <EntryDialog preset={{ kind: adding }} onClose={() => setAdding(null)} /> : null}
    </>
  );
}
