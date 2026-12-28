'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { errorText, useSession, useToast } from '@/components/providers';
import { ErrorBox, Loading } from '@/components/ui';
import { api } from '@/lib/api';
import { fromParts, moveMinutes, toParts, type SunInfo, type SunTimes } from '@/lib/sun-times';

type Day = { morning: { sun: SunInfo | null } | null; evening: { sun: SunInfo | null } | null };

/** Whether upasona times follow sunrise and sunset, and how many minutes before or after. */
export function SunTimesPanel({ today }: { today?: { day: Day; timezone: string } }) {
  const t = useT();
  const q = useQuery({ queryKey: ['schedule', 'sun-times'], queryFn: () => api<SunTimes>('/admin/upasona/sun-times') });
  return (
    <section className="panel panel-pad" style={{ marginBottom: 16 }} aria-labelledby="sun-h">
      <h2 id="sun-h" style={{ marginBottom: 6 }}>
        {t('Upasona time')}
      </h2>
      <ErrorBox error={q.error} />
      {q.data ? <SunTimesForm key={JSON.stringify(q.data)} value={q.data} today={today} /> : q.isLoading ? <Loading /> : null}
    </section>
  );
}

function SunTimesForm({ value, today }: { value: SunTimes; today?: { day: Day; timezone: string } }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [enabled, setEnabled] = useState(value.enabled);
  const [morning, setMorning] = useState(toParts(value.morningOffsetMinutes));
  const [evening, setEvening] = useState(toParts(value.eveningOffsetMinutes));
  const [busy, setBusy] = useState(false);
  const editable = can('upasona', 'write');

  const row = (id: string, label: string, event: string, [before, after]: [string, string], parts: typeof morning, set: typeof setMorning, sun?: SunInfo | null) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input id={id} type="number" min={0} max={180} step={1} required className="input" style={{ width: 90 }} value={parts.minutes} disabled={!editable || !enabled} onChange={(e) => set({ ...parts, minutes: e.target.value })} />
        <span>{t('minutes')}</span>
        <select className="select" style={{ width: 'auto' }} aria-label={`${label}: ${t('before or after')}`} value={parts.side} disabled={!editable || !enabled} onChange={(e) => set({ ...parts, side: e.target.value as 'before' | 'after' })}>
          <option value="before">{before}</option>
          <option value="after">{after}</option>
        </select>
      </div>
      {enabled && sun && today ? (
        <span className="muted small">
          {t('Today: {event} {sun}, upasona {time}', { event, sun: moveMinutes(sun.at, 0, today.timezone), time: moveMinutes(sun.at, fromParts(parts), today.timezone) })}
        </span>
      ) : null}
    </div>
  );

  return (
    <form
      className="grid-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api('/admin/upasona/sun-times', { method: 'PUT', body: { enabled, morningOffsetMinutes: fromParts(morning), eveningOffsetMinutes: fromParts(evening) } });
          toast(t('Upasona time saved'));
          await qc.invalidateQueries({ queryKey: ['schedule'] });
        } catch (err) {
          toast(errorText(err), 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="check span-all">
        <input type="checkbox" checked={enabled} disabled={!editable} onChange={(e) => setEnabled(e.target.checked)} /> {t('Follow sunrise and sunset')}
      </label>
      <p className="muted small span-all" style={{ margin: 0 }}>
        {enabled
          ? t('Worked out for every day from the location of each region. Times typed below or imported are not used; an entry still chooses the session and how long it stays open.')
          : t('People get the times typed below for each day and region.')}
      </p>
      {row('sun-m', t('Morning upasona'), t('sunrise'), [t('before sunrise'), t('after sunrise')], morning, setMorning, today?.day.morning?.sun)}
      {row('sun-e', t('Evening upasona'), t('sunset'), [t('before sunset'), t('after sunset')], evening, setEvening, today?.day.evening?.sun)}
      {editable ? (
        <div className="actions span-all">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? t('Saving…') : t('Save')}
          </button>
        </div>
      ) : null}
    </form>
  );
}
