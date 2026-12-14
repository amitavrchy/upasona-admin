'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Badge, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api, type Page } from '@/lib/api';
import { dateTime, humanize } from '@/lib/format';

type Delivery = {
  id: string;
  createdAt: string;
  campaignId: string | null;
  campaignName: string | null;
  category: string;
  variant: string | null;
  status: 'sent' | 'failed' | 'skipped' | 'logged';
  reason: string | null;
  title: string | null;
  openedAt: string | null;
  userId: string | null;
  userEmail: string | null;
  userPhone: string | null;
};
const STATUSES = ['sent', 'logged', 'failed', 'skipped'] as const;
const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

export default function DeliveryLogPage() {
  return (
    <Gate module="notifications">
      <Suspense fallback={<Loading />}>
        <DeliveryLog />
      </Suspense>
    </Gate>
  );
}

function DeliveryLog() {
  const params = useSearchParams();
  const [f, setF] = useState({ campaignId: params.get('campaignId') ?? '', status: '', category: params.get('category') ?? '', userId: params.get('userId') ?? '' });
  const query = {
    campaignId: isUuid(f.campaignId) ? f.campaignId : undefined,
    userId: isUuid(f.userId) ? f.userId : undefined,
    status: f.status || undefined,
    category: f.category.trim() || undefined,
    limit: 100,
  };
  const list = useInfiniteQuery({
    queryKey: ['notification-log', query],
    queryFn: ({ pageParam }) => api<Page<Delivery>>('/admin/notifications/log', { query: { ...query, cursor: pageParam } }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  const filtered = Object.values(query).filter((v) => v !== undefined).length > 1;

  return (
    <>
      <PageHeader
        title="Delivery log"
        intro="Every notification attempt, newest first: campaigns and system messages (reminders, bookings, events). Logged means it went to the in-app inbox only (no device or push off); skipped means quiet hours, the daily cap or the person's settings held it back."
      />
      <div className="filters">
        <input className="input" placeholder="Campaign id" aria-label="Campaign id" value={f.campaignId} onChange={(e) => setF({ ...f, campaignId: e.target.value.trim() })} />
        <select className="select" aria-label="Status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </select>
        <input className="input" placeholder="Category, e.g. campaign" aria-label="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
        <input className="input" placeholder="User id" aria-label="User id" value={f.userId} onChange={(e) => setF({ ...f, userId: e.target.value.trim() })} />
      </div>
      <ErrorBox error={list.error} />
      {list.isLoading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>When</th>
                <th>Recipient</th>
                <th>Category</th>
                <th>Campaign</th>
                <th>Variant</th>
                <th>Status</th>
                <th>Opened</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td className="num">{dateTime(d.createdAt)}</td>
                  <td>
                    {d.userEmail ?? d.userPhone ?? <span className="muted">Deleted account</span>}
                    {d.title ? <div className="muted small clip" style={{ maxWidth: 280 }}>{d.title}</div> : null}
                  </td>
                  <td>{humanize(d.category)}</td>
                  <td>
                    {d.campaignId ? (
                      <Link className="row-link" href={`/c/notifications/campaigns/${d.campaignId}`}>
                        {d.campaignName ?? 'Campaign'}
                      </Link>
                    ) : (
                      <span className="muted">System</span>
                    )}
                  </td>
                  <td>{d.variant ?? '—'}</td>
                  <td>
                    <Badge value={d.status === 'logged' ? 'ok' : d.status === 'skipped' ? 'archived' : d.status} label={humanize(d.status)} />
                    {d.reason ? <div className="muted small">{d.reason}</div> : null}
                  </td>
                  <td className="num">{d.openedAt ? dateTime(d.openedAt) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length ? <div className="empty">{filtered ? 'Nothing matches these filters.' : 'No notifications have been sent yet.'}</div> : null}
        </div>
      )}
      <div className="table-foot">
        <span>
          {rows.length} shown{list.hasNextPage ? ', more available' : ''}
        </span>
        {list.hasNextPage ? (
          <button type="button" className="btn btn-sm" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
            {list.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </button>
        ) : null}
      </div>
    </>
  );
}
