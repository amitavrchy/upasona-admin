'use client';

import type { ReactNode } from 'react';
import { useT } from './locale';
import { FEATURE_NAMES, ROLE_NAMES, STAFF_ROLES, TENANT_FEATURES, type Branding, type Messaging, type StaffRole, type TenantFeature } from '@/lib/tenants';

export type TenantDraft = {
  name: string;
  branding: Branding;
  features: Record<TenantFeature, boolean>;
  roles: Record<StaffRole, boolean>;
  messaging: Messaging;
  build: { androidPackage?: string; iosBundleId?: string };
  discoverable: boolean;
  note: string;
};

export const emptyDraft = (): TenantDraft => ({
  name: '',
  branding: { appName: '', title: { bn: '' }, tagline: { bn: '' }, about: { bn: '' }, primaryColor: '#c2410c', defaultLanguage: 'bn', contact: {} },
  features: Object.fromEntries(TENANT_FEATURES.map((f) => [f, true])) as Record<TenantFeature, boolean>,
  roles: { super_admin: true, editor: true, moderator: true, content_reviewer: true },
  messaging: { sms: true, whatsapp: true, moderators: true, countryCode: '880', signature: '' },
  build: {},
  discoverable: false,
  note: '',
});

function Section({ title, help, children }: { title: string; help?: string; children: ReactNode }) {
  return (
    <section className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
      <div>
        <h2>{title}</h2>
        {help ? <p className="help">{help}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Everything about an organisation's app that the admin can change. */
export function TenantForm({ value, onChange, readOnly, codeField }: { value: TenantDraft; onChange: (v: TenantDraft) => void; readOnly?: boolean; codeField?: ReactNode }) {
  const t = useT();
  const b = value.branding;
  const set = (patch: Partial<TenantDraft>) => onChange({ ...value, ...patch });
  const brand = (patch: Partial<Branding>) => set({ branding: { ...b, ...patch } });
  const contact = (k: keyof NonNullable<Branding['contact']>, v: string) => brand({ contact: { ...b.contact, [k]: v } });
  const loc = (k: 'title' | 'tagline' | 'about', lang: 'bn' | 'en', v: string) => brand({ [k]: { bn: '', ...b[k], [lang]: v } });
  const input = (id: string, label: string, v: string | undefined, on: (v: string) => void, extra: { placeholder?: string; help?: string; type?: string; span?: boolean } = {}) => (
    <div className={`field${extra.span ? ' span-all' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input id={id} className="input" type={extra.type ?? 'text'} value={v ?? ''} placeholder={extra.placeholder} disabled={readOnly} onChange={(e) => on(e.target.value)} />
      {extra.help ? <p className="help">{extra.help}</p> : null}
    </div>
  );
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Section title={t('Name and look')} help={t('What people see in the organisation’s app: its name on the phone, the title, colours and logo.')}>
        <div className="grid-form">
          {input('tn-name', t('Organisation name'), value.name, (v) => set({ name: v }), { placeholder: 'Shanti Sangha, Dhaka' })}
          {codeField}
          {input('tn-app', t('App name'), b.appName, (v) => brand({ appName: v }), { placeholder: 'Shanti', help: t('Under the icon on the phone (keep it short) and in the app bar.') })}
          {input('tn-title-bn', t('Title (Bangla)'), b.title?.bn, (v) => loc('title', 'bn', v))}
          {input('tn-title-en', t('Title (English)'), b.title?.en, (v) => loc('title', 'en', v))}
          {input('tn-tag-bn', t('Tagline (Bangla)'), b.tagline?.bn, (v) => loc('tagline', 'bn', v))}
          {input('tn-tag-en', t('Tagline (English)'), b.tagline?.en, (v) => loc('tagline', 'en', v))}
          <div className="field">
            <label htmlFor="tn-color">{t('Main colour')}</label>
            <input id="tn-color" className="input" type="color" value={b.primaryColor ?? '#c2410c'} disabled={readOnly} onChange={(e) => brand({ primaryColor: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="tn-color2">{t('Second colour')}</label>
            <input id="tn-color2" className="input" type="color" value={b.secondaryColor ?? '#1e3a8a'} disabled={readOnly} onChange={(e) => brand({ secondaryColor: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="tn-lang">{t('Default language')}</label>
            <select id="tn-lang" className="select" value={b.defaultLanguage ?? 'bn'} disabled={readOnly} onChange={(e) => brand({ defaultLanguage: e.target.value as 'bn' | 'en' | 'hi' })}>
              <option value="bn">বাংলা</option>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>
          {input('tn-logo', t('Logo URL'), b.logoUrl, (v) => brand({ logoUrl: v }), { type: 'url', placeholder: 'https://…/logo.png', help: t('A square PNG works best. Shown on the app’s home and about screens.') })}
          {input('tn-icon', t('App icon URL'), b.iconUrl, (v) => brand({ iconUrl: v }), { type: 'url', placeholder: 'https://…/icon-1024.png', help: t('1024×1024 PNG used when building the organisation’s own app.') })}
          <div className="field span-all">
            <label htmlFor="tn-about-bn">{t('About (Bangla)')}</label>
            <textarea id="tn-about-bn" className="textarea" rows={3} value={b.about?.bn ?? ''} disabled={readOnly} onChange={(e) => loc('about', 'bn', e.target.value)} />
          </div>
          <div className="field span-all">
            <label htmlFor="tn-about-en">{t('About (English)')}</label>
            <textarea id="tn-about-en" className="textarea" rows={3} value={b.about?.en ?? ''} disabled={readOnly} onChange={(e) => loc('about', 'en', e.target.value)} />
          </div>
        </div>
      </Section>

      <Section title={t('Contact details')} help={t('Shown on the app’s “About us” screen with buttons to call, message or open the map.')}>
        <div className="grid-form">
          {input('tn-phone', t('Phone'), b.contact?.phone, (v) => contact('phone', v), { type: 'tel' })}
          {input('tn-wa', t('WhatsApp'), b.contact?.whatsapp, (v) => contact('whatsapp', v), { type: 'tel' })}
          {input('tn-email', t('Email'), b.contact?.email, (v) => contact('email', v), { type: 'email' })}
          {input('tn-web', t('Website'), b.contact?.website, (v) => contact('website', v), { type: 'url' })}
          {input('tn-fb', t('Facebook page'), b.contact?.facebook, (v) => contact('facebook', v), { type: 'url' })}
          {input('tn-map', t('Map link'), b.contact?.mapUrl, (v) => contact('mapUrl', v), { type: 'url' })}
          {input('tn-addr', t('Address'), b.contact?.address, (v) => contact('address', v), { span: true })}
        </div>
      </Section>

      <Section title={t('Features')} help={t('Turned-off features disappear from the organisation’s app and their API closes. Content admin stays open so you can prepare it first.')}>
        <div className="check-grid">
          {TENANT_FEATURES.map((f) => (
            <label key={f} className="check">
              <input type="checkbox" checked={value.features[f]} disabled={readOnly} onChange={(e) => set({ features: { ...value.features, [f]: e.target.checked } })} /> {t(FEATURE_NAMES[f])}
            </label>
          ))}
        </div>
      </Section>

      <Section title={t('Staff roles')} help={t('Roles the organisation may use. Turning one off makes everyone holding it a plain user there until it’s turned back on.')}>
        <div className="check-grid">
          {STAFF_ROLES.map((r) => (
            <label key={r} className="check">
              <input type="checkbox" checked={value.roles[r]} disabled={readOnly} onChange={(e) => set({ roles: { ...value.roles, [r]: e.target.checked } })} /> {t(ROLE_NAMES[r])}
            </label>
          ))}
        </div>
      </Section>

      <Section title={t('Messaging')} help={t('Staff message people from their own phone: the SMS app or WhatsApp opens with the number and text filled in, and they press send. No SMS gateway is used.')}>
        <div className="check-grid">
          <label className="check">
            <input type="checkbox" checked={value.messaging.sms} disabled={readOnly} onChange={(e) => set({ messaging: { ...value.messaging, sms: e.target.checked } })} /> {t('SMS')}
          </label>
          <label className="check">
            <input type="checkbox" checked={value.messaging.whatsapp} disabled={readOnly} onChange={(e) => set({ messaging: { ...value.messaging, whatsapp: e.target.checked } })} /> {t('WhatsApp')}
          </label>
          <label className="check">
            <input type="checkbox" checked={value.messaging.moderators} disabled={readOnly} onChange={(e) => set({ messaging: { ...value.messaging, moderators: e.target.checked } })} /> {t('Moderators may message people')}
          </label>
        </div>
        <div className="grid-form">
          {input('tn-cc', t('Country calling code'), value.messaging.countryCode, (v) => set({ messaging: { ...value.messaging, countryCode: v.replace(/\D/g, '') } }), { help: t('Turns local numbers (01…) into WhatsApp numbers. Bangladesh 880, India 91.') })}
          {input('tn-sig', t('Signature'), value.messaging.signature, (v) => set({ messaging: { ...value.messaging, signature: v } }), { placeholder: '— Shanti Sangha', help: t('Added to the end of every message.') })}
        </div>
      </Section>

      <Section title={t('Own app build')} help={t('For publishing the organisation’s own app in the stores. Leave empty if it uses the shared organisations app with its code.')}>
        <div className="grid-form">
          {input('tn-android', t('Android package'), value.build.androidPackage, (v) => set({ build: { ...value.build, androidPackage: v } }), { placeholder: 'org.shantisangha.app' })}
          {input('tn-ios', t('iOS bundle ID'), value.build.iosBundleId, (v) => set({ build: { ...value.build, iosBundleId: v } }), { placeholder: 'org.shantisangha.app' })}
        </div>
        <label className="check">
          <input type="checkbox" checked={value.discoverable} disabled={readOnly} onChange={(e) => set({ discoverable: e.target.checked })} /> {t('List it in the shared app’s “Find your organisation” search')}
        </label>
      </Section>

      <Section title={t('Internal note')}>
        <textarea className="textarea" rows={2} aria-label={t('Internal note')} value={value.note} disabled={readOnly} onChange={(e) => set({ note: e.target.value })} />
      </Section>
    </div>
  );
}
