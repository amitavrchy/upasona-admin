'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { CommitteeDialog } from '@/components/committee';
import { useT } from '@/components/locale';
import { useSession } from '@/components/providers';
import { DivisionSelect } from '@/components/songothon';
import { Badge, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { todayIso } from '@/lib/dates';
import { date, number } from '@/lib/format';
import { nameOf } from '@/lib/membership';
import type { Committee } from '@/lib/songothon';

export default function CommitteesPage() {
  return (
    <Gate module="membership">
      <Committees />
    </Gate>
  );
}

function Committees() {
  const t = useT();
  const { can } = useSession();
  const [regionId, setRegionId] = useState('');
  const [status, setStatus] = useState('');
  const [adding, setAdding] = useState(false);
  const q = useQuery({ queryKey: ['committees', regionId, status], queryFn: () => api<Committee[]>('/admin/songothon/committees', { query: { regionId, status } }) });
  const today = todayIso();
  return (
    <>
      <PageHeader
        title={t('Committees')}
        intro={t('Each committee serves a term, usually one year. Renew it to draft next year’s from the same people, change who changed, then start the new term.')}
        actions={
          can('membership', 'write') ? (
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
              {t('New committee')}
            </button>
          ) : null
        }
      />
      <div className="filters">
        <DivisionSelect value={regionId} onChange={setRegionId} extra={[{ value: 'central', label: t('Central only') }]} />
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('Status')}>
          <option value="">{t('Any status')}</option>
          <option value="active">{t('Current')}</option>
          <option value="draft">{t('Draft')}</option>
          <option value="ended">{t('Ended')}</option>
        </select>
      </div>
      <ErrorBox error={q.error} />
      {!q.data ? (
        q.error ? null : <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('Committee')}</th>
                <th>{t('Division')}</th>
                <th>{t('Term')}</th>
                <th className="right">{t('Members')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link className="row-link" href={`/songothon/committees/${c.id}`}>
                      {nameOf(c.name)}
                    </Link>
                  </td>
                  <td>{c.regionId ? nameOf(c.regionName) : t('Central')}</td>
                  <td className="num">
                    {date(c.startsOn)} – {date(c.endsOn)}
                    {c.status === 'active' && c.endsOn < today ? <div className="err">{t('Term over: renew this committee')}</div> : null}
                  </td>
                  <td className="num right">{number(c.members)}</td>
                  <td>
                    <Badge value={c.status} label={c.status === 'active' ? t('Current') : undefined} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!q.data.length ? <div className="empty">{regionId || status ? t('No committees match.') : t('No committees yet.')}</div> : null}
        </div>
      )}
      {adding ? <CommitteeDialog mode="create" onClose={() => setAdding(false)} /> : null}
    </>
  );
}
