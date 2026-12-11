'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { KeyValues } from '@/components/tools';
import { Dialog, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, humanize } from '@/lib/format';

type Entry = { id: number; actorId: string | null; actorName: string | null; actorEmail: string | null; action: string; entityType: string; entityId: string | null; diff: Record<string, unknown> | null; ip: string | null; createdAt: string };
const LIMIT = 100;

export default function AuditPage() {
  return (
    <Gate module="audit">
      <Audit />
    </Gate>
  );
}

function Audit() {
  const [f, setF] = useState({ entityType: '', entityId: '', actorId: '' });
  const [open, setOpen] = useState<Entry | null>(null);
  const query = { entityType: f.entityType || undefined, entityId: f.entityId || undefined, actorId: /^[0-9a-f-]{36}$/i.test(f.actorId) ? f.actorId : undefined, limit: LIMIT };
  const list = useInfiniteQuery({
    queryKey: ['audit', query],
    queryFn: ({ pageParam }) => api<Entry[]>('/admin/audit', { query: { ...query, beforeId: pageParam ?? undefined } }),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => (last.length === LIMIT ? last[last.length - 1].id : null),
  });
  const rows = list.data?.pages.flat() ?? [];
  return (
    <>
      <PageHeader title="Audit log" intro="Every change made through the console and the API by staff: who, what, when and from where. Entries cannot be edited or deleted." />
      <div className="filters">
        <input className="input" placeholder="Content type, e.g. daily_mantra" value={f.entityType} onChange={(e) => setF({ ...f, entityType: e.target.value })} aria-label="Content type" />
        <input className="input" placeholder="Item id" value={f.entityId} onChange={(e) => setF({ ...f, entityId: e.target.value })} aria-label="Item id" />
        <input className="input" placeholder="Staff user id" value={f.actorId} onChange={(e) => setF({ ...f, actorId: e.target.value })} aria-label="Staff user id" />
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
                <th>Who</th>
                <th>Action</th>
                <th>Item</th>
                <th>IP</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className="num">{dateTime(e.createdAt)}</td>
                  <td>
                    {e.actorName ?? e.actorEmail ?? <span className="muted">System</span>}
                    {e.actorName && e.actorEmail ? <div className="muted small">{e.actorEmail}</div> : null}
                  </td>
                  <td>{humanize(e.action)}</td>
                  <td>
                    {humanize(e.entityType)}
                    {e.entityId ? (
                      <div className="muted small clip" style={{ maxWidth: 260 }}>
                        <code>{e.entityId}</code>
                      </div>
                    ) : null}
                  </td>
                  <td className="num">{e.ip ?? '—'}</td>
                  <td>
                    {e.diff ? (
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen(e)}>
                        Details
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length ? <div className="empty">No entries match.</div> : null}
          {list.hasNextPage ? (
            <div className="table-foot">
              <button type="button" className="btn btn-sm" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>
                Load older
              </button>
            </div>
          ) : null}
        </div>
      )}
      {open?.diff ? (
        <Dialog open onOpenChange={(o) => !o && setOpen(null)} title={`${humanize(open.action)} · ${humanize(open.entityType)}`} description={dateTime(open.createdAt)} wide>
          <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
            <KeyValues data={open.diff} />
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
