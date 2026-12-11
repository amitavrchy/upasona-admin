'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { ErrorBox, Loading, PageHeader } from '@/components/ui';
import { useSession } from '@/components/providers';
import { api } from '@/lib/api';
import { dateTime, humanize } from '@/lib/format';
import { resourceByPath } from '@/lib/resources';

type Item = { entityType: string; module: string; path: string | null; id: string; label: string; version: number | null; updatedAt: string };

export default function ReviewQueuePage() {
  const { types } = useSession();
  const [type, setType] = useState('');
  const queue = useQuery({ queryKey: ['review-queue', type], queryFn: () => api<Item[]>('/admin/content/review', { query: { entityType: type || undefined, limit: 200 } }), refetchInterval: 60_000 });
  const reviewable = types.filter((t) => t.workflow);
  return (
    <>
      <PageHeader title="Review queue" intro="Everything waiting for a reviewer, across the modules your role can review. Open an item to approve it or return it with a note." />
      <div className="filters">
        <select className="select" aria-label="Content type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All content types</option>
          {reviewable.map((t) => (
            <option key={t.entityType} value={t.entityType}>
              {(t.path && resourceByPath(t.path)?.title) ?? humanize(t.entityType)}
            </option>
          ))}
        </select>
      </div>
      <ErrorBox error={queue.error} />
      {queue.isLoading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Item</th>
                <th>Type</th>
                <th>Version</th>
                <th>Sent for review</th>
              </tr>
            </thead>
            <tbody>
              {(queue.data ?? []).map((i) => (
                <tr key={`${i.entityType}-${i.id}`}>
                  <td>
                    {i.path ? (
                      <Link className="row-link" href={`/c/${i.path}/${i.id}`}>
                        {i.label}
                      </Link>
                    ) : (
                      i.label
                    )}
                  </td>
                  <td>{(i.path && resourceByPath(i.path)?.title) ?? humanize(i.entityType)}</td>
                  <td className="num">{i.version ?? '—'}</td>
                  <td>{dateTime(i.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!queue.data?.length ? <div className="empty">Nothing is waiting for review.</div> : null}
        </div>
      )}
    </>
  );
}
