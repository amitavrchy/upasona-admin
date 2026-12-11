'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { RefLabel } from '@/components/resource-list';
import { OffsetPager } from '@/components/tools';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';

type Review = { id: string; panditId: string; rating: number; comment: string | null; status: 'visible' | 'pending' | 'hidden'; createdAt: string };
const LIMIT = 50;

export default function PanditReviewsPage() {
  return (
    <Gate module="pandits">
      <Reviews />
    </Gate>
  );
}

function Reviews() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [status, setStatus] = useState<'' | Review['status']>('pending');
  const [offset, setOffset] = useState(0);
  const list = useQuery({ queryKey: ['pandit-reviews', status, offset], queryFn: () => api<Review[]>('/admin/pandit-tools/reviews', { query: { status: status || undefined, limit: LIMIT, offset } }) });
  const set = async (id: string, to: 'visible' | 'hidden') => {
    try {
      await api(`/admin/pandit-tools/reviews/${id}`, { method: 'PATCH', body: { status: to } });
      toast(to === 'visible' ? 'Review shown; rating updated' : 'Review hidden; rating updated');
      qc.invalidateQueries({ queryKey: ['pandit-reviews'] });
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  return (
    <>
      <PageHeader title="Pandit reviews" intro="Ratings from people after a completed booking. Reviews with flagged words wait here; only visible reviews count toward a pandit's rating." />
      <div className="filters">
        <select className="select" value={status} onChange={(e) => (setStatus(e.target.value as typeof status), setOffset(0))} aria-label="Status">
          <option value="pending">Waiting for review</option>
          <option value="visible">Visible</option>
          <option value="hidden">Hidden</option>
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
                <th>Written</th>
                <th>Pandit</th>
                <th>Rating</th>
                <th>Comment</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((r) => (
                <tr key={r.id}>
                  <td className="num">{dateTime(r.createdAt)}</td>
                  <td>
                    <RefLabel resource="pandits" id={r.panditId} />
                  </td>
                  <td className="num" aria-label={`${r.rating} of 5`}>
                    {r.rating} / 5
                  </td>
                  <td>{r.comment ?? '—'}</td>
                  <td>
                    <span className={`badge badge-${r.status}`}>{r.status}</span>
                  </td>
                  <td>
                    {can('pandits', 'write') ? (
                      <div className="actions">
                        {r.status !== 'visible' ? (
                          <button type="button" className="btn btn-sm" onClick={() => set(r.id, 'visible')}>
                            Show
                          </button>
                        ) : null}
                        {r.status !== 'hidden' ? (
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => set(r.id, 'hidden')}>
                            Hide
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.data?.length ? <div className="empty">No reviews here.</div> : null}
          <OffsetPager offset={offset} limit={LIMIT} count={list.data?.length ?? 0} onChange={setOffset} />
        </div>
      )}
    </>
  );
}
