'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { errorText, useSession, useToast } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { humanize } from '@/lib/format';

type Matrix = { modules: string[]; actions: string[]; matrix: Record<string, Record<string, string[]>> };
const ROLES = [
  { value: 'editor', label: 'Editor', hint: 'Writes and imports content' },
  { value: 'content_reviewer', label: 'Content reviewer', hint: 'Checks and approves content' },
  { value: 'moderator', label: 'Moderator', hint: 'Community, forum and assistant answers' },
] as const;
const ACTION_LABEL: Record<string, string> = { read: 'View', write: 'Edit', review: 'Review', publish: 'Publish', delete: 'Delete' };

export default function RolesPage() {
  return (
    <Gate module="roles">
      <Roles />
    </Gate>
  );
}

function Roles() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const editable = can('roles', 'write');
  const m = useQuery({ queryKey: ['rbac-matrix'], queryFn: () => api<Matrix>('/admin/rbac/matrix') });
  const toggle = async (role: string, module: string, action: string, on: boolean) => {
    const current = m.data?.matrix[role]?.[module] ?? [];
    let next = on ? [...new Set([...current, action])] : current.filter((a) => a !== action);
    if (on && action !== 'read') next = [...new Set([...next, 'read'])];
    if (!on && action === 'read') next = [];
    qc.setQueryData<Matrix>(['rbac-matrix'], (d) => (d ? { ...d, matrix: { ...d.matrix, [role]: { ...d.matrix[role], [module]: next } } } : d));
    try {
      await api(`/admin/rbac/matrix/${role}/${module}`, { method: 'PUT', body: { actions: next } });
    } catch (err) {
      toast(errorText(err), 'error');
      qc.invalidateQueries({ queryKey: ['rbac-matrix'] });
    }
  };
  return (
    <>
      <PageHeader
        title="Roles and permissions"
        intro="What each staff role can do in each module. Super admins can do everything. Changes apply within a minute; the API checks every request, so hiding a menu item is never the only protection."
      />
      <ErrorBox error={m.error} />
      {!m.data ? (
        <Loading />
      ) : (
        ROLES.map((role) => (
          <section key={role.value} className="section">
            <h2>{role.label}</h2>
            <p className="muted small" style={{ marginBottom: 8 }}>
              {role.hint}
            </p>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Module</th>
                    {m.data.actions.map((a) => (
                      <th key={a} style={{ textAlign: 'center' }}>
                        {ACTION_LABEL[a] ?? humanize(a)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {m.data.modules.map((mod) => {
                    const has = m.data.matrix[role.value]?.[mod] ?? [];
                    return (
                      <tr key={mod}>
                        <td>{humanize(mod)}</td>
                        {m.data.actions.map((a) => (
                          <td key={a} style={{ textAlign: 'center' }}>
                            <input
                              type="checkbox"
                              aria-label={`${role.label}: ${ACTION_LABEL[a] ?? a} ${humanize(mod)}`}
                              checked={has.includes(a)}
                              disabled={!editable}
                              onChange={(e) => toggle(role.value, mod, a, e.target.checked)}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}
    </>
  );
}
