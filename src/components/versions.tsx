'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { errorText, useToast } from './providers';
import { ConfirmButton, Dialog } from './ui';

type Version = { id: string; version: number; status: string; note?: string | null; createdAt: string; actorId?: string | null; snapshot?: Record<string, unknown> };

export function VersionsPanel({ path, id, canRestore, onRestored }: { path: string; id: string; canRestore: boolean; onRestored: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState<Version | null>(null);
  const list = useQuery({ queryKey: ['versions', path, id], queryFn: () => api<Version[]>(`/admin/${path}/${id}/versions`) });
  const snap = useQuery({ queryKey: ['version', path, id, open?.version], queryFn: () => api<Version>(`/admin/${path}/${id}/versions/${open!.version}`), enabled: !!open });
  return (
    <section className="panel panel-pad">
      <h3 style={{ marginBottom: 8 }}>History</h3>
      {list.data?.length ? (
        <ol style={{ display: 'grid', gap: 8 }}>
          {list.data.map((v) => (
            <li key={v.id} className="small">
              <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 0, height: 'auto' }} onClick={() => setOpen(v)}>
                Version {v.version}
              </button>{' '}
              <span className={`badge badge-${v.status}`}>{v.status}</span>
              <div className="muted">
                {dateTime(v.createdAt)}
                {v.note ? `: ${v.note}` : ''}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted small">{list.isLoading ? 'Loading…' : 'No history yet.'}</p>
      )}
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)} title={`Version ${open?.version ?? ''}`} description={open ? dateTime(open.createdAt) : undefined} wide>
        <pre className="textarea code" style={{ whiteSpace: 'pre-wrap', maxHeight: '55vh', overflow: 'auto' }}>
          {snap.data ? JSON.stringify(snap.data.snapshot, null, 2) : 'Loading…'}
        </pre>
        {canRestore && open ? (
          <div className="actions" style={{ marginTop: 12 }}>
            <ConfirmButton
              label="Restore this version"
              confirm="The current content is replaced by this version's fields. The status does not change, and the change is kept in history."
              onConfirm={async () => {
                try {
                  await api(`/admin/${path}/${id}/versions/${open.version}/restore`, { method: 'POST' });
                  toast('Version restored');
                  setOpen(null);
                  onRestored();
                } catch (e) {
                  toast(errorText(e), 'error');
                }
              }}
            />
          </div>
        ) : null}
      </Dialog>
    </section>
  );
}
