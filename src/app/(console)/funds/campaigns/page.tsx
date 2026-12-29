'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Balance, EntryDialog, Progress } from '@/components/funds';
import { useT } from '@/components/locale';
import { useSession } from '@/components/providers';
import { DivisionSelect } from '@/components/songothon';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date, money, number } from '@/lib/format';
import { nameOf } from '@/lib/membership';
import type { Charity } from '@/lib/songothon';

export default function CharityPage() {
  return (
    <Gate module="funds">
      <CharityList />
    </Gate>
  );
}

function CharityList() {
  const t = useT();
  const { can, division } = useSession();
  const [regionId, setRegionId] = useState('');
  const [spending, setSpending] = useState<Charity | null>(null);
  const q = useQuery({ queryKey: ['fund-campaigns', regionId], queryFn: () => api<Charity[]>('/admin/funds/campaigns', { query: { regionId } }) });
  return (
    <>
      <PageHeader title={t('Charity collections')} intro={t('What each donation campaign has collected, what was spent from it, and what is left.')} />
      <div className="filters">
        <DivisionSelect value={regionId} onChange={setRegionId} />
        {can('donations', 'write') ? (
          <Link className="btn" href="/c/donations/campaigns/new">
            {t('New campaign')}
          </Link>
        ) : null}
        {can('payments', 'review') ? (
          <Link className="btn" href="/donations?record=1">
            {t('Record a donation')}
          </Link>
        ) : null}
      </div>
      <ErrorBox error={q.error} />
      {!q.data ? (
        q.error ? null : <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('Campaign')}</th>
                {division ? null : <th>{t('Division')}</th>}
                <th className="right">{t('Collected')}</th>
                <th className="right">{t('Waiting for a check')}</th>
                <th className="right">{t('Spent')}</th>
                <th className="right">{t('Left')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {q.data.map((c) => (
                <tr key={c.id}>
                  <td>
                    {can('payments') ? (
                      <Link className="row-link" href={`/donations?campaignId=${c.id}`}>
                        {nameOf(c.title)}
                      </Link>
                    ) : (
                      nameOf(c.title)
                    )}
                    <div className="muted small">{[t('{n} donations', { n: number(c.donations) }), c.endsAt ? t('until {date}', { date: date(c.endsAt) }) : null].filter(Boolean).join(' · ')}</div>
                  </td>
                  {division ? null : <td>{nameOf(c.regionName) || t('Central')}</td>}
                  <td className="num right">
                    {money(c.raised + c.otherIncome, c.currency)}
                    <Progress part={c.raised + c.otherIncome} whole={c.goal} label={t('of goal')} />
                  </td>
                  <td className="num right">{c.pending ? money(c.pending, c.currency) : '—'}</td>
                  <td className="num right">{money(c.spent, c.currency)}</td>
                  <td className="right">
                    <Balance amount={c.balance} currency={c.currency} />
                  </td>
                  <td>
                    {can('funds', 'write') ? (
                      <button type="button" className="btn btn-sm" onClick={() => setSpending(c)}>
                        {t('Add expense')}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!q.data.length ? <div className="empty">{t('No campaigns yet.')}</div> : null}
        </div>
      )}
      {spending ? <EntryDialog preset={{ kind: 'expense', campaignId: spending.id, currency: spending.currency }} onClose={() => setSpending(null)} /> : null}
    </>
  );
}
