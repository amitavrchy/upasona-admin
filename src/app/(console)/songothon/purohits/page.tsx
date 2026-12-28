'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { PurohitDialog } from '@/components/purohit';
import { useSession } from '@/components/providers';
import { DivisionSelect, MemberPicker } from '@/components/songothon';
import { Badge, Dialog, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { number, type Localized } from '@/lib/format';
import { nameOf, type MemberRow } from '@/lib/membership';
import type { Activity, Service } from '@/lib/songothon';

type Row = {
  membershipId: string;
  fullName: string;
  memberNo: string | null;
  phone: string | null;
  regionName: Localized | null;
  city: string | null;
  services: Service[];
  acceptingBookings: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  upcoming: number;
  waiting: number;
  completed: number;
};

export default function PurohitsPage() {
  return (
    <Gate module="membership">
      <Purohits />
    </Gate>
  );
}

function Purohits() {
  const t = useT();
  const { can } = useSession();
  const [regionId, setRegionId] = useState('');
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<MemberRow | null>(null);
  const q = useQuery({ queryKey: ['purohits', regionId], queryFn: () => api<Row[]>('/admin/songothon/purohits', { query: { regionId } }) });
  return (
    <>
      <PageHeader
        title={t('Purohits')}
        intro={t('Members who perform yajna and sanskars. People find and book them in the app; the purohit accepts or declines there.')}
        actions={
          can('membership', 'write') ? (
            <button type="button" className="btn btn-primary" onClick={() => setPicking(true)}>
              {t('Assign a purohit')}
            </button>
          ) : null
        }
      />
      <div className="filters">
        <DivisionSelect value={regionId} onChange={setRegionId} />
      </div>
      <ErrorBox error={q.error} />
      {!q.data ? (
        q.error ? null : <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('Name')}</th>
                <th>{t('Division')}</th>
                <th>{t('Rites')}</th>
                <th className="right">{t('Waiting for an answer')}</th>
                <th className="right">{t('Upcoming')}</th>
                <th className="right">{t('Completed')}</th>
                <th>{t('Rating')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((p) => (
                <tr key={p.membershipId}>
                  <td>
                    <Link className="row-link" href={`/membership/${p.membershipId}?tab=purohit`}>
                      {p.fullName}
                    </Link>
                    <div className="muted small">{[p.memberNo, p.phone].filter(Boolean).join(' · ')}</div>
                  </td>
                  <td>
                    {nameOf(p.regionName) || '—'}
                    {p.city ? <div className="muted small">{p.city}</div> : null}
                  </td>
                  <td className="small">{p.services.map((s) => nameOf(s.name)).join(', ')}</td>
                  <td className="num right">{number(p.waiting)}</td>
                  <td className="num right">{number(p.upcoming)}</td>
                  <td className="num right">{number(p.completed)}</td>
                  <td className="num">{p.ratingCount ? `${Number(p.ratingAvg).toFixed(1)} (${p.ratingCount})` : '—'}</td>
                  <td>{p.acceptingBookings ? <Badge value="active" label={t('Taking bookings')} /> : <Badge value="none" label={t('Not taking bookings')} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!q.data.length ? <div className="empty">{t('No member is a purohit yet.')}</div> : null}
        </div>
      )}
      {picking ? (
        <Dialog open onOpenChange={setPicking} title={t('Assign a purohit')} description={t('Find the member first.')}>
          <MemberPicker
            id="pu-member"
            onPick={(m) => {
              setPicking(false);
              setChosen(m);
            }}
          />
        </Dialog>
      ) : null}
      {chosen ? <Assign m={chosen} onClose={() => setChosen(null)} /> : null}
    </>
  );
}

/** Loads an existing (perhaps removed) profile first, so assigning again starts from it. */
function Assign({ m, onClose }: { m: MemberRow; onClose: () => void }) {
  const q = useQuery({ queryKey: ['member-activity', m.id], queryFn: () => api<Activity>(`/admin/songothon/members/${m.id}/activity`) });
  if (!q.data) return q.error ? <ErrorBox error={q.error} /> : null;
  return <PurohitDialog membershipId={m.id} fullName={m.fullName} phone={m.phone ?? m.userPhone} current={q.data.purohit} onClose={onClose} />;
}
