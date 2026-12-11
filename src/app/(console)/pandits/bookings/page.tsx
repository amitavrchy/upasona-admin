'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { RefSelect } from '@/components/ref-select';
import { OffsetPager } from '@/components/tools';
import { ConfirmButton, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, humanize } from '@/lib/format';
import { RefLabel } from '@/components/resource-list';

type Booking = { id: string; panditId: string; userId: string; serviceName: string; date: string; startTime: string; startsAt: string; mode: string; address: string | null; notes: string | null; contactPhone: string | null; status: string; declineReason: string | null; createdAt: string };
const STATUSES = ['requested', 'accepted', 'declined', 'cancelled', 'completed', 'expired'];
const LIMIT = 50;

export default function PanditBookingsPage() {
  return (
    <Gate module="pandits">
      <Bookings />
    </Gate>
  );
}

function Bookings() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [status, setStatus] = useState('requested');
  const [panditId, setPanditId] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const list = useQuery({ queryKey: ['pandit-bookings', status, panditId, offset], queryFn: () => api<Booking[]>('/admin/pandit-bookings', { query: { status: status || undefined, panditId: panditId ?? undefined, limit: LIMIT, offset } }) });
  const act = async (id: string, action: 'accept' | 'decline' | 'cancel', reason?: string) => {
    try {
      await api(`/admin/pandit-bookings/${id}/${action}`, { body: action === 'accept' ? {} : { reason } });
      toast(action === 'accept' ? 'Booking accepted; the user was notified' : action === 'decline' ? 'Booking declined; the user was notified' : 'Booking cancelled');
      qc.invalidateQueries({ queryKey: ['pandit-bookings'] });
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  return (
    <>
      <PageHeader title="Pandit bookings" intro="Requests users sent to pandits. Pandits with an app account answer themselves; for the rest, staff can accept or decline on their behalf after confirming by phone." />
      <div className="filters">
        <select className="select" value={status} onChange={(e) => (setStatus(e.target.value), setOffset(0))} aria-label="Status">
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </select>
        <div style={{ minWidth: 260 }}>
          <RefSelect id="pb-pandit" resource="pandits" value={panditId} onChange={(v) => (setPanditId(v), setOffset(0))} nullable />
        </div>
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
                <th>Pandit</th>
                <th>Service</th>
                <th>Where</th>
                <th>Contact</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((b) => (
                <tr key={b.id}>
                  <td className="num">{dateTime(b.startsAt)}</td>
                  <td>
                    <RefLabel resource="pandits" id={b.panditId} />
                  </td>
                  <td>
                    {b.serviceName}
                    {b.notes ? <div className="muted small">{b.notes}</div> : null}
                  </td>
                  <td>{b.mode === 'online' ? 'Online' : (b.address ?? humanize(b.mode))}</td>
                  <td className="num">{b.contactPhone ?? '—'}</td>
                  <td>
                    <span className={`badge badge-${b.status}`}>{b.status}</span>
                    {b.declineReason ? <div className="muted small">{b.declineReason}</div> : null}
                  </td>
                  <td>
                    {can('pandits', 'write') ? (
                      <div className="actions">
                        {b.status === 'requested' ? (
                          <>
                            <button type="button" className="btn btn-sm btn-primary" onClick={() => act(b.id, 'accept')}>
                              Accept
                            </button>
                            <ConfirmButton small label="Decline" confirm="Decline this request? The user is notified." withReason="Reason (shown to the user)" onConfirm={(r) => act(b.id, 'decline', r)} />
                          </>
                        ) : null}
                        {b.status === 'requested' || b.status === 'accepted' ? (
                          <ConfirmButton small danger label="Cancel" confirm="Cancel this booking? The user and pandit are notified." withReason="Reason" onConfirm={(r) => act(b.id, 'cancel', r)} />
                        ) : null}
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.data?.length ? <div className="empty">No bookings match.</div> : null}
          <OffsetPager offset={offset} limit={LIMIT} count={list.data?.length ?? 0} onChange={setOffset} />
        </div>
      )}
    </>
  );
}
