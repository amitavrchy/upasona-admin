'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { NAV } from '@/lib/resources';
import { humanize, show } from '@/lib/format';
import { useSession } from './providers';
import { LanguageSelect, useT } from './locale';
import { ThemeToggle } from './theme-toggle';
import { OrgSwitcher } from './org-switcher';

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { can, role, ready, tenant, division } = useSession();
  const t = useT();
  // The most specific link wins: /membership/payments lights "Dues payments", not "Members" too.
  const current = NAV.flatMap((g) => g.items.map((i) => i.href))
    .filter((href) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
  return (
    <div className="shell">
      <aside className="sidebar" aria-label={t('Console navigation')}>
        <Link href="/" className="brand">
          {tenant ? tenant.appName : 'Upasona'} <small>{tenant ? tenant.name : 'console'}</small>
        </Link>
        <nav>
          {NAV.map((group) => {
            const items = group.items.filter((i) => !ready || can(i.module));
            if (!items.length) return null;
            return (
              <div key={group.label} className="nav-group">
                <p>{t(group.label)}</p>
                {items.map((i) => (
                  <Link key={i.href} href={i.href} className="nav-link" aria-current={current === i.href ? 'page' : undefined}>
                    {t(i.label)}
                  </Link>
                ))}
              </div>
            );
          })}
        </nav>
      </aside>
      <div className="main">
        <div className="topbar">
          <OrgSwitcher />
          {division ? <span className="badge badge-approved">{t('Division: {name}', { name: show(division.name) })}</span> : null}
          {role ? <span>{t('Signed in as {role}', { role: humanize(role).toLowerCase() })}</span> : null}
          <LanguageSelect />
          <ThemeToggle />
          <button
            type="button"
            className="btn btn-sm"
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload drops all cached data after the session ends
              window.location.href = '/login';
            }}
          >
            {t('Sign out')}
          </button>
        </div>
        <main>{children}</main>
      </div>
    </div>
  );
}
