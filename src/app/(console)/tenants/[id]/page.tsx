'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { errorText, useSession, useToast } from '@/components/providers';
import { TenantForm, emptyDraft, type TenantDraft } from '@/components/tenant-form';
import { Badge, ConfirmButton, Dialog, ErrorBox, Gate, Loading, PageHeader, Stat } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, number } from '@/lib/format';
import { compact, COPYABLE, FEATURE_NAMES, ROLE_NAMES, STAFF_ROLES, TENANT_FEATURES, type Staff, type StaffRole, type Tenant, type TenantFeature } from '@/lib/tenants';

export default function TenantPage() {
  return (
    <Gate module="tenants">
      <TenantDetail />
    </Gate>
  );
}

const draftOf = (o: Tenant): TenantDraft => {
  const base = emptyDraft();
  return {
    name: o.name,
    branding: { ...base.branding, ...o.branding, contact: { ...o.branding.contact } },
    features: Object.fromEntries(TENANT_FEATURES.map((f) => [f, o.features[f] !== false])) as Record<TenantFeature, boolean>,
    roles: Object.fromEntries(STAFF_ROLES.map((r) => [r, o.roles[r] !== false])) as Record<StaffRole, boolean>,
    messaging: { ...base.messaging, ...o.messaging },
    build: { ...o.build },
    discoverable: o.discoverable,
    note: o.note ?? '',
  };
};

function TenantDetail() {
  const { id } = useParams<{ id: string }>();
  const q = useQuery({ queryKey: ['tenant', id], queryFn: () => api<Tenant>(`/admin/tenants/${id}`) });
  if (!q.data) return q.error ? <ErrorBox error={q.error} /> : <Loading />;
  return <Loaded key={`${q.data.lastMigration}-${q.data.status}`} o={q.data} />;
}

function Loaded({ o }: { o: Tenant }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const write = can('tenants', 'write');
  const [draft, setDraft] = useState(() => draftOf(o));
  const [busy, setBusy] = useState(false);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['tenant', o.id] });
    void qc.invalidateQueries({ queryKey: ['tenants'] });
    void qc.invalidateQueries({ queryKey: ['org-switcher'] });
  };
  const call = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      toast(done);
      refresh();
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    call(
      () =>
        api(`/admin/tenants/${o.id}`, {
          method: 'PATCH',
          body: {
            name: draft.name.trim(),
            branding: { ...compact(draft.branding), appName: draft.branding.appName.trim() || o.branding.appName },
            features: draft.features,
            roles: draft.roles,
            messaging: { ...draft.messaging, signature: draft.messaging.signature?.trim() ?? '' },
            build: compact(draft.build) ?? {},
            discoverable: draft.discoverable,
            note: draft.note.trim() || null,
          },
        }),
      t('Saved'),
    );
  const workIn = async () => {
    const res = await fetch('/api/tenant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: o.code }) });
    if (!res.ok) return toast(t('Could not switch'), 'error');
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload drops every cached answer from the organisation we left
    window.location.assign('/');
  };

  return (
    <>
      <PageHeader
        title={o.name}
        crumbs={[{ label: t('Organisations'), href: '/tenants' }]}
        intro={
          <>
            {t('Code')} <span className="mono">{o.code}</span> · <Badge value={o.status === 'suspended' ? 'suspended-org' : o.status} label={t(o.status === 'suspended' ? 'Paused' : 'Active')} />
          </>
        }
        actions={
          <>
            <button type="button" className="btn" onClick={() => void workIn()}>
              {t('Work in this organisation')}
            </button>
            {write ? (
              o.status === 'active' ? (
                <ConfirmButton
                  label={t('Pause app')}
                  confirm={t('Pause {name}? Its app stops working (people see a “paused” screen) until you resume it. Nothing is deleted.', { name: o.name })}
                  danger
                  onConfirm={() => call(() => api(`/admin/tenants/${o.id}`, { method: 'PATCH', body: { status: 'suspended' } }), t('Paused'))}
                />
              ) : (
                <button type="button" className="btn" disabled={busy} onClick={() => void call(() => api(`/admin/tenants/${o.id}`, { method: 'PATCH', body: { status: 'active' } }), t('Resumed'))}>
                  {t('Resume app')}
                </button>
              )
            ) : null}
          </>
        }
      />
      <dl className="stat-row" style={{ marginBottom: 16 }}>
        <Stat label={t('Users')} value={number(o.stats?.users)} />
        <Stat label={t('Active this week')} value={number(o.stats?.active7d)} />
        <Stat label={t('Staff')} value={number(o.stats?.staff)} />
        <Stat label={t('Active members')} value={number(o.stats?.members)} />
        <Stat
          label={t('Database')}
          value={
            o.upToDate ? (
              t('Up to date')
            ) : (
              <button type="button" className="btn btn-sm" disabled={busy || !write} onClick={() => void call(() => api(`/admin/tenants/${o.id}/migrate`, { method: 'POST' }), t('Updated'))}>
                {t('Update now')}
              </button>
            )
          }
        />
      </dl>

      <AppAccess o={o} />
      <StaffPanel o={o} write={write} />
      <TenantForm value={draft} onChange={setDraft} readOnly={!write} />
      {write ? (
        <div className="actions" style={{ marginTop: 16, position: 'sticky', bottom: 12 }}>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>
            {busy ? t('Working…') : t('Save changes')}
          </button>
        </div>
      ) : null}
      {write ? <CopyContent o={o} /> : null}
    </>
  );
}

