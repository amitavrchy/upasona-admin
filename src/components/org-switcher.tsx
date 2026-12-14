'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useT } from './locale';
import { useSession, useToast } from './providers';

type TenantState = { home: string | null; current: string | null; canSwitch: boolean; options: { code: string; name: string; appName: string; status: string }[] };

/**
 * Which organisation the console works in. Main-app staff switch between the main app and any
 * organisation (everything after that — content, members, users, settings — is that one's);
 * an organisation's own staff only see its name.
 */
export function OrgSwitcher() {
  const t = useT();
  const toast = useToast();
  const { tenant } = useSession();
  const [busy, setBusy] = useState(false);
  const state = useQuery({ queryKey: ['org-switcher'], queryFn: () => fetch('/api/tenant').then((r) => r.json() as Promise<TenantState>), staleTime: 60_000 });
  const s = state.data;
  const style = tenant?.primaryColor ? { borderColor: tenant.primaryColor } : undefined;
  if (!s?.canSwitch) {
    return tenant ? (
      <span className="org-pill" style={style} title={t('Organisation')}>
        {tenant.name}
      </span>
    ) : null;
  }
  const switchTo = async (code: string) => {
    setBusy(true);
    const res = await fetch('/api/tenant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code || null }) });
    if (!res.ok) {
      setBusy(false);
      toast(((await res.json().catch(() => ({}))) as { message?: string }).message ?? t('Could not switch'), 'error');
      return;
    }
    // A full reload drops every cached answer from the place we just left.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload drops every cached answer from the organisation we left
    window.location.assign('/');
  };
  return (
    <label className="org-switch" style={style}>
      <span className="sr-only">{t('Working in')}</span>
      <select className="select select-sm" value={s.current ?? ''} disabled={busy} onChange={(e) => void switchTo(e.target.value)} aria-label={t('Working in')}>
        <option value="">{t('Main app')}</option>
        {s.options.map((o) => (
          <option key={o.code} value={o.code}>
            {o.name}
            {o.status === 'suspended' ? ` (${t('paused')})` : ''}
          </option>
        ))}
      </select>
    </label>
  );
}
