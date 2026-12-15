'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useT } from '@/components/locale';
import { TierSelect } from '@/components/membership';
import { errorText, useSession, useToast } from '@/components/providers';
import { Empty, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { messageFor, smsHref, unfilled, whatsappHref, AUDIENCES, type Audience, type Channel, type MessagingSettings, type Recipient, type Template } from '@/lib/messaging';

export default function MessagingPage() {
  return (
    <Gate module="messaging">
      <Messaging />
    </Gate>
  );
}

const AUDIENCE_NAMES: Record<Audience, string> = {
  members: 'Active members',
  owing: 'Members who owe dues',
  pending: 'Membership applicants',
  tier: 'Members of one type',
  staff: 'Staff',
  all: 'Everyone with a phone number',
};

const isIos = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document;

function Messaging() {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [audience, setAudience] = useState<Audience>('members');
  const [tierId, setTierId] = useState('');
  const [q, setQ] = useState('');
  const [body, setBody] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [done, setDone] = useState<Set<string>>(new Set());
  const [queue, setQueue] = useState<number | null>(null);

  const templates = useQuery({ queryKey: ['message-templates'], queryFn: () => api<Template[]>('/admin/messaging/templates/active') });
  const res = useQuery({
    queryKey: ['message-recipients', audience, tierId, q],
    queryFn: () => api<{ settings: MessagingSettings; recipients: Recipient[] }>('/admin/messaging/recipients', { query: { audience, tierId: audience === 'tier' ? tierId : undefined, q, limit: 500 } }),
    enabled: audience !== 'tier' || !!tierId,
  });
  const s = res.data?.settings;
  const people = useMemo(() => res.data?.recipients ?? [], [res.data]);
  const canWrite = can('messaging', 'write');
  // Fall back to whichever channel the organisation allows.
  const ch: Channel = s && !s[channel] ? (channel === 'sms' ? 'whatsapp' : 'sms') : channel;
  const textFor = (r: Recipient) => messageFor(body, r.vars, s?.signature ?? '');
  const chosen = people.filter((r) => selected.has(r.userId));
  const personal = /\{(name|memberNo|owed|months)\}/.test(body);

  const log = async (rs: Recipient[], via: Channel) => {
    setDone((d) => new Set([...d, ...rs.map((r) => r.userId)]));
    try {
      await api('/admin/messaging/log', {
        body: { channel: via, templateId: templateId || undefined, entries: rs.map((r) => ({ userId: r.userId, phone: via === 'whatsapp' ? (r.whatsapp ?? r.phone) : r.phone, body: textFor(r) })) },
      });
      void qc.invalidateQueries({ queryKey: ['message-log'] });
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };
  const href = (r: Recipient, via: Channel) => (via === 'sms' ? smsHref([r.phone], textFor(r), isIos()) : r.whatsapp ? whatsappHref(r.whatsapp, textFor(r)) : null);
  const current = queue !== null ? chosen[queue] : undefined;

  return (
    <>
      <PageHeader
        title={t('Message people')}
        intro={t('Write once, then open your SMS app or WhatsApp for each person with their number and message filled in. You press send on your phone; nothing goes through a paid gateway.')}
        actions={
          <>
            <Link className="btn" href="/c/messaging/templates">
              {t('Templates')}
            </Link>
            <Link className="btn" href="/messaging/log">
              {t('Message log')}
            </Link>
          </>
        }
      />
      {s && !s.sms && !s.whatsapp ? <div className="error-box">{t('Both SMS and WhatsApp are turned off for this organisation.')}</div> : null}

      <section className="panel panel-pad" style={{ display: 'grid', gap: 12, marginBottom: 16 }}>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="m-aud">{t('Who')}</label>
            <select
              id="m-aud"
              className="select"
              value={audience}
              onChange={(e) => {
                setAudience(e.target.value as Audience);
                setSelected(new Set());
                setQueue(null);
              }}
            >
              {AUDIENCES.map((a) => (
                <option key={a} value={a}>
                  {t(AUDIENCE_NAMES[a])}
                </option>
              ))}
            </select>
          </div>
          {audience === 'tier' ? (
            <div className="field">
              <label htmlFor="m-tier">{t('Membership type')}</label>
              <TierSelect id="m-tier" value={tierId} onChange={setTierId} allowAny={t('Choose…')} />
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="m-q">{t('Search')}</label>
            <input id="m-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Name, phone or member no.')} />
          </div>
          <div className="field">
            <label htmlFor="m-tpl">{t('Template')}</label>
            <select
              id="m-tpl"
              className="select"
              value={templateId}
              onChange={(e) => {
                setTemplateId(e.target.value);
                const tpl = templates.data?.find((x) => x.id === e.target.value);
                if (tpl) {
                  setBody(tpl.body);
                  if (tpl.channel !== 'any') setChannel(tpl.channel);
                }
              }}
            >
              <option value="">{t('Write my own')}</option>
              {(templates.data ?? []).map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field span-all">
            <label htmlFor="m-body">{t('Message')}</label>
            <textarea id="m-body" className="textarea" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('Dear {name}, your dues of {owed} are pending. Please pay by the 10th. — {org}')} />
            <p className="help">{t('Placeholders: {name}, {memberNo}, {owed}, {months}, {org}.')}{s?.signature ? ` ${t('Signature added: {sig}', { sig: s.signature })}` : ''}</p>
          </div>
        </div>
        <div className="actions" role="radiogroup" aria-label={t('Send with')}>
          {s?.whatsapp !== false ? (
            <label className="check">
              <input type="radio" name="ch" checked={ch === 'whatsapp'} onChange={() => setChannel('whatsapp')} /> {t('WhatsApp')}
            </label>
          ) : null}
          {s?.sms !== false ? (
            <label className="check">
              <input type="radio" name="ch" checked={ch === 'sms'} onChange={() => setChannel('sms')} /> {t('SMS')}
            </label>
          ) : null}
        </div>
      </section>

      {chosen.length && body.trim() && canWrite ? (
        <section className="panel panel-pad actions" style={{ marginBottom: 16, justifyContent: 'space-between' }}>
          <span>{t('{n} selected', { n: chosen.length })}</span>
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={() => setQueue(0)}>
              {t('Go one by one')}
            </button>
            {ch === 'sms' && !personal ? (
              <a className="btn" href={smsHref(chosen.map((r) => r.phone), messageFor(body, chosen[0].vars, s?.signature ?? ''), isIos())} onClick={() => void log(chosen, 'sms')}>
                {t('One group SMS')}
              </a>
            ) : null}
          </div>
        </section>
      ) : null}

      {current ? (
        <section className="panel panel-pad" style={{ display: 'grid', gap: 10, marginBottom: 16, borderLeft: '4px solid var(--color-haldi)' }}>
          <strong>
            {t('{i} of {n}', { i: (queue ?? 0) + 1, n: chosen.length })}: {current.name ?? current.phone}
          </strong>
          <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{textFor(current)}</pre>
          <div className="actions">
            {href(current, ch) ? (
              <a className="btn btn-primary" href={href(current, ch)!} target={ch === 'whatsapp' ? '_blank' : undefined} rel="noreferrer" onClick={() => void log([current], ch)}>
                {ch === 'sms' ? t('Open SMS') : t('Open WhatsApp')}
              </a>
            ) : (
              <span className="muted">{t('No WhatsApp number')}</span>
            )}
            <button type="button" className="btn" onClick={() => setQueue((queue ?? 0) + 1 < chosen.length ? (queue ?? 0) + 1 : null)}>
              {(queue ?? 0) + 1 < chosen.length ? t('Next person') : t('Finish')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setQueue(null)}>
              {t('Stop')}
            </button>
          </div>
        </section>
      ) : null}

      <ErrorBox error={res.error} />
      {res.isLoading ? (
        <Loading />
      ) : !people.length ? (
        <Empty>{audience === 'tier' && !tierId ? t('Choose a membership type.') : t('Nobody here has a phone number.')}</Empty>
      ) : (
        <div className="panel">
          <div className="msg-row" style={{ borderTop: 0 }}>
            <input
              type="checkbox"
              aria-label={t('Select everyone')}
              checked={selected.size === people.length}
              onChange={(e) => setSelected(e.target.checked ? new Set(people.map((r) => r.userId)) : new Set())}
            />
            <strong>{t('{n} people', { n: people.length })}</strong>
            <span className="muted small">{t('Message preview')}</span>
            <span />
          </div>
          {people.map((r) => {
            const text = textFor(r);
            const missing = body.trim() ? unfilled(text) : [];
            return (
              <div key={r.userId} className={`msg-row${done.has(r.userId) ? ' done' : ''}`}>
                <input
                  type="checkbox"
                  aria-label={t('Select {name}', { name: r.name ?? r.phone })}
                  checked={selected.has(r.userId)}
                  onChange={(e) => {
                    const next = new Set(selected);
                    if (e.target.checked) next.add(r.userId);
                    else next.delete(r.userId);
                    setSelected(next);
                  }}
                />
                <div>
                  <div>{r.name ?? '—'}</div>
                  <div className="muted small mono">{r.phone}</div>
                  <div className="muted small">
                    {[r.memberNo, r.owedAmount > 0 && r.currency ? `${t('Owes')} ${money(r.owedAmount, r.currency)}` : null, r.lastMessagedAt ? `${t('Last messaged')} ${dateTime(r.lastMessagedAt)}` : null].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div>
                  {body.trim() ? <pre>{text}</pre> : <span className="muted small">{t('Write a message above.')}</span>}
                  {missing.length ? <div className="small" style={{ color: 'var(--color-warn-ink)' }}>{t('Not filled: {list}', { list: missing.join(', ') })}</div> : null}
                </div>
                <div className="actions">
                  {canWrite && body.trim() && s?.sms ? (
                    <a className="btn btn-sm" href={smsHref([r.phone], text, isIos())} onClick={() => void log([r], 'sms')}>
                      {t('SMS')}
                    </a>
                  ) : null}
                  {canWrite && body.trim() && s?.whatsapp && r.whatsapp ? (
                    <a className="btn btn-sm" href={whatsappHref(r.whatsapp, text)} target="_blank" rel="noreferrer" onClick={() => void log([r], 'whatsapp')}>
                      {t('WhatsApp')}
                    </a>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