/** How people get the organisation's app. */
function AppAccess({ o }: { o: Tenant }) {
  const t = useT();
  return (
    <section className="panel panel-pad" style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
      <h2>{t('The organisation’s app')}</h2>
      <p>
        {t('Shared organisations app: people open it and enter the code')} <strong className="mono">{o.code}</strong>
        {o.discoverable ? ` ${t('(or find it by name)')}` : ''}.
      </p>
      <p>
        {t('Own app: build it with')} <code className="mono">tool/tenant_build.sh {o.code} apk</code> {t('in the mobile project. It takes the name, package and colour from here.')}
      </p>
      <p className="help">
        {t('Staff sign in to this console with the code')} <span className="mono">{o.code}</span> {t('under “Signing in to an organisation?”.')}
      </p>
    </section>
  );
}

function StaffPanel({ o, write }: { o: Tenant; write: boolean }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const staff = useQuery({ queryKey: ['tenant-staff', o.id], queryFn: () => api<Staff[]>(`/admin/tenants/${o.id}/staff`) });
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'moderator' as StaffRole });
  const setRole = async (userId: string, role: StaffRole | 'user') => {
    try {
      await api(`/admin/tenants/${o.id}/staff/${userId}`, { method: 'PATCH', body: { role } });
      toast(t('Saved'));
      void qc.invalidateQueries({ queryKey: ['tenant-staff', o.id] });
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };
  return (
    <section className="panel panel-pad" style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
      <div className="actions" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2>{t('Staff')}</h2>
          <p className="help">{t('Admins, editors, moderators and reviewers of this organisation. They sign in to its app or to this console with the organisation code.')}</p>
        </div>
        {write ? (
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            {t('Add staff')}
          </button>
        ) : null}
      </div>
      <ErrorBox error={staff.error} />
      {staff.data ? (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('Name')}</th>
                <th>{t('Email or phone')}</th>
                <th>{t('Role')}</th>
                <th>{t('Last active')}</th>
              </tr>
            </thead>
            <tbody>
              {staff.data.map((s) => (
                <tr key={s.id}>
                  <td>{s.name ?? '—'}</td>
                  <td>{[s.email, s.phone].filter(Boolean).join(' · ') || '—'}</td>
                  <td>
                    <select className="select select-sm" value={s.role} disabled={!write} aria-label={t('Role')} onChange={(e) => void setRole(s.id, e.target.value as StaffRole | 'user')}>
                      {[...STAFF_ROLES, 'user' as const].map((r) => (
                        <option key={r} value={r}>
                          {t(ROLE_NAMES[r])}
                          {r !== 'user' && o.roles[r] === false ? ` (${t('off here')})` : ''}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{s.lastActiveAt ? dateTime(s.lastActiveAt) : t('Not yet')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Dialog open={adding} onOpenChange={setAdding} title={t('Add staff')} description={t('An account is made for them if they haven’t used the organisation’s app yet.')}>
        <form
          className="grid-form"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api(`/admin/tenants/${o.id}/staff`, { body: compact(form) });
              toast(t('Added'));
              setAdding(false);
              setForm({ name: '', email: '', phone: '', role: 'moderator' });
              void qc.invalidateQueries({ queryKey: ['tenant-staff', o.id] });
            } catch (err) {
              toast(errorText(err), 'error');
            }
          }}
        >
          <div className="field">
            <label htmlFor="st-name">{t('Name')}</label>
            <input id="st-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="st-email">{t('Email')}</label>
            <input id="st-email" className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="st-phone">{t('Phone number with country code')}</label>
            <input id="st-phone" className="input" type="tel" placeholder="+8801…" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="st-role">{t('Role')}</label>
            <select id="st-role" className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}>
              {STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(ROLE_NAMES[r])}
                </option>
              ))}
            </select>
          </div>
          <div className="actions span-all">
            <button className="btn btn-primary" disabled={!form.email.trim() && !form.phone.trim()}>
              {t('Add')}
            </button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}

function CopyContent({ o }: { o: Tenant }) {
  const t = useT();
  const toast = useToast();
  const [chosen, setChosen] = useState<TenantFeature[]>([]);
  const [busy, setBusy] = useState(false);
  return (
    <section className="panel panel-pad" style={{ display: 'grid', gap: 12, marginTop: 16 }}>
      <div>
        <h2>{t('Copy content from the main app')}</h2>
        <p className="help">{t('Fills only what the organisation has nothing of yet, so nothing it wrote is overwritten or doubled.')}</p>
      </div>
      <div className="check-grid">
        {COPYABLE.map((f) => (
          <label key={f} className="check">
            <input type="checkbox" checked={chosen.includes(f)} onChange={(e) => setChosen(e.target.checked ? [...chosen, f] : chosen.filter((x) => x !== f))} /> {t(FEATURE_NAMES[f])}
          </label>
        ))}
      </div>
      <div className="actions">
        <button
          type="button"
          className="btn"
          disabled={busy || !chosen.length}
          onClick={async () => {
            setBusy(true);
            try {
              const res = await api<{ copied: Record<string, number> }>(`/admin/tenants/${o.id}/copy-content`, { method: 'POST', body: { features: chosen } });
              const rows = Object.values(res.copied).reduce((a, b) => a + b, 0);
              toast(t('Copied {n} items', { n: rows }));
              setChosen([]);
            } catch (e) {
              toast(errorText(e), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? t('Working…') : t('Copy')}
        </button>
      </div>
    </section>
  );
}
