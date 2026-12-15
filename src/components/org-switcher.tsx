'use client';

import { useT } from './locale';
import { useSession } from './providers';

/**
 * The organisation this console works in, for its own staff (they sign in with its code). Main-app
 * staff never work inside an organisation, so there is nothing to switch.
 */
export function OrgSwitcher() {
  const t = useT();
  const { tenant } = useSession();
  if (!tenant) return null;
  return (
    <span className="org-pill" style={tenant.primaryColor ? { borderColor: tenant.primaryColor } : undefined} title={t('Organisation')}>
      {tenant.name}
    </span>
  );
}
