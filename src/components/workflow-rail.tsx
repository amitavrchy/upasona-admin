'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import type { AdminModule } from '@/lib/resources';
import { errorText, useSession, useToast } from './providers';
import { useT } from './locale';
import { Dialog } from './ui';

type Status = 'draft' | 'review' | 'approved' | 'published' | 'archived';
const STEPS: { status: Status; label: string; hint: string }[] = [
  { status: 'draft', label: 'Draft', hint: 'Being written' },
  { status: 'review', label: 'In review', hint: 'Waiting for a reviewer' },
  { status: 'approved', label: 'Approved', hint: 'Ready to publish' },
  { status: 'published', label: 'Published', hint: 'Live in the apps' },
];

type Move = { to: Status; label: string; action: 'write' | 'review' | 'publish'; primary?: boolean; danger?: boolean; note?: boolean; schedule?: boolean };
const MOVES: Record<Status, Move[]> = {
  draft: [{ to: 'review', label: 'Send for review', action: 'write', primary: true }],
  review: [
    { to: 'approved', label: 'Approve', action: 'review', primary: true, note: true },
    { to: 'draft', label: 'Return to draft', action: 'review', danger: true, note: true },
  ],
  approved: [
    { to: 'published', label: 'Publish', action: 'publish', primary: true, schedule: true },
    { to: 'draft', label: 'Return to draft', action: 'write' },
  ],
  published: [
    { to: 'draft', label: 'Unpublish', action: 'publish', danger: true, note: true },
    { to: 'archived', label: 'Archive', action: 'publish', note: true },
  ],
  archived: [{ to: 'draft', label: 'Restore to draft', action: 'write' }],
};

/** Draft → review → approved → published, with only the moves this role may make. */
export function WorkflowRail({ path, module, row, onChanged }: { path: string; module: AdminModule; row: { id: string; status: Status; publishAt?: string | null; publishedAt?: string | null; version?: number }; onChanged: () => void }) {
  const { can } = useSession();
  const toast = useToast();
  const t = useT();
  const [move, setMove] = useState<Move | null>(null);
  const [note, setNote] = useState('');
  const [publishAt, setPublishAt] = useState('');
  const [busy, setBusy] = useState(false);
  const idx = STEPS.findIndex((s) => s.status === row.status);
  const allowed = MOVES[row.status].filter((m) => can(module, m.action));

  const run = async (m: Move, opts: { note?: string; publishAt?: string } = {}) => {
    setBusy(true);
    try {
      const res = await api<{ status: Status }>(`/admin/${path}/${row.id}/transition`, { body: { to: m.to, note: opts.note || undefined, publishAt: opts.publishAt ? new Date(opts.publishAt).toISOString() : undefined } });
      toast(res.status === 'approved' && m.to === 'published' ? t('Scheduled for publishing') : t('{action} done', { action: t(m.label) }));
      setMove(null);
      setNote('');
      setPublishAt('');
      onChanged();
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rail" aria-label={t('Workflow')}>
      {STEPS.map((s, i) => (
        <div key={s.status} className={`rail-step${row.status === 'archived' ? ' archived' : i < idx ? ' done' : i === idx ? ' current' : ''}`}>
          <strong>{t(s.label)}</strong>
          <span>
            {i === idx && s.status === 'published' && row.publishedAt
              ? t('Since {when}', { when: dateTime(row.publishedAt) })
              : i === idx && s.status === 'approved' && row.publishAt
                ? t('Publishes {when}', { when: dateTime(row.publishAt) })
                : t(s.hint)}
          </span>
        </div>
      ))}
      <div className="rail-bar">
        {row.status === 'archived' ? <span className="badge badge-archived">{t('Archived')}</span> : null}
        {row.version ? <span className="muted small">Version {row.version}</span> : null}
        {allowed.map((m) => (
          <button
            key={m.to}
            type="button"
            disabled={busy}
            className={`btn btn-sm${m.primary ? ' btn-primary' : ''}${m.danger ? ' btn-danger' : ''}`}
            onClick={() => (m.note || m.schedule ? setMove(m) : run(m))}
          >
            {t(m.label)}
          </button>
        ))}
        {!allowed.length ? <span className="muted small">{t('Your role cannot move this item from here.')}</span> : null}
      </div>
      <Dialog open={!!move} onOpenChange={(v) => !v && setMove(null)} title={move ? t(move.label) : ''} description={move?.schedule ? t('Publish now, or pick a time and it goes live then.') : t('The note is kept in the version history.')}>
        <div className="grid-form">
          {move?.schedule ? (
            <div className="field">
              <label htmlFor="publish-at">{t('Publish at (optional)')}</label>
              <input id="publish-at" type="datetime-local" className="input" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} />
            </div>
          ) : null}
          <div className="field span-all">
            <label htmlFor="move-note">{t('Note')}</label>
            <textarea id="move-note" className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder={move?.to === 'draft' ? t('What needs to change') : undefined} />
          </div>
          <div className="actions span-all">
            <button type="button" className={`btn ${move?.danger ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={() => move && run(move, { note, publishAt })}>
              {move?.schedule && publishAt ? t('Schedule') : move ? t(move.label) : ''}
            </button>
          </div>
        </div>
      </Dialog>
    </section>
  );
}
