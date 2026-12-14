'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { errorText, useToast } from '@/components/providers';
import { emptyDraft, TenantForm, type TenantDraft } from '@/components/tenant-form';
import { Gate, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { codeFrom, compact, COPYABLE, FEATURE_NAMES, packageFrom, validCode, type Tenant, type TenantFeature } from '@/lib/tenants';

export default function NewTenantPage() {
  return (
    <Gate module="tenants" action="write">
      <NewTenant />
    </Gate>
  );
}

function NewTenant() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [draft, setDraft] = useState<TenantDraft>(emptyDraft);
  const [code, setCode] = useState('');
  const [codeTouched, setCodeTouched] = useState(false);
  const [copy, setCopy] = useState<TenantFeature[]>(['upasona', 'scripture', 'daily', 'panjika', 'pranayam']);
  const [admin, setAdmin] = useState({ name: '', email: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const effectiveCode = codeTouched ? code : codeFrom(draft.name);

  const create = async () => {
    if (!validCode(effectiveCode)) return toast(t('The code needs 3–30 lowercase letters, digits or dashes, starting with a letter.'), 'error');
    if (!draft.name.trim()) return toast(t('Give the organisation a name.'), 'error');
    // No app name typed: the first word of the organisation's name.
    const appName = draft.branding.appName.trim() || draft.name.trim().split(/[\s,]+/)[0];
    setBusy(true);
    try {
      const created = await api<Tenant>('/admin/tenants', {
        body: {
          code: effectiveCode,
          name: draft.name.trim(),
          branding: { ...compact(draft.branding), appName },
          features: draft.features,
          roles: draft.roles,
          messaging: { ...draft.messaging, signature: draft.messaging.signature?.trim() || undefined },
          build: compact({ ...draft.build, androidPackage: draft.build.androidPackage || packageFrom(effectiveCode) }) ?? {},
          discoverable: draft.discoverable,
          note: draft.note.trim() || null,
          copyContent: copy.filter((f) => draft.features[f]),
          admin: admin.email.trim() || admin.phone.trim() ? compact(admin) : undefined,
        },
      });
      toast(t('Organisation created'));
      router.push(`/tenants/${created.id}`);
    } catch (e) {
      toast(errorText(e), 'error');
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t('New organisation')}
        crumbs={[{ label: t('Organisations'), href: '/tenants' }]}
        intro={t('Creates a separate space for the organisation: its own users, members, content and settings, and its own app.')}
      />
      <TenantForm
        value={draft}
        onChange={setDraft}
        codeField={
          <div className="field">
            <label htmlFor="tn-code">{t('Code')}</label>
            <input
              id="tn-code"
              className="input mono"
              value={effectiveCode}
              onChange={(e) => {
                setCodeTouched(true);
                setCode(e.target.value.toLowerCase());
              }}
            />
            <p className="help">{t('People enter this code in the organisations app, and staff use it to sign in. It can’t be changed later.')}</p>
          </div>
        }
      />
      <section className="panel panel-pad" style={{ display: 'grid', gap: 12, marginTop: 16 }}>
        <div>
          <h2>{t('Start with content from the main app')}</h2>
          <p className="help">{t('Copied once into the organisation; after that it’s theirs to edit. Members, donations, events and forum posts are never copied.')}</p>
        </div>
        <div className="check-grid">
          {COPYABLE.map((f) => (
            <label key={f} className="check">
              <input type="checkbox" checked={copy.includes(f)} disabled={!draft.features[f]} onChange={(e) => setCopy(e.target.checked ? [...copy, f] : copy.filter((x) => x !== f))} /> {t(FEATURE_NAMES[f])}
            </label>
          ))}
        </div>
      </section>
      <section className="panel panel-pad" style={{ display: 'grid', gap: 12, marginTop: 16 }}>
        <div>
          <h2>{t('First admin')}</h2>
          <p className="help">{t('This person can sign in to the organisation’s app and to this console with the organisation code, and manage everything there.')}</p>
        </div>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="ad-name">{t('Name')}</label>
            <input id="ad-name" className="input" value={admin.name} onChange={(e) => setAdmin({ ...admin, name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="ad-email">{t('Email')}</label>
            <input id="ad-email" className="input" type="email" value={admin.email} onChange={(e) => setAdmin({ ...admin, email: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="ad-phone">{t('Phone number with country code')}</label>
            <input id="ad-phone" className="input" type="tel" placeholder="+8801…" value={admin.phone} onChange={(e) => setAdmin({ ...admin, phone: e.target.value })} />
          </div>
        </div>
      </section>
      <div className="actions" style={{ marginTop: 16 }}>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={create}>
          {busy ? t('Setting it up…') : t('Create organisation')}
        </button>
      </div>
    </>
  );
}
