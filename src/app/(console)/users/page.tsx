'use client';

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useDivisions } from '@/components/songothon';
import { errorText, useSession, useToast } from '@/components/providers';
import { ConfirmButton, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { nameOf } from '@/lib/membership';

type User = { id: string; name: string | null; email: string | null; phone: string | null; role: Role; locale: string; disabled: boolean; lastActiveAt: string | null; createdAt: string; /** Staff limited to one division; null = central. */ scopeRegionId: string | null };
type Role = 'user' | 'super_admin' | 'editor' | 'moderator' | 'content_reviewer';
const ROLES: { value: Role; label: string }[] = [
  { value: 'user', label: 'App user' },
  { value: 'editor', label: 'Editor' },
  { value: 'content_reviewer', label: 'Content reviewer' },
  { value: 'moderator', label: 'Moderator' },
  { value: 'super_admin', label: 'Super admin' },
];
const LIMIT = 50;

export default function UsersPage() {
  return (
    <Gate module="users">
      <Users />
    </Gate>
  );
}

function Users() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can, role: myRole } = useSession();
  const divisions = useDivisions();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const list = useInfiniteQuery({
    queryKey: ['users', q, role],
    queryFn: ({ pageParam }) => api<User[]>('/admin/users', { query: { q: q || undefined, role: role || undefined, limit: LIMIT, before: pageParam ?? undefined } }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.length === LIMIT ? last[last.length - 1].createdAt : null),
  });
  const rows = list.data?.pages.flat() ?? [];
  const update = async (id: string, body: { role?: Role; disabled?: boolean; scopeRegionId?: string | null }, msg: string) => {
    try {
      await api(`/admin/users/${id}`, { method: 'PATCH', body });
      toast(msg);
      qc.invalidateQueries({ queryKey: ['users'] });
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  const canRoles = myRole === 'super_admin';
  return (
    <>
      <PageHeader title="Users" intro="App users and staff. Only a super admin can change roles; disabling someone signs them out everywhere and blocks sign-in. Staff set to a division see and manage only that division's members, dues, funds, donations and events." />
      <div className="filters">
        <input className="input" type="search" placeholder="Name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select className="select" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
          <option value="">Any role</option>
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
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
                <th>Name</th>
                <th>Contact</th>
                <th>Role</th>
                <th>Works for</th>
                <th>Language</th>
                <th>Last active</th>
                <th>Joined</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.name ?? <span className="muted">Unnamed</span>} {u.disabled ? <span className="badge badge-blocked">Disabled</span> : null}
                  </td>
                  <td>
                    {u.email}
                    {u.phone ? <div className="muted small">{u.phone}</div> : null}
                  </td>
                  <td>
                    {canRoles ? (
                      <select className="select" aria-label={`Role of ${u.name ?? u.email ?? u.phone}`} value={u.role} onChange={(e) => update(u.id, { role: e.target.value as Role }, 'Role changed')}>
                        {ROLES.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      ROLES.find((r) => r.value === u.role)?.label
                    )}
                  </td>
                  <td>
                    {u.role === 'user' || u.role === 'super_admin' ? (
                      <span className="muted">{u.role === 'user' ? '—' : 'Every division'}</span>
                    ) : canRoles ? (
                      <select className="select" aria-label={`Division of ${u.name ?? u.email ?? u.phone}`} value={u.scopeRegionId ?? ''} onChange={(e) => update(u.id, { scopeRegionId: e.target.value || null }, 'Division changed')}>
                        <option value="">Central (every division)</option>
                        {(divisions.data ?? []).map((d) => (
                          <option key={d.id} value={d.id}>
                            Only {nameOf(d.name)}
                          </option>
                        ))}
                      </select>
                    ) : u.scopeRegionId ? (
                      nameOf(divisions.data?.find((d) => d.id === u.scopeRegionId)?.name)
                    ) : (
                      'Central'
                    )}
                  </td>
                  <td>{u.locale}</td>
                  <td className="num">{dateTime(u.lastActiveAt)}</td>
                  <td className="num">{dateTime(u.createdAt)}</td>
                  <td>
                    {can('users', 'write') ? (
                      u.disabled ? (
                        <button type="button" className="btn btn-sm" onClick={() => update(u.id, { disabled: false }, 'Account enabled')}>
                          Enable
                        </button>
                      ) : (
                        <ConfirmButton small danger label="Disable" confirm={`Disable ${u.name ?? 'this account'}? They are signed out and cannot sign in until enabled.`} onConfirm={() => update(u.id, { disabled: true }, 'Account disabled')} />
                      )
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length ? <div className="empty">No users match.</div> : null}
          {list.hasNextPage ? (
            <div className="table-foot">
              <button type="button" className="btn btn-sm" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>
                Load more
              </button>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
