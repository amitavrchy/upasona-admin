'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, humanize } from '@/lib/format';
import { ModerateActions } from '../moderate';

type Report = { id: string; reporterId: string; targetType: 'post' | 'answer'; targetId: string; reason: string; note: string | null; status: 'open' | 'actioned' | 'dismissed'; resolvedAt: string | null; createdAt: string };

export default function ForumReportsPage() {
  return (
    <Gate module="forum">
      <Reports />
    </Gate>
  );
}

function Reports() {
  const [status, setStatus] = useState<'' | Report['status']>('open');
  const list = useQuery({ queryKey: ['forum', 'reports', status], queryFn: () => api<Report[]>('/admin/forum/reports', { query: { status: status || undefined, limit: 200 } }) });
  return (
    <>
      <PageHeader title="Forum reports" intro="Every report users sent. Acting on a post or answer resolves all its open reports at once." />
      <div className="filters">
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
          <option value="open">Open</option>
          <option value="actioned">Acted on</option>
          <option value="dismissed">Dismissed</option>
          <option value="">All</option>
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
                <th>Reported</th>
                <th>On</th>
                <th>Reason</th>
                <th>Note</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((r) => (
                <tr key={r.id}>
                  <td className="num">{dateTime(r.createdAt)}</td>
                  <td>{r.targetType === 'post' ? 'Post' : 'Answer'}</td>
                  <td>{humanize(r.reason)}</td>
                  <td>{r.note ?? '—'}</td>
                  <td>
                    <span className={`badge badge-${r.status === 'open' ? 'review' : r.status === 'actioned' ? 'removed' : 'archived'}`}>{r.status}</span>
                  </td>
                  <td>{r.status === 'open' ? <ModerateActions type={r.targetType} id={r.targetId} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.data?.length ? <div className="empty">No reports here.</div> : null}
        </div>
      )}
    </>
  );
}
