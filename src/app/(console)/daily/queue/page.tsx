'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { RefSelect } from '@/components/ref-select';
import { todayIso } from '@/components/tools';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { show } from '@/lib/format';

type Kind = 'mantra' | 'motivation';
type Slot = { state: 'pinned' | 'pinned_unpublished' | 'assigned' | 'auto' | 'gap'; itemId: string | null; label: unknown };
type Queue = { from: string; to: string; poolSize: Record<Kind, number>; days: ({ date: string } & Record<Kind, Slot>)[] };

const STATE: Record<Slot['state'], { label: string; badge: string }> = {
  pinned: { label: 'Scheduled on the item', badge: 'published' },
  pinned_unpublished: { label: 'Scheduled, not published', badge: 'error' },
  assigned: { label: 'Chosen here', badge: 'approved' },
  auto: { label: 'Picked from pool', badge: 'review' },
  gap: { label: 'Pool picks on the day', badge: 'pending' },
};
const EMPTY = { label: 'Nothing to show', badge: 'error' };
const RESOURCE: Record<Kind, string> = { mantra: 'daily/mantras', motivation: 'daily/motivation' };

export default function DailyQueuePage() {
  return (
    <Gate module="daily_content">
      <DailyQueue />
    </Gate>
  );
}

function DailyQueue() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [from, setFrom] = useState(todayIso());
  const [days, setDays] = useState(30);
  const [editing, setEditing] = useState<{ date: string; kind: Kind } | null>(null);
  const q = useQuery({ queryKey: ['daily-queue', from, days], queryFn: () => api<Queue>('/admin/daily/queue', { query: { from, days } }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['daily-queue'] });

  const assign = async (date: string, kind: Kind, itemId: string | null) => {
    try {
      if (itemId) await api(`/admin/daily/assignments/${date}/${kind}`, { method: 'PUT', body: { itemId } });
      else await api(`/admin/daily/assignments/${date}/${kind}`, { method: 'DELETE' });
      toast(itemId ? 'Assigned' : 'Cleared; the pool will fill this day');
      setEditing(null);
      refresh();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  const gaps = q.data?.days.reduce((n, d) => n + (d.mantra.state === 'gap' ? 1 : 0) + (d.motivation.state === 'gap' ? 1 : 0), 0) ?? 0;
  const empty = q.data ? (['mantra', 'motivation'] as const).filter((k) => q.data!.poolSize[k] === 0) : [];
  const stateOf = (kind: Kind, s: Slot) => (s.state === 'gap' && empty.includes(kind) ? EMPTY : STATE[s.state]);

  return (
    <>
      <PageHeader
        title="Daily mantra queue"
        intro="What each day shows and why: scheduled on the item itself, chosen here, or picked automatically from the published pool. Fill gaps before they reach users."
        actions={
          can('daily_content', 'publish') ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                try {
                  const r = await api<{ filled: number }>('/admin/daily/autofill', { body: { from, days } });
                  toast(`Filled ${r.filled} slots from the pool`);
                  refresh();
                } catch (err) {
                  toast(errorText(err), 'error');
                }
              }}
            >
              Fill gaps from pool
            </button>
          ) : null
        }
      />
      <div className="filters">
        <label className="check">
          From <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <select className="select" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Days">
          {[14, 30, 60, 90].map((d) => (
            <option key={d} value={d}>
              {d} days
            </option>
          ))}
        </select>
        {q.data ? (
          <span className="muted small">
            Pool: {q.data.poolSize.mantra} mantras, {q.data.poolSize.motivation} motivational items unscheduled.{' '}
            {gaps ? `${gaps} slots will be picked from the pool when first shown; fill them now to review the choice.` : 'Every slot is decided.'}
            {empty.length ? ` The ${empty.join(' and ')} pool is empty: publish more items.` : ''}
          </span>
        ) : null}
      </div>
      <ErrorBox error={q.error} />
      {!q.data ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Date</th>
                <th>Mantra</th>
                <th>Motivation</th>
              </tr>
            </thead>
            <tbody>
              {q.data.days.map((d) => (
                <tr key={d.date}>
                  <td className="num">{d.date}</td>
                  {(['mantra', 'motivation'] as const).map((kind) => {
                    const s = d[kind];
                    const isEditing = editing?.date === d.date && editing.kind === kind;
                    return (
                      <td key={kind}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className={`badge badge-${stateOf(kind, s).badge}`}>{stateOf(kind, s).label}</span>
                          {s.label ? <span className="deva clip" style={{ maxWidth: 260 }}>{show(s.label)}</span> : null}
                          {can('daily_content', 'publish') && !isEditing ? (
                            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditing({ date: d.date, kind })}>
                              {s.state === 'gap' ? 'Choose' : 'Change'}
                            </button>
                          ) : null}
                          {can('daily_content', 'publish') && (s.state === 'assigned' || s.state === 'auto') && !isEditing ? (
                            <button type="button" className="btn btn-sm btn-ghost" onClick={() => assign(d.date, kind, null)}>
                              Clear
                            </button>
                          ) : null}
                        </div>
                        {isEditing ? (
                          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                            <div style={{ flex: 1 }}>
                              <RefSelect id={`pick-${d.date}-${kind}`} resource={RESOURCE[kind]} value={null} onChange={(v) => v && assign(d.date, kind, v)} />
                            </div>
                            <button type="button" className="btn btn-sm" onClick={() => setEditing(null)}>
                              Cancel
                            </button>
                          </div>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
