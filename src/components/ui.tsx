'use client';

import * as RD from '@radix-ui/react-dialog';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { useT, useUiLocale } from './locale';
import { useSession } from './providers';
import type { AdminAction, AdminModule } from '@/lib/resources';
import { humanize } from '@/lib/format';

export function PageHeader({ title, intro, crumbs, actions }: { title: ReactNode; intro?: ReactNode; crumbs?: { label: string; href: string }[]; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        {crumbs?.length ? (
          <nav className="crumb" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={c.href}>
                {i > 0 && ' / '}
                <Link href={c.href}>{c.label}</Link>
              </span>
            ))}
          </nav>
        ) : null}
        <h1>{title}</h1>
        {intro ? <p>{intro}</p> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </header>
  );
}

export function Badge({ value, label }: { value: string | null | undefined; label?: string }) {
  const t = useT();
  if (!value) return <span className="muted">—</span>;
  return <span className={`badge badge-${value}`}>{label ?? t(humanize(value))}</span>;
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <div className="error-box" role="alert">
      {error instanceof Error ? error.message : String(error)}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Loading({ label }: { label?: string }) {
  const t = useT();
  return (
    <div className="empty" aria-busy="true">
      {label ?? t('Loading…')}
    </div>
  );
}

/** Shows children only to roles holding the permission; otherwise an explanation. */
export function Gate({ module, action = 'read', children }: { module: AdminModule; action?: AdminAction; children: ReactNode }) {
  const { can, ready } = useSession();
  const t = useT();
  const locale = useUiLocale();
  if (!ready) return <Loading />;
  if (!can(module, action)) {
    return (
      <div className="panel panel-pad">
        <h2>{t('No access')}</h2>
        <p className="muted">
          {locale === 'en'
            ? `Your role cannot ${action} ${humanize(module).toLowerCase()}. A super admin can change this under Roles and permissions.`
            : t('Your role cannot open this page. A super admin can change this under Roles and permissions.')}
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

export function Dialog({ open, onOpenChange, title, description, wide, children }: { open: boolean; onOpenChange: (v: boolean) => void; title: string; description?: string; wide?: boolean; children: ReactNode }) {
  const t = useT();
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="overlay" />
        <RD.Content className={`dialog${wide ? ' dialog-wide' : ''}`} aria-describedby={description ? undefined : undefined}>
          <div className="dialog-head">
            <div>
              <RD.Title asChild>
                <h2>{title}</h2>
              </RD.Title>
              {description ? (
                <RD.Description className="muted small">{description}</RD.Description>
              ) : (
                <RD.Description className="sr-only">{title}</RD.Description>
              )}
            </div>
            <RD.Close className="btn btn-ghost btn-sm">
              {t('Close')}
            </RD.Close>
          </div>
          {children}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}

/** A button that asks before doing something destructive or hard to undo. */
export function ConfirmButton({
  label,
  confirm,
  onConfirm,
  danger,
  small,
  disabled,
  withReason,
}: {
  label: string;
  confirm: string;
  onConfirm: (reason?: string) => Promise<unknown> | void;
  danger?: boolean;
  small?: boolean;
  disabled?: boolean;
  withReason?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const t = useT();
  return (
    <>
      <button type="button" className={`btn${danger ? ' btn-danger' : ''}${small ? ' btn-sm' : ''}`} disabled={disabled} onClick={() => setOpen(true)}>
        {label}
      </button>
      <Dialog open={open} onOpenChange={setOpen} title={label} description={confirm}>
        {withReason ? (
          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor="confirm-reason">{withReason}</label>
            <textarea id="confirm-reason" className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        ) : null}
        <div className="actions">
          <button
            type="button"
            className={danger ? 'btn btn-danger' : 'btn btn-primary'}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm(reason || undefined);
                setOpen(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? t('Working…') : label}
          </button>
          <button type="button" className="btn" onClick={() => setOpen(false)}>
            {t('Keep as is')}
          </button>
        </div>
      </Dialog>
    </>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string }[] }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" className="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
