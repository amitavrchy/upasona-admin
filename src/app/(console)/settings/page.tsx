'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';

/** What each setting does, in staff terms. Unknown keys still show, with their key as the label. */
const ABOUT: Record<string, { label: string; help: string; unit?: string }> = {
  'upasona.sunTimes': { label: 'Upasona time by sunrise and sunset', help: 'Easier to edit in the Schedule manager. Minutes from sunrise and sunset; negative = before.' },
  'upasona.missedNudgeDelayMinutes': { label: 'Gentle nudge after a missed upasona', help: 'How long after the session window closes before the reminder with a benefit card is sent.', unit: 'minutes' },
  'upasona.preReminderMinutes': { label: 'Pre-reminder before each session', help: 'The heads-up notification before the alarm.', unit: 'minutes' },
  'upasona.scheduleSyncDays': { label: 'Days of schedule kept on phones', help: 'At least 30 so alarms keep ringing offline.', unit: 'days' },
  'ashtanga.dailyTargets': { label: 'Ashtanga daily targets', help: 'Minutes per limb that count as a full day in the radar chart.' },
  'ashtanga.fullDayLimbs': { label: 'Limbs for a green Ashtanga day', help: 'How many of the eight limbs make a day green in the practice calendar; fewer is yellow, none is red.', unit: 'limbs' },
  'chatbot.enabled': { label: 'Assistant is on', help: 'Turn off to hide the assistant in every app at once.' },
  'chatbot.blockedTopics': { label: 'Topics the assistant declines', help: 'One per line; questions on these get a polite refusal (e.g. astrology, horoscopes).' },
  'chatbot.disclaimer': { label: 'Assistant disclaimer', help: 'Shown above every conversation.' },
  'pranayam.disclaimer': { label: 'Pranayam safety notice', help: 'Shown before every guided session; doctor advice for health conditions.' },
  'forum.autoHideThreshold': { label: 'Forum auto-hide score', help: 'From 0 to 1: posts the filter scores above this are held for review.' },
  'notifications.defaultQuietHours': { label: 'Default quiet hours', help: 'For people who have not set their own; no notifications in this window.' },
  'membership.applicationsOpen': { label: 'Membership applications open', help: 'Easier to edit under Membership settings.' },
  'membership.timezone': { label: 'Membership time zone', help: 'Dues months and reminder days are counted here.' },
  'membership.dueDay': { label: 'Dues due by day', help: 'Day of the month dues should be paid by.' },
  'membership.reminderOffsets': { label: 'Dues reminders before the due day', help: 'Days before the due day a push reminder goes to members who owe; 0 = on the due day. Default [5, 2, 0].' },
  'membership.signupTierCode': { label: 'Membership type for new sign-ups', help: 'Code of the type everyone who signs up joins as (e.g. sodosso); empty = none. Easier under Membership settings.' },
  'premium.graceDays': { label: 'Premium grace days', help: 'Days after a month’s due day (or after joining) premium stays on while that month is unpaid.', unit: 'days' },
  'premium.features': { label: 'Premium-only features', help: 'Easier to edit under Membership settings.' },
  'premium.packages': { label: 'Premium packages (months)', help: 'Month bundles offered on the premium screen.' },
  'premium.benefits': { label: 'What premium includes', help: 'Lines shown on the premium screen: an icon name, a title and a short text per line.' },
  'membership.maxAdvanceMonths': { label: 'Months of dues payable ahead', help: 'How far ahead members may pay.', unit: 'months' },
  'membership.paymentAccounts': { label: 'Where members pay dues', help: 'Easier to edit under Membership settings.' },
  'branding.poweredBy': { label: 'Powered-by line', help: 'Easier to edit under Songothon and powered-by.' },
  'sangathan.profile': { label: 'About the organisation', help: 'Easier to edit under Songothon and powered-by.' },
  'sangathan.showCommittee': { label: 'Publish office bearers', help: 'Easier to edit under Songothon and powered-by.' },
  'app.minSupportedVersion': { label: 'Oldest app version allowed', help: 'Older versions are asked to update.' },
};

export default function SettingsPage() {
  return (
    <Gate module="settings">
      <Settings />
    </Gate>
  );
}

function Settings() {
  const s = useQuery({ queryKey: ['settings'], queryFn: () => api<Record<string, unknown>>('/admin/settings') });
  return (
    <>
      <PageHeader title="Settings" intro="App-wide behaviour. Changes take effect within a minute; public settings are also sent to the apps." />
      <ErrorBox error={s.error} />
      {!s.data ? (
        <Loading />
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {Object.entries(s.data).map(([k, v]) => (
            <SettingRow key={`${k}:${JSON.stringify(v)}`} k={k} value={v} />
          ))}
        </div>
      )}
    </>
  );
}

function SettingRow({ k, value }: { k: string; value: unknown }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const about = ABOUT[k] ?? { label: k, help: '' };
  const isList = Array.isArray(value) && value.every((x) => typeof x === 'string');
  const toText = (v: unknown) => (typeof v === 'number' ? String(v) : isList ? (v as string[]).join('\n') : JSON.stringify(v, null, 2));
  const [text, setText] = useState(toText(value));
  const [bool, setBool] = useState(value === true);
  const save = async () => {
    let next: unknown;
    try {
      next = typeof value === 'boolean' ? bool : typeof value === 'number' ? Number(text) : isList ? text.split('\n').map((x) => x.trim()).filter(Boolean) : JSON.parse(text);
    } catch {
      toast('That is not valid JSON. Check quotes and commas.', 'error');
      return;
    }
    try {
      await api(`/admin/settings/${encodeURIComponent(k)}`, { method: 'PUT', body: { value: next } });
      toast(`${about.label} saved`);
      qc.invalidateQueries({ queryKey: ['settings'] });
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  const editable = can('settings', 'write');
  return (
    <section className="panel panel-pad">
      <label htmlFor={`set-${k}`} className="label" style={{ fontWeight: 600 }}>
        {about.label}
      </label>
      {about.help ? <p className="muted small" style={{ marginBottom: 6 }}>{about.help}</p> : null}
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        {typeof value === 'boolean' ? (
          <label className="check">
            <input id={`set-${k}`} type="checkbox" checked={bool} disabled={!editable} onChange={(e) => setBool(e.target.checked)} /> {bool ? 'On' : 'Off'}
          </label>
        ) : typeof value === 'number' ? (
          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input id={`set-${k}`} type="number" step="any" className="input" style={{ width: 140 }} value={text} disabled={!editable} onChange={(e) => setText(e.target.value)} />
            {about.unit ? <span className="muted">{about.unit}</span> : null}
          </span>
        ) : (
          <textarea id={`set-${k}`} className={`textarea${isList ? '' : ' code'}`} style={{ flex: 1 }} value={text} disabled={!editable} onChange={(e) => setText(e.target.value)} />
        )}
        {editable ? (
          <button type="button" className="btn btn-sm" onClick={save}>
            Save
          </button>
        ) : null}
      </div>
      <div className="muted small" style={{ marginTop: 4 }}>
        <code>{k}</code>
      </div>
    </section>
  );
}
