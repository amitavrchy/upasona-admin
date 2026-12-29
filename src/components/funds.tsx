'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { todayIso } from '@/lib/dates';
import { date, money } from '@/lib/format';
import { METHOD_NAMES, PAYMENT_METHODS, nameOf, toMajorText, toMinor, type PaymentMethod } from '@/lib/membership';
import { FUND_LABEL, percentOf, type FundEntry, type FundKind, type FundOptions } from '@/lib/songothon';
import { useT } from './locale';
import { errorText, useSession, useToast } from './providers';
import { DivisionSelect } from './songothon';
import { ConfirmButton, Dialog } from './ui';

export const CURRENCIES = ['BDT', 'INR', 'USD', 'EUR', 'GBP'];

export function useFundOptions() {
  return useQuery({ queryKey: ['fund-options'], queryFn: () => api<FundOptions>('/admin/funds/options'), staleTime: 60_000 });
}

export function useInvalidateFunds() {
  const qc = useQueryClient();
  return () => {
    for (const key of ['fund-summary', 'fund-entries', 'fund-programs', 'fund-program', 'fund-campaigns']) void qc.invalidateQueries({ queryKey: [key] });
  };
}

/** Balance in colour, with its sign, so a loss is not only a colour. */
export function Balance({ amount, currency }: { amount: number; currency: string }) {
  return <span className={`num ${amount < 0 ? 'minus' : ''}`}>{money(amount, currency)}</span>;
}

/** How far a goal or budget has been reached. */
export function Progress({ part, whole, label }: { part: number; whole: number | null; label: string }) {
  const p = percentOf(part, whole);
  if (p === null) return null;
  return (
    <div style={{ marginTop: 4 }}>
      <div className="meter" role="img" aria-label={`${label}: ${p}%`}>
        <span style={{ width: `${p}%` }} />
      </div>
      <span className="muted small">
        {label} {p}%
      </span>
    </div>
  );
}

type Preset = { kind?: FundKind; eventId?: string; campaignId?: string; currency?: string };

