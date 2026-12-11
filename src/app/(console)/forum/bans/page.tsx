'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { ConfirmButton, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { BanDialog } from '../moderate';

type Ban = { ban: { userId: string; until: string | null; reason: string; createdAt: string }; name: string | null; email: string | null };
type UserRow = { id: string; name: string | null; email: string | null; phone: string | null };

export default function ForumBansPage() {
  return (
    <Gate module="forum">
      <Bans />
    </Gate>
  );
}

function Bans() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const bans = useQuery({ queryKey: ['forum', 'bans'], queryFn: () => api<Ban[]>('/admin/forum/bans') });
  const [q, setQ] = useState('');
  const [target, setTarget] = useState<UserRow | null>(null);
  const found = useQuery({ queryKey: ['user-search', q], queryFn: () => api<UserRow[]>('/admin/users', { query: { q, limit: 8 } }), enabled: q.trim().length >= 2 && can('users', 'read') });
  return (
    <>
      <PageHeader title="Forum bans" intro="People who cannot post or answer in the forum. Temporary bans lift by themselves." />
      {can('forum', 'write') && can('users', 'read') ? (
        <div className="panel panel-pad" style={{ marginBottom: 16 }}>
          <label htmlFor="ban-search" className="label">
            Ban someone
          </label>
          <input id="ban-search" className="input" type="search" placeholder="Name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} />
          {found.data?.length ? (
            <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
              {found.data.map((u) => (
                <li key={u.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                  <span>
                    {u.name ?? 'Unnamed'} <span className="muted small">{u.email ?? u.phone}</span>
                  </span>
                  <button type="button" className="btn btn-sm" onClick={() => setTarget(u)}>
                    Ban
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <ErrorBox error={bans.error} />
      {bans.isLoading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Person</th>
                <th>Reason</th>
                <th>Since</th>
                <th>Until</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(bans.data ?? []).map((b) => (
                <tr key={b.ban.userId}>
                  <td>
                    {b.name ?? 'Unnamed'}
                    <div className="muted small">{b.email}</div>
                  </td>
                  <td>{b.ban.reason}</td>
                  <td className="num">{dateTime(b.ban.createdAt)}</td>
                  <td className="num">{b.ban.until ? dateTime(b.ban.until) : 'Until lifted'}</td>
                  <td>
                    {can('forum', 'write') ? (
                      <ConfirmButton
                        small
                        label="Lift ban"
                        confirm="Let this person post in the forum again?"
                        onConfirm={async () => {
                          try {
                            await api(`/admin/forum/bans/${b.ban.userId}`, { method: 'DELETE' });
                            toast('Ban lifted');
                            qc.invalidateQueries({ queryKey: ['forum', 'bans'] });
                          } catch (err) {
                            toast(errorText(err), 'error');
                          }
                        }}
                      />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!bans.data?.length ? <div className="empty">Nobody is banned.</div> : null}
        </div>
      )}
      {target ? <BanDialog user={target} onClose={() => setTarget(null)} /> : null}
    </>
  );
}
