'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Balance, Progress } from '@/components/funds';
import { useT } from '@/components/locale';
import { useSession } from '@/components/providers';
import { DivisionSelect } from '@/components/songothon';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date, money } from '@/lib/format';
import { nameOf } from '@/lib/membership';
import type { Program } from '@/lib/songothon';

export default function ProgramsPage() {
  return (
    <Gate module="funds">
      <Programs />
    </Gate>
  );
}

function Programs() {
  const t = useT();
  const { division } = useSession();
  const [regionId, setRegionId] = useState('');
  const q = useQuery({ queryKey: ['fund-programs', regionId], queryFn: () => api<Program[]>('/admin/funds/programs', { query: { regionId } }) });
  return (
    <>
      <PageHeader title={t('Programme accounts')} intro={t('What each onusthan or other big programme raised, what it cost, and what is left. A programme appears here once it has a budget or any money.')} />
      <div className="filters">
        <DivisionSelect value={regionId} onChange={setRegionId} />
        <Link className="btn" href="/c/events/new">
          {t('New programme')}
        </Link>
      </div>
      <ErrorBox error={q.error} />
      {!q.data ? (
        q.error ? null : <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('Programme')}</th>
                {division ? null : <th>{t('Division')}</th>}
                <th className="right">{t('Budget')}</th>
                <th className="right">{t('Raised')}</th>
                <th className="right">{t('Spent')}</th>
                <th className="right">{t('Left')}</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link className="row-link" href={`/funds/programs/${p.id}`}>
                      {nameOf(p.title)}
                    </Link>
                    <div className="muted small">
                      {date(p.startsAt)}
                      {p.cancelledAt ? ` · ${t('Cancelled')}` : ''}
                    </div>
                  </td>
                  {division ? null : <td>{nameOf(p.regionName) || t('Central')}</td>}
                  <td className="num right">{p.budget ? money(p.budget, p.currency) : '—'}</td>
                  <td className="num right">
                    {money(p.raised, p.currency)}
                    <Progress part={p.raised} whole={p.budget} label={t('of budget')} />
                  </td>
                  <td className="num right">
                    {money(p.spent, p.currency)}
                    <Progress part={p.spent} whole={p.budget} label={t('of budget')} />
                  </td>
                  <td className="right">
                    <Balance amount={p.balance} currency={p.currency} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!q.data.length ? <div className="empty">{t('No programme has money yet. Give an event a budget, or add an entry for it in the cash book.')}</div> : null}
        </div>
      )}
    </>
  );
}