/** One line of the cash book: money in or out that the app does not already count itself. */
export function EntryDialog({ entry: e, preset, onClose }: { entry?: FundEntry; preset?: Preset; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const invalidate = useInvalidateFunds();
  const { division } = useSession();
  const o = useFundOptions();
  const [kind, setKind] = useState<FundKind>(e?.kind ?? preset?.kind ?? 'expense');
  const [v, setV] = useState({
    category: e?.category ?? '',
    amount: e ? toMajorText(e.amount) : '',
    currency: e?.currency ?? preset?.currency ?? 'BDT',
    occurredOn: e?.occurredOn ?? todayIso(),
    description: e?.description ?? '',
    party: e?.party ?? '',
    method: e?.method ?? 'cash',
    reference: e?.reference ?? '',
    // '' = follow the programme or campaign; 'central' = the central account.
    regionId: e ? (e.regionId ?? 'central') : '',
    eventId: e?.eventId ?? preset?.eventId ?? '',
    campaignId: e?.campaignId ?? preset?.campaignId ?? '',
  });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const categories = (kind === 'income' ? o.data?.incomeCategories : o.data?.expenseCategories) ?? [];
  const category = categories.includes(v.category) ? v.category : '';
  const minor = toMinor(v.amount);
  const save = async () => {
    setBusy(true);
    try {
      const body = {
        kind,
        category,
        amount: minor,
        currency: v.currency,
        occurredOn: v.occurredOn,
        description: v.description.trim(),
        party: v.party.trim() || null,
        method: v.method || null,
        reference: v.reference.trim() || null,
        regionId: division || !v.regionId ? undefined : v.regionId === 'central' ? null : v.regionId,
        eventId: v.eventId || null,
        campaignId: v.campaignId || null,
      };
      await api(`/admin/funds/entries${e ? `/${e.id}` : ''}`, { method: e ? 'PATCH' : 'POST', body });
      toast(e ? t('Saved') : kind === 'income' ? t('Income added') : t('Expense added'));
      invalidate();
      onClose();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      wide
      onOpenChange={(x) => !x && onClose()}
      title={e ? t('Edit entry') : t('New entry')}
      description={t('Do not enter monthly dues, donations or programme contributions here: the accounts already count them once they are verified.')}
    >
      <div className="grid-form">
        <div className="field span-all">
          <span className="label">{t('Kind')}</span>
          <div className="actions" role="radiogroup" aria-label={t('Kind')}>
            {(['expense', 'income'] as const).map((k) => (
              <label key={k} className="check">
                <input type="radio" name="fe-kind" checked={kind === k} onChange={() => setKind(k)} /> {k === 'income' ? t('Income') : t('Expense')}
              </label>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="fe-cat">{t('Account head')} *</label>
          <select id="fe-cat" className="select" value={category} onChange={(x) => set({ category: x.target.value })}>
            <option value="">{t('Choose…')}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {t(FUND_LABEL[c] ?? c)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fe-amount">{t('Amount')} *</label>
          <div className="actions" style={{ flexWrap: 'nowrap' }}>
            <input id="fe-amount" className="input" inputMode="decimal" value={v.amount} onChange={(x) => set({ amount: x.target.value })} />
            <select className="select" style={{ width: 'auto' }} value={v.currency} onChange={(x) => set({ currency: x.target.value })} aria-label={t('Currency')}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="fe-date">{t('Date')} *</label>
          <input id="fe-date" type="date" className="input" value={v.occurredOn} onChange={(x) => set({ occurredOn: x.target.value })} />
        </div>
        <div className="field span-all">
          <label htmlFor="fe-desc">{t('What it was for')} *</label>
          <input id="fe-desc" className="input" maxLength={500} value={v.description} onChange={(x) => set({ description: x.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="fe-party">{kind === 'income' ? t('Received from') : t('Paid to')}</label>
          <input id="fe-party" className="input" maxLength={200} value={v.party} onChange={(x) => set({ party: x.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="fe-method">{t('Method')}</label>
          <select id="fe-method" className="select" value={v.method} onChange={(x) => set({ method: x.target.value })}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {METHOD_NAMES[m]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fe-ref">{t('Voucher or transaction no.')}</label>
          <input id="fe-ref" className="input" maxLength={100} value={v.reference} onChange={(x) => set({ reference: x.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="fe-event">{t('Programme')}</label>
          <select id="fe-event" className="select" value={v.eventId} onChange={(x) => set({ eventId: x.target.value, currency: o.data?.events.find((ev) => ev.id === x.target.value)?.currency ?? v.currency })}>
            <option value="">{t('None')}</option>
            {/* An older programme than the list goes back to still shows by name. */}
            {e?.eventId && !o.data?.events.some((ev) => ev.id === e.eventId) ? <option value={e.eventId}>{nameOf(e.eventTitle)}</option> : null}
            {o.data?.events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {nameOf(ev.title)} ({date(ev.startsAt)})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fe-campaign">{t('Charity campaign')}</label>
          <select id="fe-campaign" className="select" value={v.campaignId} onChange={(x) => set({ campaignId: x.target.value, currency: o.data?.campaigns.find((c) => c.id === x.target.value)?.currency ?? v.currency })}>
            <option value="">{t('None')}</option>
            {o.data?.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {nameOf(c.title)}
              </option>
            ))}
          </select>
        </div>
        {division ? null : (
          <div className="field">
            <label htmlFor="fe-region">{t('Whose account')}</label>
            {e ? (
              <DivisionSelect id="fe-region" value={v.regionId === 'central' ? '' : v.regionId} onChange={(r) => set({ regionId: r || 'central' })} empty={t('Central')} />
            ) : (
              <DivisionSelect id="fe-region" value={v.regionId} onChange={(regionId) => set({ regionId })} empty={v.eventId || v.campaignId ? t('Same as the programme or campaign') : t('Central')} extra={v.eventId || v.campaignId ? [{ value: 'central', label: t('Central') }] : []} />
            )}
          </div>
        )}
      </div>
      <div className="actions" style={{ marginTop: 14 }}>
        <button type="button" className="btn btn-primary" disabled={busy || !category || !minor || !v.occurredOn || v.description.trim().length < 2} onClick={save}>
          {e ? t('Save') : t('Add entry')}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          {t('Cancel')}
        </button>
      </div>
    </Dialog>
  );
}

/** Cash book lines. `compact` drops the programme column where every line is the same programme's. */
export function EntryTable({ rows, compact, empty }: { rows: FundEntry[]; compact?: boolean; empty: string }) {
  const t = useT();
  const toast = useToast();
  const invalidate = useInvalidateFunds();
  const { can, division } = useSession();
  const [editing, setEditing] = useState<FundEntry | null>(null);
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th>{t('Date')}</th>
            <th>{t('What it was for')}</th>
            <th>{t('Account head')}</th>
            {compact ? null : <th>{t('Programme or campaign')}</th>}
            {division ? null : <th>{t('Division')}</th>}
            <th className="right">{t('Income')}</th>
            <th className="right">{t('Expense')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id}>
              <td className="num">{date(e.occurredOn)}</td>
              <td>
                {e.description}
                <div className="muted small">{[e.party, e.method ? (METHOD_NAMES[e.method as PaymentMethod] ?? e.method) : null, e.reference, e.createdByName ? t('entered by {name}', { name: e.createdByName }) : null].filter(Boolean).join(' · ')}</div>
              </td>
              <td>{t(FUND_LABEL[e.category] ?? e.category)}</td>
              {compact ? null : <td className="small">{[nameOf(e.eventTitle), nameOf(e.campaignTitle)].filter(Boolean).join(' · ') || '—'}</td>}
              {division ? null : <td className="small">{nameOf(e.regionName) || t('Central')}</td>}
              <td className="num right">{e.kind === 'income' ? money(e.amount, e.currency) : ''}</td>
              <td className="num right">{e.kind === 'expense' ? money(e.amount, e.currency) : ''}</td>
              <td>
                <div className="actions">
                  {can('funds', 'write') ? (
                    <button type="button" className="btn btn-sm" onClick={() => setEditing(e)}>
                      {t('Edit')}
                    </button>
                  ) : null}
                  {can('funds', 'delete') ? (
                    <ConfirmButton
                      small
                      danger
                      label={t('Delete')}
                      confirm={t('“{what}” ({amount}) is removed from the accounts for good.', { what: e.description, amount: money(e.amount, e.currency) })}
                      onConfirm={async () => {
                        try {
                          await api(`/admin/funds/entries/${e.id}`, { method: 'DELETE' });
                          toast(t('Entry deleted'));
                          invalidate();
                        } catch (err) {
                          toast(errorText(err), 'error');
                        }
                      }}
                    />
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length ? <div className="empty">{empty}</div> : null}
      {editing ? <EntryDialog entry={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
