'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { addDaysIso, todayIso, yearFrom } from '@/lib/dates';
import type { CommitteeDetail } from '@/lib/songothon';
import { useT } from './locale';
import { errorText, useSession, useToast } from './providers';
import { DivisionSelect } from './songothon';
import { Dialog } from './ui';

export function useInvalidateCommittees() {
  const qc = useQueryClient();
  return () => {
    // Starting or ending a term also changes the members' roles.
    for (const key of ['committees', 'committee', 'members', 'member', 'member-activity']) void qc.invalidateQueries({ queryKey: [key] });
  };
}

/** New committee, next year's renewal of one, or changing its name and dates. */
export function CommitteeDialog({ mode, committee: c, onClose }: { mode: 'create' | 'renew' | 'edit'; committee?: CommitteeDetail; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const invalidate = useInvalidateCommittees();
  const { division } = useSession();
  const firstStart = mode === 'renew' && c ? addDaysIso(c.endsOn, 1) : (c?.startsOn ?? todayIso());
  const [v, setV] = useState({ bn: c?.name.bn ?? '', en: c?.name.en ?? '', regionId: '', startsOn: firstStart, endsOn: mode === 'edit' && c ? c.endsOn : yearFrom(firstStart), note: mode === 'edit' ? (c?.note ?? '') : '' });
  const [busy, setBusy] = useState(false);
  const title = { create: t('New committee'), renew: t('Renew committee'), edit: t('Edit committee') }[mode];
  const save = async () => {
    setBusy(true);
    try {
      const name = { ...c?.name, bn: v.bn.trim(), en: v.en.trim() || undefined };
      const dates = { startsOn: v.startsOn, endsOn: v.endsOn };
      const note = v.note.trim() || null;
      const saved =
        mode === 'create'
          ? await api<CommitteeDetail>('/admin/songothon/committees', { body: { name, ...dates, note, regionId: v.regionId || undefined } })
          : mode === 'renew'
            ? await api<CommitteeDetail>(`/admin/songothon/committees/${c!.id}/renew`, { body: { name, ...dates } })
            : await api<CommitteeDetail>(`/admin/songothon/committees/${c!.id}`, { method: 'PATCH', body: { name, ...dates, note } });
      toast(mode === 'edit' ? t('Saved') : t('Draft committee created'));
      invalidate();
      onClose();
      if (mode !== 'edit') router.push(`/songothon/committees/${saved.id}`);
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={title} description={mode === 'renew' ? t('Makes a draft with the same people and positions (those still active). Nothing changes until you start the new term.') : undefined}>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="cm-bn">{t('Name (Bangla)')} *</label>
          <input id="cm-bn" className="input" lang="bn" value={v.bn} onChange={(e) => setV({ ...v, bn: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="cm-en">{t('Name (English)')}</label>
          <input id="cm-en" className="input" value={v.en} onChange={(e) => setV({ ...v, en: e.target.value })} />
        </div>
        {mode === 'create' && !division ? (
          <div className="field span-all">
            <label htmlFor="cm-region">{t('Division')}</label>
            <DivisionSelect id="cm-region" value={v.regionId} onChange={(regionId) => setV({ ...v, regionId })} empty={t('Central committee')} />
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="cm-start">{t('Term starts')}</label>
          <input id="cm-start" type="date" className="input" value={v.startsOn} onChange={(e) => setV({ ...v, startsOn: e.target.value, endsOn: e.target.value && mode !== 'edit' ? yearFrom(e.target.value) : v.endsOn })} />
        </div>
        <div className="field">
          <label htmlFor="cm-end">{t('Term ends')}</label>
          <input id="cm-end" type="date" className="input" value={v.endsOn} min={v.startsOn} onChange={(e) => setV({ ...v, endsOn: e.target.value })} />
        </div>
        {mode !== 'renew' ? (
          <div className="field span-all">
            <label htmlFor="cm-note">{t('Note')}</label>
            <textarea id="cm-note" className="textarea" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </div>
        ) : null}
      </div>
      <div className="actions" style={{ marginTop: 14 }}>
        <button type="button" className="btn btn-primary" disabled={busy || !v.bn.trim() || !v.startsOn || v.endsOn <= v.startsOn} onClick={save}>
          {mode === 'edit' ? t('Save') : t('Create draft')}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          {t('Cancel')}
        </button>
      </div>
    </Dialog>
  );
}
