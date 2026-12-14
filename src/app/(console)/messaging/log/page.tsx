'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { OffsetPager } from '@/components/tools';
import { Badge, Empty, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';

type LogRow = { id: string; channel: 'sms' | 'whatsapp'; phone: string; body: string; createdAt: string; userId: string | null; userName: string | null; sentBy: string | null; template: string | null };
const LIMIT = 50;

export default function MessageLogPage() {
  return (
    <Gate module="messaging">
      <MessageLog />
    </Gate>
  );
}

function MessageLog() {
  const t = useT();
  const [offset, setOffset] = useState(0);
  const log = useQuery({ queryKey: ['message-log', offset], queryFn: () => api<LogRow[]>('/admin/messaging/log', { query: { limit: LIMIT, offset } }) });
  return (
    <>
      <PageHeader title={t('Message log')} crumbs={[{ label: t('Message people'), href: '/messaging' }]} intro={t('Every SMS or WhatsApp a staff member opened for someone from the console or the app.')} />
      <ErrorBox error={log.error} />
      {log.isLoading ? (
        <Loading />
      ) : !log.data?.length ? (
        <Empty>{t('No messages yet.')}</Empty>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('When')}</th>
                <th>{t('To')}</th>
                <th>{t('Via')}</th>
                <th>{t('Message')}</th>
                <th>{t('By')}</th>
              </tr>
            </thead>
            <tbody>
              {log.data.map((r) => (
                <tr key={r.id}>
                  <td>{dateTime(r.createdAt)}</td>
                  <td>
                    {r.userName ?? '—'}
                    <div className="muted small mono">{r.phone}</div>
                  </td>
                  <td>
                    <Badge value="none" label={r.channel === 'sms' ? 'SMS' : 'WhatsApp'} />
                  </td>
                  <td style={{ whiteSpace: 'pre-wrap', maxWidth: 480 }}>
                    {r.body}
                    {r.template ? <div className="muted small">{t('Template: {name}', { name: r.template })}</div> : null}
                  </td>
                  <td>{r.sentBy ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <OffsetPager offset={offset} limit={LIMIT} count={log.data?.length ?? 0} onChange={setOffset} />
    </>
  );
}
