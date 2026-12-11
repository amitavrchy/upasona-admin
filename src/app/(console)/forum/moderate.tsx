'use client';

import { useQueryClient } from '@tanstack/react-query';
import { errorText, useSession, useToast } from '@/components/providers';
import { useState } from 'react';
import { ConfirmButton, Dialog } from '@/components/ui';
import { api } from '@/lib/api';

/** Approve / hide / remove a post or answer; used by the queue and the reports list. */
export function ModerateActions({ type, id, onDone }: { type: 'post' | 'answer'; id: string; onDone?: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  if (!can('forum', 'write')) return null;
  const run = async (action: 'approve' | 'hide' | 'remove', reason?: string) => {
    try {
      await api(`/admin/forum/${type}/${id}/moderate`, { body: { action, reason } });
      toast(action === 'approve' ? 'Approved; reports dismissed' : action === 'hide' ? 'Hidden from the forum' : 'Removed; the author was told');
      qc.invalidateQueries({ queryKey: ['forum'] });
      onDone?.();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  return (
    <div className="actions">
      <button type="button" className="btn btn-sm btn-primary" onClick={() => run('approve')}>
        Approve
      </button>
      <ConfirmButton small label="Hide" confirm="Hide it from the forum? It is kept and can be approved later." withReason="Reason (for the record)" onConfirm={(r) => run('hide', r)} />
      <ConfirmButton small danger label="Remove" confirm="Remove it for good? The author is notified." withReason="Reason (shown to the author)" onConfirm={(r) => run('remove', r)} />
    </div>
  );
}

export function BanDialog({ user, onClose }: { user: { id: string; name: string | null }; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('7');
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Ban ${user.name ?? 'this user'} from the forum`} description="They can still use the rest of the app.">
      <div className="grid-form">
        <div className="field">
          <label htmlFor="ban-days">Length</label>
          <select id="ban-days" className="select" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="1">1 day</option>
            <option value="7">7 days</option>
            <option value="30">30 days</option>
            <option value="">Until lifted</option>
          </select>
        </div>
        <div className="field span-all">
          <label htmlFor="ban-reason" className="req">
            Reason
          </label>
          <textarea id="ban-reason" className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </div>
      <div className="actions" style={{ marginTop: 14 }}>
        <button
          type="button"
          className="btn btn-danger"
          disabled={reason.trim().length < 2}
          onClick={async () => {
            try {
              await api(`/admin/forum/bans/${user.id}`, { method: 'PUT', body: { reason, until: days ? new Date(Date.now() + Number(days) * 86_400_000).toISOString() : null } });
              toast('Banned from the forum');
              qc.invalidateQueries({ queryKey: ['forum'] });
              onClose();
            } catch (err) {
              toast(errorText(err), 'error');
            }
          }}
        >
          Ban
        </button>
      </div>
    </Dialog>
  );
}
