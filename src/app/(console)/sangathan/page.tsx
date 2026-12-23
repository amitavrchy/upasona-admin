'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { errorText, useSession, useToast } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { cleanSite, LINKS, SITE_KEYS, type LinkKey, type Profile, type SiteValues, type Text } from '@/lib/site-settings';

const LINK_LABELS: Record<LinkKey, string> = { website: 'Website', facebook: 'Facebook page', youtube: 'YouTube', instagram: 'Instagram', telegram: 'Telegram', twitter: 'X (Twitter)' };

export default function SangathanSettingsPage() {
  return (
    <Gate module="settings">
      <SangathanSettings />
    </Gate>
  );
}

function SangathanSettings() {
  const t = useT();
  const s = useQuery({ queryKey: ['settings'], queryFn: () => api<Record<string, unknown>>('/admin/settings') });
  return (
    <>
      <PageHeader title={t('Songothon and powered-by')} intro={t('The powered-by line and what people read about the organisation on the Songothon tab, the home page and the web footer.')} />
      <ErrorBox error={s.error} />
      {!s.data ? <Loading /> : <Form key={JSON.stringify(SITE_KEYS.map((k) => s.data[k]))} initial={s.data as unknown as SiteValues} />}
    </>
  );
}

/** The same text in Bangla, English and Hindi, side by side. */
function TextFields({ id, label, value, onChange, disabled, max, long }: { id: string; label: string; value: Text; onChange: (v: Text) => void; disabled: boolean; max: number; long?: boolean }) {
  return (
    <>
      {(['bn', 'en', 'hi'] as const).map((l) => {
        const props = { id: `${id}-${l}`, lang: l, value: value[l] ?? '', maxLength: max, disabled };
        return (
          <div key={l} className={`field${long ? ' span-all' : ''}`}>
            <label htmlFor={`${id}-${l}`}>
              {label} ({{ bn: 'বাংলা', en: 'English', hi: 'हिन्दी' }[l]})
            </label>
            {long ? (
              <textarea {...props} className="textarea" rows={3} onChange={(e) => onChange({ ...value, [l]: e.target.value })} />
            ) : (
              <input {...props} className="input" onChange={(e) => onChange({ ...value, [l]: e.target.value })} />
            )}
          </div>
        );
      })}
    </>
  );
}

function Form({ initial }: { initial: SiteValues }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can, tenant } = useSession();
  const [by, setBy] = useState(initial['branding.poweredBy']);
  const [org, setOrg] = useState(initial['sangathan.profile']);
  const [committee, setCommittee] = useState(initial['sangathan.showCommittee']);
  const [busy, setBusy] = useState(false);
  const write = can('settings', 'write');
  const patch = (p: Partial<Profile>) => setOrg({ ...org, ...p });
  const blocked = (by.enabled && !by.text.bn.trim()) || !org.name.bn.trim();

  const save = async () => {
    setBusy(true);
    try {
      const values = cleanSite({ 'branding.poweredBy': by, 'sangathan.profile': org, 'sangathan.showCommittee': committee });
      for (const k of SITE_KEYS) if (JSON.stringify(values[k]) !== JSON.stringify(initial[k])) await api(`/admin/settings/${k}`, { method: 'PUT', body: { value: values[k] } });
      toast(t('Saved'));
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
      qc.invalidateQueries({ queryKey: ['settings'] });
    }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <h2>{t('Powered-by line')}</h2>
        <label className="check">
          <input type="checkbox" checked={by.enabled} disabled={!write} onChange={(e) => setBy({ ...by, enabled: e.target.checked })} /> {t('Show the powered-by line in the apps')}
        </label>
        <div className="grid-form">
          <TextFields id="pb-text" label={t('Text')} value={by.text} onChange={(text) => setBy({ ...by, text })} disabled={!write} max={120} />
          <div className="field span-all">
            <label htmlFor="pb-url">{t('Link when tapped')}</label>
            <input id="pb-url" className="input" type="url" placeholder="https://" value={by.url} disabled={!write} onChange={(e) => setBy({ ...by, url: e.target.value })} />
            <p className="help">{t('Leave empty for plain text without a link.')}</p>
          </div>
        </div>
        <p className="help">{t('Shown at the foot of the web app and on the sign-in page, and at the end of the Today, Songothon and More tabs on phones.')}</p>
      </section>

      {tenant ? (
        <p className="help">{t('This organisation’s app shows the name, about text and contacts set under Organisations instead of the details below.')}</p>
      ) : null}
      <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <h2>{t('About the organisation')}</h2>
        <div className="grid-form">
          <TextFields id="sg-name" label={t('Name')} value={org.name} onChange={(name) => patch({ name })} disabled={!write} max={120} />
          <TextFields id="sg-tag" label={t('Tagline')} value={org.tagline} onChange={(tagline) => patch({ tagline })} disabled={!write} max={200} />
          <TextFields id="sg-mission" label={t('Principles and aims')} value={org.mission} onChange={(mission) => patch({ mission })} disabled={!write} max={1500} long />
          <div className="field span-all">
            <label htmlFor="sg-murl">{t('Page with the full principles')}</label>
            <input id="sg-murl" className="input" type="url" placeholder="https://" value={org.missionUrl} disabled={!write} onChange={(e) => patch({ missionUrl: e.target.value })} />
          </div>
        </div>
      </section>

      <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <h2>{t('Links and contact')}</h2>
        <div className="grid-form">
          {LINKS.map((k) => (
            <div key={k} className="field">
              <label htmlFor={`sg-l-${k}`}>{t(LINK_LABELS[k])}</label>
              <input id={`sg-l-${k}`} className="input" type="url" placeholder="https://" value={org.links[k] ?? ''} disabled={!write} onChange={(e) => patch({ links: { ...org.links, [k]: e.target.value } })} />
            </div>
          ))}
          <div className="field">
            <label htmlFor="sg-phone">{t('Phone')}</label>
            <input id="sg-phone" className="input" type="tel" maxLength={40} value={org.contact.phone} disabled={!write} onChange={(e) => patch({ contact: { ...org.contact, phone: e.target.value } })} />
          </div>
          <div className="field">
            <label htmlFor="sg-email">{t('Email')}</label>
            <input id="sg-email" className="input" type="email" value={org.contact.email} disabled={!write} onChange={(e) => patch({ contact: { ...org.contact, email: e.target.value } })} />
          </div>
          <div className="field span-all">
            <label htmlFor="sg-addr">{t('Address')}</label>
            <input id="sg-addr" className="input" maxLength={300} value={org.contact.address} disabled={!write} onChange={(e) => patch({ contact: { ...org.contact, address: e.target.value } })} />
          </div>
        </div>
      </section>

      <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <h2>{t('Office bearers')}</h2>
        <label className="check">
          <input type="checkbox" checked={committee} disabled={!write} onChange={(e) => setCommittee(e.target.checked)} /> {t('Publish the names and positions of members who hold a role')}
        </label>
        <p className="help">{t('Anyone can then see them on the Songothon tab. Phone numbers and member numbers are never shown. Give a member a role on their page under Members.')}</p>
      </section>

      {write ? (
        <div className="actions">
          <button type="button" className="btn btn-primary" disabled={busy || blocked} onClick={save}>
            {busy ? t('Working…') : t('Save')}
          </button>
          {blocked ? <span className="muted small">{t('The Bangla name and powered-by text are needed.')}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
