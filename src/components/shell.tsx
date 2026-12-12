'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { NAV } from '@/lib/resources';
import { humanize } from '@/lib/format';
import { useSession } from './providers';
import { ThemeToggle } from './theme-toggle';

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { can, role, ready } = useSession();
  const active = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Console navigation">
        <Link href="/" className="brand">
          Upasona <small>console</small>
        </Link>
        <nav>
          {NAV.map((group) => {
            const items = group.items.filter((i) => !ready || can(i.module));
            if (!items.length) return null;
            return (
              <div key={group.label} className="nav-group">
                <p>{group.label}</p>
                {items.map((i) => (
                  <Link key={i.href} href={i.href} className="nav-link" aria-current={active(i.href) ? 'page' : undefined}>
                    {i.label}
                  </Link>
                ))}
              </div>
            );
          })}
        </nav>
      </aside>
      <div className="main">
        <div className="topbar">
          {role ? <span>Signed in as {humanize(role).toLowerCase()}</span> : null}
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
            Sign out
          </button>
        </div>
        <main>{children}</main>
      </div>
    </div>
  );
}
