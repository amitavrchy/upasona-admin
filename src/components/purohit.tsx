'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { nameOf } from '@/lib/membership';
import { COMMON_SERVICES, WEEKDAYS, type Hours, type Purohit, type Service } from '@/lib/songothon';
import { useT } from './locale';
import { errorText, useToast } from './providers';
import { Dialog } from './ui';

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

/** Make a member a purohit people can book in the app, or change what they offer. */
export function PurohitDialog({ membershipId, fullName, phone, current, onClose }: { membershipId: string; fullName: string; phone: string | null; current: Purohit | null; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const [services, setServices] = useState<Service[]>(current?.services ?? []);
  const [v, setV] = useState({ city: current?.city ?? '', serviceArea: current?.serviceArea ?? '', phone: current?.phone ?? phone ?? '', bio: current?.bio?.bn ?? '' });
  const [hours, setHours] = useState<Hours[]>(current?.weeklyHours ?? []);
  const [accepting, setAccepting] = useState(current?.active ? current.acceptingBookings : true);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const has = (key: string) => services.some((s) => s.key === key);
  const patch = (key: string, p: Partial<Service>) => setServices(services.map((s) => (s.key === key ? { ...s, ...p } : s)));
  const patchHours = (i: number, p: Partial<Hours>) => setHours(hours.map((h, j) => (j === i ? { ...h, ...p } : h)));
  const badHours = hours.some((h) => !h.start || !h.end || h.start >= h.end);
  const badService = services.some((s) => !(s.durationMinutes >= 15 && s.durationMinutes <= 720));
  const addCustom = () => {
    const name = custom.trim();
    let key = slug(name);
    if (key.length < 2) key = `seva-${services.length + 1}`;
    while (has(key)) key = `${key.slice(0, 36)}-${services.length + 1}`;
    setServices([...services, { key, name: { bn: name }, durationMinutes: 90 }]);
    setCustom('');
  };
  return (
    <Dialog
      open
      wide
      onOpenChange={(o) => !o && onClose()}
      title={current?.active ? t('Purohit profile of {name}', { name: fullName }) : t('Make {name} a purohit', { name: fullName })}
      description={t('They are listed under Purohits in the app, and people can send them booking requests there.')}
    >
      <div style={{ display: 'grid', gap: 18 }}>
        <fieldset className="field">
          <legend>{t('Rites they perform')} *</legend>
          <div className="tag-list" style={{ margin: '6px 0 10px' }}>
            {COMMON_SERVICES.map((s) => (
              <button key={s.key} type="button" className="tag tag-blue" aria-pressed={has(s.key)} onClick={() => setServices(has(s.key) ? services.filter((x) => x.key !== s.key) : [...services, { ...s }])}>
                {nameOf(s.name)}
              </button>
            ))}
          </div>
          {services.length ? (
            <table className="data">
              <thead>
                <tr>
                  <th>{t('Rite')}</th>
                  <th>{t('Minutes')}</th>
                  <th>{t('Dakshina in taka (optional)')}</th>
                  <th>{t('Also online')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.key}>
                    <td>{nameOf(s.name)}</td>
                    <td>
                      <input className="input" type="number" min={15} max={720} step={15} value={s.durationMinutes || ''} onChange={(e) => patch(s.key, { durationMinutes: Number(e.target.value) })} aria-label={t('Minutes for {name}', { name: nameOf(s.name) })} />
                    </td>
                    <td>
                      <input
                        className="input"
                        inputMode="numeric"
                        value={s.fee ?? ''}
                        onChange={(e) => {
                          const fee = e.target.value.replace(/\D/g, '');
                          patch(s.key, { fee: fee ? Number(fee) : null, currency: fee ? (s.currency ?? 'BDT') : null });
                        }}
                        aria-label={t('Dakshina for {name}', { name: nameOf(s.name) })}
                      />
                    </td>
                    <td>
                      <input type="checkbox" checked={!!s.online} onChange={(e) => patch(s.key, { online: e.target.checked })} aria-label={t('{name} online', { name: nameOf(s.name) })} />
                    </td>
                    <td>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setServices(services.filter((x) => x.key !== s.key))}>
                        {t('Remove')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          <div className="actions" style={{ marginTop: 8 }}>
            <input className="input" style={{ maxWidth: 280 }} placeholder={t('Another rite')} aria-label={t('Another rite')} value={custom} onChange={(e) => setCustom(e.target.value)} />
            <button type="button" className="btn" disabled={custom.trim().length < 2} onClick={addCustom}>
              {t('Add')}
            </button>
          </div>
        </fieldset>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="pu-city">{t('City or upazila')}</label>
            <input id="pu-city" className="input" maxLength={120} value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="pu-area">{t('Areas they travel to')}</label>
            <input id="pu-area" className="input" maxLength={300} value={v.serviceArea} onChange={(e) => setV({ ...v, serviceArea: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="pu-phone">{t('Phone')}</label>
            <input id="pu-phone" type="tel" className="input" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
            <p className="help">{t('People see it only after their booking is accepted.')}</p>
          </div>
          <div className="field span-all">
            <label htmlFor="pu-bio">{t('Introduction (Bangla)')}</label>
            <textarea id="pu-bio" className="textarea" lang="bn" value={v.bio} onChange={(e) => setV({ ...v, bio: e.target.value })} />
          </div>
        </div>
        <fieldset className="field">
          <legend>{t('Free hours each week')}</legend>
          <p className="help">{t('People can ask for a time inside these hours. The purohit can also change them in the app.')}</p>
          {hours.map((h, i) => (
            <div key={i} className="actions">
              <select className="select" style={{ width: 'auto' }} value={h.day} onChange={(e) => patchHours(i, { day: Number(e.target.value) })} aria-label={t('Day')}>
                {WEEKDAYS.map((d, n) => (
                  <option key={d} value={n}>
                    {t(d)}
                  </option>
                ))}
              </select>
              <input type="time" className="input" style={{ width: 'auto' }} value={h.start} onChange={(e) => patchHours(i, { start: e.target.value })} aria-label={t('From')} />
              –
              <input type="time" className="input" style={{ width: 'auto' }} value={h.end} onChange={(e) => patchHours(i, { end: e.target.value })} aria-label={t('To')} />
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setHours(hours.filter((_, j) => j !== i))}>
                {t('Remove')}
              </button>
            </div>
          ))}
          <div className="actions">
            <button type="button" className="btn btn-sm" disabled={hours.length >= 21} onClick={() => setHours([...hours, { day: hours.length ? (hours[hours.length - 1].day + 1) % 7 : 5, start: '08:00', end: '18:00' }])}>
              {t('Add hours')}
            </button>
          </div>
          {badHours ? <p className="err">{t('Each time needs a start before its end.')}</p> : null}
        </fieldset>
        <label className="check">
          <input type="checkbox" checked={accepting} onChange={(e) => setAccepting(e.target.checked)} /> {t('Taking bookings now')}
        </label>
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !services.length || badService || badHours}
            onClick={async () => {
              setBusy(true);
              try {
                await api(`/admin/songothon/members/${membershipId}/purohit`, {
                  method: 'PUT',
                  body: {
                    services,
                    city: v.city.trim() || null,
                    serviceArea: v.serviceArea.trim() || null,
                    phone: v.phone.trim() || null,
                    bio: v.bio.trim() ? { ...current?.bio, bn: v.bio.trim() } : null,
                    weeklyHours: hours,
                    acceptingBookings: accepting,
                  },
                });
                toast(current?.active ? t('Saved') : t('{name} can now be booked in the app', { name: fullName }));
                for (const key of ['purohits', 'member-activity']) void qc.invalidateQueries({ queryKey: [key] });
                onClose();
              } catch (e) {
                toast(errorText(e), 'error');
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('Save')}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            {t('Cancel')}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
