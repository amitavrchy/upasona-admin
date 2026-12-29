'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { dateTime, humanize, number, show } from '@/lib/format';
import { openRate, variantStats, type StatsRow } from '@/lib/campaigns';
import { pct } from './charts';
import type { Resource } from '@/lib/resources';
import { errorText, useSession, useToast } from './providers';
import { RefMulti } from './ref-select';
import { useT } from './locale';
import { ConfirmButton } from './ui';

type Row = Record<string, unknown> & { id: string };

/** Type-specific actions shown beside the editor (crawl a site, schedule a campaign, …). */
export function ResourceExtras({ res, row, onChanged }: { res: Resource; row: Row; onChanged: () => void }) {
  switch (res.path) {
    case 'chatbot/sites':
      return <SiteExtras row={row} onChanged={onChanged} />;
    case 'notifications/campaigns':
      return <CampaignExtras row={row} onChanged={onChanged} />;
    case 'donations/appeals':
      return <AppealExtras row={row} onChanged={onChanged} />;
    case 'events':
      return <EventExtras row={row} onChanged={onChanged} />;
    case 'library/books':
      return <Action title="Search index" text="Re-read the PDF's text so in-book search and the assistant see the latest file." label="Re-index text" run={() => api(`/admin/library/books/${row.id}/reindex`, { method: 'POST' })} module="library" />;
    case 'scripture/plans':
      return <PlanExtras row={row} onChanged={onChanged} />;
    case 'pandits':
      return <PanditExtras row={row} onChanged={onChanged} />;
    case 'sanskrit/courses':
      return (
        <Box title="Course structure">
          <p className="small muted">Arrange units and lessons by dragging, and save snapshots.</p>
          <Link className="btn btn-sm" href={`/sanskrit/builder?course=${row.id}`}>
            Open course builder
          </Link>
        </Box>
      );
    case 'donations/campaigns':
      return (
        <Box title="Donations">
          <Link className="btn btn-sm" href={`/donations?campaignId=${row.id}`}>
            See donations to this campaign
          </Link>
        </Box>
      );
    case 'temples':
      return (
        <Box title="On the map">
          <a className="btn btn-sm" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${row.latitude}&mlon=${row.longitude}#map=17/${row.latitude}/${row.longitude}`}>
            Check location on OpenStreetMap
          </a>
        </Box>
      );
    default:
      return null;
  }
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="panel panel-pad" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 8, minWidth: 0 }}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function Action({ title, text, label, run, module }: { title: string; text: string; label: string; run: () => Promise<unknown>; module: Resource['module'] }) {
  const toast = useToast();
  const { can } = useSession();
  const [busy, setBusy] = useState(false);
  return (
    <Box title={title}>
      <p className="small muted">{text}</p>
      <div>
        <button
          type="button"
          className="btn btn-sm"
          disabled={busy || !can(module, 'write')}
          onClick={async () => {
            setBusy(true);
            try {
              await run();
              toast(`${label}: started`);
            } catch (e) {
              toast(errorText(e), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          {label}
        </button>
      </div>
    </Box>
  );
}

function SiteExtras({ row, onChanged }: { row: Row; onChanged: () => void }) {
  return (
    <>
      <Action
        title="Crawl"
        module="chatbot"
        text={`Fetches allowed pages now (robots.txt is respected). Last crawl: ${row.lastCrawledAt ? dateTime(row.lastCrawledAt as string) : 'never'}.`}
        label="Crawl now"
        run={async () => {
          await api(`/admin/chatbot/sites/${row.id}/crawl`, { method: 'POST' });
          onChanged();
        }}
      />
      <Box title="Documents">
        <Link className="btn btn-sm" href={`/chatbot/documents?siteId=${row.id}`}>
          See indexed pages
        </Link>
      </Box>
    </>
  );
}

/** Donation appeals: who it reaches, and send it now or later as a push notification. */
function AppealExtras({ row, onChanged }: { row: Row; onChanged: () => void }) {
  const toast = useToast();
  const t = useT();
  const { can } = useSession();
  const [when, setWhen] = useState('');
  const audience = { audience: row.audience ?? 'members', tierIds: (row.tierIds as string[] | undefined) ?? [] };
  const estimate = useQuery({ queryKey: ['appeal-estimate', row.id, audience], queryFn: () => api<{ users: number }>('/admin/donations/appeals/estimate', { body: audience }) });
  const status = String(row.status);
  const canSend = can('donations', 'publish');
  const open = ['draft', 'scheduled'].includes(status);
  return (
    <Box title={t('Send the appeal')}>
      <p className="small">
        {t('Reaches {n} people', { n: estimate.data?.users ?? '…' })} · {t('Status')}: <strong>{t(humanize(status))}</strong>
        {row.scheduledAt && status === 'scheduled' ? `, ${dateTime(row.scheduledAt as string)}` : ''}
        {status === 'sent' ? ` · ${t('{n} delivered', { n: Number(row.recipients ?? 0) })} · ${dateTime(row.sentAt as string)}` : ''}
      </p>
      <p className="small muted">{t('Counted before quiet hours and each person’s notification settings. Save your changes before sending.')}</p>
      {status === 'sent' ? (
        <Link className="btn btn-sm" style={{ justifySelf: 'start' }} href="/notifications/log?category=donation_appeal">
          {t('Delivery log')}
        </Link>
      ) : null}
      {open && !canSend ? <p className="small muted">{t('Sending needs the publish permission for donations.')}</p> : null}
      {open && canSend ? (
        <>
          <label className="small" htmlFor="appeal-when">
            {t('Send at (leave empty to send now)')}
          </label>
          <input id="appeal-when" type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
          <div className="actions">
            <ConfirmButton
              label={when ? t('Schedule') : t('Send now')}
              confirm={when ? t('The appeal goes out at the chosen time.') : t('The push notification goes out right away and cannot be recalled.')}
              onConfirm={async () => {
                try {
                  await api(`/admin/donations/appeals/${row.id}/send`, { body: { scheduledAt: when ? new Date(when).toISOString() : null } });
                  toast(when ? t('Scheduled') : t('Sending started'));
                  onChanged();
                } catch (e) {
                  toast(errorText(e), 'error');
                }
              }}
            />
            <ConfirmButton
              danger
              label={t('Cancel appeal')}
              confirm={t('It will not be sent.')}
              onConfirm={async () => {
                try {
                  await api(`/admin/donations/appeals/${row.id}/cancel`, { method: 'POST' });
                  toast(t('Cancelled'));
                  onChanged();
                } catch (e) {
                  toast(errorText(e), 'error');
                }
              }}
            />
          </div>
        </>
      ) : null}
    </Box>
  );
}

function CampaignExtras({ row, onChanged }: { row: Row; onChanged: () => void }) {
  const toast = useToast();
  const { can } = useSession();
  const [when, setWhen] = useState('');
  const estimate = useQuery({ queryKey: ['campaign-estimate', row.id, row.segment], queryFn: () => api<Record<string, unknown>>('/admin/notifications/campaigns/estimate', { body: row.segment ?? {} }) });
  const stats = useQuery({ queryKey: ['campaign-stats', row.id], queryFn: () => api<StatsRow[]>(`/admin/notifications/campaigns/${row.id}/stats`), enabled: ['sending', 'sent'].includes(String(row.status)) });
  // Scheduling, sending and cancelling need the publish permission on the API.
  const canSend = can('notifications', 'publish');
  return (
    <>
      <Box title="Audience">
        <p className="small">{estimate.data ? Object.entries(estimate.data).map(([k, v]) => `${humanize(k)}: ${show(v)}`).join(', ') : 'Estimating…'}</p>
        <p className="small muted">Counted from the saved segment, before quiet hours and each person&apos;s notification settings.</p>
      </Box>
      <Box title="Delivery">
        <p className="small">
          Status: <strong>{humanize(String(row.status))}</strong>
          {row.scheduledAt ? `, scheduled for ${dateTime(row.scheduledAt as string)}` : ''}
        </p>
        {['sending', 'sent'].includes(String(row.status)) ? (
          <Link className="btn btn-sm" style={{ justifySelf: 'start' }} href={`/notifications/log?campaignId=${row.id}`}>
            Delivery log
          </Link>
        ) : null}
        {['draft', 'scheduled'].includes(String(row.status)) && !canSend ? <p className="small muted">Sending needs the publish permission for notifications.</p> : null}
        {['draft', 'scheduled'].includes(String(row.status)) && canSend ? (
          <>
            <label className="small" htmlFor="camp-when">
              Send at (leave empty to send now)
            </label>
            <input id="camp-when" type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
            <div className="actions">
              <ConfirmButton
                label={when ? 'Schedule' : 'Send now'}
                confirm={when ? 'The campaign goes out at the chosen time.' : 'Notifications start going out right away. This cannot be stopped once sending finishes.'}
                onConfirm={async () => {
                  try {
                    await api(`/admin/notifications/campaigns/${row.id}/schedule`, { body: { scheduledAt: when ? new Date(when).toISOString() : null } });
                    toast(when ? 'Scheduled' : 'Sending started');
                    onChanged();
                  } catch (e) {
                    toast(errorText(e), 'error');
                  }
                }}
              />
              {row.status === 'scheduled' ? (
                <ConfirmButton
                  danger
                  label="Cancel campaign"
                  confirm="Nothing more is sent. You can schedule it again later."
                  onConfirm={async () => {
                    try {
                      await api(`/admin/notifications/campaigns/${row.id}/cancel`, { method: 'POST' });
                      toast('Cancelled');
                      onChanged();
                    } catch (e) {
                      toast(errorText(e), 'error');
                    }
                  }}
                />
              ) : null}
            </div>
          </>
        ) : null}
      </Box>
      {stats.data ? (
        <Box title="Results by variant">
          <div style={{ overflowX: 'auto' }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Variant</th>
                  <th>Push</th>
                  <th>Inbox</th>
                  <th>Failed</th>
                  <th>Held</th>
                  <th>Opened</th>
                </tr>
              </thead>
              <tbody>
                {variantStats(stats.data).map((v) => (
                  <tr key={v.variant}>
                    <td>{v.variant}</td>
                    <td className="num">{number(v.sent)}</td>
                    <td className="num">{number(v.inbox)}</td>
                    <td className="num">{number(v.failed)}</td>
                    <td className="num">{number(v.skipped)}</td>
                    <td className="num">
                      {number(v.opened)} <span className="muted small">({pct(openRate(v))})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted">Held: quiet hours, the daily cap or the person&apos;s settings.</p>
        </Box>
      ) : null}
    </>
  );
}

function EventExtras({ row, onChanged }: { row: Row; onChanged: () => void }) {
  const toast = useToast();
  const { can } = useSession();
  const attendees = useQuery({ queryKey: ['attendees', row.id], queryFn: () => api<{ items?: Row[] } | Row[]>(`/admin/event-tools/${row.id}/attendees`) });
  const list = Array.isArray(attendees.data) ? attendees.data : (attendees.data?.items ?? []);
  const going = list.filter((a) => a.status === 'going');
  return (
    <>
      <Box title={row.kind === 'onusthan' ? 'Onusthan: invitations and contributions' : 'Invitations and updates'}>
        <p className="small muted">Invite people by division, membership type or name, set their contribution, confirm payments and post updates.</p>
        <Link className="btn btn-sm" href={`/events/${row.id}`}>
          Open invitations and updates
        </Link>{' '}
        <Link className="btn btn-sm" href={`/songothon/attendance/${row.id}`}>
          Take attendance
        </Link>
      </Box>
      <Box title="Attendees">
        <p className="small">
          {going.length} going{row.capacity ? ` of ${row.capacity}` : ''}, {list.filter((a) => a.status === 'waitlist').length} on the waitlist, {list.filter((a) => a.status === 'interested').length} interested
        </p>
        <div style={{ maxHeight: 220, overflowY: 'auto' }}>
          <table className="data">
            <tbody>
              {list.map((a, i) => (
                <tr key={String(a.userId ?? i)}>
                  <td className="clip">{show(a.name ?? a.email ?? a.userId)}</td>
                  <td>
                    <span className={`badge badge-${a.status}`}>{humanize(String(a.status))}</span>
                  </td>
                  <td className="num">{a.guests ? `+${a.guests}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Box>
      {!row.cancelledAt && can('events', 'write') ? (
        <Box title="Cancel event">
          <ConfirmButton
            danger
            small
            label="Cancel event"
            withReason="Reason, sent to everyone going"
            confirm="Everyone who said they are going gets a notification."
            onConfirm={async (reason) => {
              try {
                await api(`/admin/event-tools/${row.id}/cancel`, { body: { reason: reason ?? 'Cancelled by the organiser' } });
                toast('Event cancelled');
                onChanged();
              } catch (e) {
                toast(errorText(e), 'error');
              }
            }}
          />
        </Box>
      ) : row.cancelledAt ? (
        <Box title="Cancelled">
          <p className="small">
            {dateTime(row.cancelledAt as string)}: {show(row.cancelReason)}
          </p>
        </Box>
      ) : null}
    </>
  );
}

function PlanExtras({ row, onChanged }: { row: Row; onChanged: () => void }) {
  const toast = useToast();
  const [texts, setTexts] = useState<string[]>([]);
  const days = useQuery({ queryKey: ['plan-days', row.id], queryFn: () => api<Row[] | { items: Row[] }>(`/admin/scripture/plans/${row.id}/days`) });
  const list = Array.isArray(days.data) ? days.data : (days.data?.items ?? []);
  return (
    <Box title="Daily readings">
      <p className="small">{list.length ? `${list.length} days set up.` : 'No days yet.'}</p>
      <p className="small muted">Spread one or more texts evenly over the plan&apos;s {String(row.days)} days. This replaces existing days.</p>
      <RefMulti id="plan-texts" resource="scripture/texts" value={texts} onChange={setTexts} />
      <div>
        <ConfirmButton
          small
          label="Generate days"
          disabled={!texts.length}
          confirm="Existing days of this plan are replaced."
          onConfirm={async () => {
            try {
              await api(`/admin/scripture/plans/${row.id}/generate`, { body: { textIds: texts } });
              toast('Days generated');
              days.refetch();
              onChanged();
            } catch (e) {
              toast(errorText(e), 'error');
            }
          }}
        />
      </div>
    </Box>
  );
}

function PanditExtras({ row, onChanged }: { row: Row; onChanged: () => void }) {
  const toast = useToast();
  const [userId, setUserId] = useState((row.userId as string | null) ?? '');
  return (
    <Box title="Pandit's own account">
      <p className="small muted">Link the user account the pandit signs in with, so they can accept and decline bookings in the app.</p>
      <input className="input" placeholder="User id" aria-label="User id" value={userId} onChange={(e) => setUserId(e.target.value)} />
      <div className="actions">
        <button
          type="button"
          className="btn btn-sm"
          onClick={async () => {
            try {
              await api(`/admin/pandit-tools/link/${row.id}`, { method: 'PUT', body: { userId: userId || null } });
              toast(userId ? 'Account linked' : 'Account unlinked');
              onChanged();
            } catch (e) {
              toast(errorText(e), 'error');
            }
          }}
        >
          {userId ? 'Link account' : 'Unlink'}
        </button>
        <Link className="btn btn-sm btn-ghost" href="/users">
          Find a user
        </Link>
      </div>
      <Link className="small" href={`/pandits/bookings?panditId=${row.id}`}>
        See this pandit&apos;s bookings
      </Link>
    </Box>
  );
}

