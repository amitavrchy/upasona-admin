'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useT } from '@/components/locale';
import { useSession } from '@/components/providers';
import { Badge, Empty, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date, number } from '@/lib/format';
import type { Tenant } from '@/lib/tenants';

export default function TenantsPage() {
  return (
    <Gate module="tenants">
      <Tenants />
    </Gate>
  );
}

function Tenants() {
  const t = useT();
  const { can } = useSession();
  const list = useQuery({ queryKey: ['tenants'], queryFn: () => api<Tenant[]>('/admin/tenants') });
  return (
    <>
      <PageHeader
        title={t('Organisations')}
        intro={t('Each organisation runs its own copy of the app with its own name, colours, features, staff and data. Switch to one at the top of the page to manage its content, members and users.')}
        actions={
          can('tenants', 'write') ? (
            <Link className="btn btn-primary" href="/tenants/new">
              {t('New organisation')}
            </Link>
          ) : null
        }
      />
      <ErrorBox error={list.error} />
      {list.isLoading ? (
        <Loading />
      ) : !list.data?.length ? (
        <Empty>{t('No organisations yet.')}</Empty>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('Organisation')}</th>
                <th>{t('Code')}</th>
                <th>{t('App name')}</th>
                <th style={{ textAlign: 'right' }}>{t('Users')}</th>
                <th style={{ textAlign: 'right' }}>{t('Active this week')}</th>
                <th style={{ textAlign: 'right' }}>{t('Members')}</th>
                <th>{t('Status')}</th>
                <th>{t('Created')}</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((o) => (
                <tr key={o.id}>
                  <td>
                    <span className="swatch" style={{ background: o.branding.primaryColor ?? 'transparent', marginRight: 8 }} />
                    <Link href={`/tenants/${o.id}`}>{o.name}</Link>
                  </td>
                  <td className="mono">{o.code}</td>
                  <td>{o.branding.appName}</td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {number(o.stats?.users)}
                  </td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {number(o.stats?.active7d)}
                  </td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {number(o.stats?.members)}
                  </td>
                  <td>
                    <Badge value={o.status === 'suspended' ? 'suspended-org' : o.status} label={t(o.status === 'suspended' ? 'Paused' : o.status === 'active' ? 'Active' : 'Being set up')} />
                  </td>
                  <td>{date(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
