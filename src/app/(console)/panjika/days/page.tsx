'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ImportDialog } from '@/components/import-dialog';
import { errorText, useSession, useToast } from '@/components/providers';
import { MonthNav, RegionSelect, addDaysIso, daysInMonth, monthStart, todayIso, useDefaultRegion, zonedHm, zonedIso } from '@/components/tools';
import { ConfirmButton, Dialog, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, show } from '@/lib/format';

type Day = {
  date: string;
  source: 'computed' | 'verified';
  sunrise: string | null;
  sunset: string | null;
  tithi: { number: number; name: unknown; pakshaName: unknown; endsAt: string | null };
  nakshatra: { number: number; name: unknown; endsAt: string | null };
  rahuKaal: { start: string; end: string } | null;
  special: { key: string; name: unknown }[];
  note: unknown;
  festivals: { name: unknown }[];
  updatedAt: string;
};

const SPECIAL = ['ekadashi', 'purnima', 'amavasya'] as const;

export default function PanjikaDaysPage() {
  return (
    <Gate module="panjika">
      <PanjikaDays />
    </Gate>
  );
}

function PanjikaDays() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const region = useDefaultRegion('code');
  const [month, setMonth] = useState(monthStart(todayIso()));
  const [edit, setEdit] = useState<Day | null>(null);
  const tz = region.region?.timezone ?? 'UTC';
  const to = addDaysIso(month, daysInMonth(month) - 1);
  const days = useQuery({
    queryKey: ['panjika-days', region.value, month],
    queryFn: () => api<Day[]>('/admin/panjika/days', { query: { region: region.value, from: month, to } }),
    enabled: !!region.value,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['panjika-days'] });
  const hm = (iso: string | null | undefined) => zonedHm(iso, tz) || '—';

  return (
    <>
      <PageHeader
        title="Panjika days"
        intro="Tithi, nakshatra, sun times and Rahu kaal are computed for each region. Correct a day when a trusted almanac differs; corrected days are marked verified and never recomputed. Calendar data only: no puja procedures."
        actions={
          can('panjika', 'write') ? (
            <>
              <ImportDialog
                path="panjika/days"
                title="Day corrections"
                endpoint="/admin/panjika/days/import"
                withDefaults={false}
                description="Columns: region (code), date, tithi (1–30), nakshatra (1–27), sunrise, sunset, rahu_kaal_start, rahu_kaal_end (local HH:MM), special (ekadashi|purnima|amavasya, separated by |), note.bn. Blank cells keep the computed value."
                onDone={refresh}
              />
              <ConfirmButton
                label="Recompute month"
                confirm={`Recompute ${month.slice(0, 7)} for ${region.value}? Verified days stay as they are.`}
                onConfirm={async () => {
                  try {
                    const r = await api<{ updated: number; skippedVerified: number }>('/admin/panjika/recompute', { body: { region: region.value, from: month, days: daysInMonth(month) } });
                    toast(`Recomputed ${r.updated} days; ${r.skippedVerified} verified days kept`);
                    refresh();
                  } catch (err) {
                    toast(errorText(err), 'error');
                  }
                }}
              />
            </>
          ) : null
        }
      />
      <div className="filters">
        <RegionSelect value={region.value} onChange={region.setValue} by="code" />
        <MonthNav month={month} onChange={setMonth} />
        <span className="muted small">Times in {tz}</span>
      </div>
      <ErrorBox error={days.error} />
      {days.isLoading || !region.value ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tithi</th>
                <th>Nakshatra</th>
                <th>Sunrise</th>
                <th>Sunset</th>
                <th>Rahu kaal</th>
                <th>Special days and festivals</th>
                <th>Source</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(days.data ?? []).map((d) => (
                <tr key={d.date}>
                  <td className="num">{d.date}</td>
                  <td>
                    {show(d.tithi.name)} <span className="muted small">({show(d.tithi.pakshaName)}, until {hm(d.tithi.endsAt)})</span>
                  </td>
                  <td>
                    {show(d.nakshatra.name)} <span className="muted small">(until {hm(d.nakshatra.endsAt)})</span>
                  </td>
                  <td className="num">{hm(d.sunrise)}</td>
                  <td className="num">{hm(d.sunset)}</td>
                  <td className="num">{d.rahuKaal ? `${hm(d.rahuKaal.start)}–${hm(d.rahuKaal.end)}` : '—'}</td>
                  <td>
                    {[...d.special.map((s) => show(s.name)), ...d.festivals.map((f) => show(f.name))].join(', ') || '—'}
                  </td>
                  <td>
                    <span className={`badge badge-${d.source === 'verified' ? 'approved' : 'draft'}`}>{d.source}</span>
                  </td>
                  <td>
                    {can('panjika', 'write') ? (
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEdit(d)}>
                        Correct
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit ? <EditDay day={edit} region={region.value} tz={tz} onClose={() => setEdit(null)} onSaved={refresh} /> : null}
    </>
  );
}

function EditDay({ day, region, tz, onClose, onSaved }: { day: Day; region: string; tz: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({
    tithi: day.tithi.number,
    nakshatra: day.nakshatra.number,
    sunrise: zonedHm(day.sunrise, tz),
    sunset: zonedHm(day.sunset, tz),
    rahuStart: zonedHm(day.rahuKaal?.start, tz),
    rahuEnd: zonedHm(day.rahuKaal?.end, tz),
    special: day.special.map((s) => s.key),
    note: (day.note as { bn?: string; en?: string } | null)?.bn ?? '',
    noteEn: (day.note as { bn?: string; en?: string } | null)?.en ?? '',
  });
  const at = (v: string) => (v ? zonedIso(day.date, v, tz) : null);
  const save = async () => {
    try {
      await api(`/admin/panjika/days/${encodeURIComponent(region)}/${day.date}`, {
        method: 'PUT',
        body: {
          tithi: f.tithi,
          nakshatra: f.nakshatra,
          sunrise: at(f.sunrise),
          sunset: at(f.sunset),
          rahuKaalStart: at(f.rahuStart),
          rahuKaalEnd: at(f.rahuEnd),
          special: f.special,
          note: f.note ? { bn: f.note, ...(f.noteEn ? { en: f.noteEn } : {}) } : null,
        },
      });
      toast('Day corrected and marked verified');
      onSaved();
      onClose();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  const revert = async () => {
    try {
      await api(`/admin/panjika/days/${encodeURIComponent(region)}/${day.date}`, { method: 'DELETE' });
      toast('Back to computed values');
      onSaved();
      onClose();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Correct ${day.date}`} description={`Local times in ${tz}. Last change ${dateTime(day.updatedAt)}.`} wide>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="pd-tithi">Tithi (1–15 shukla, 16–30 krishna)</label>
          <input id="pd-tithi" type="number" min={1} max={30} className="input" value={f.tithi} onChange={(e) => setF({ ...f, tithi: Number(e.target.value) })} />
        </div>
        <div className="field">
          <label htmlFor="pd-nak">Nakshatra (1–27)</label>
          <input id="pd-nak" type="number" min={1} max={27} className="input" value={f.nakshatra} onChange={(e) => setF({ ...f, nakshatra: Number(e.target.value) })} />
        </div>
        {(
          [
            ['sunrise', 'Sunrise'],
            ['sunset', 'Sunset'],
            ['rahuStart', 'Rahu kaal starts'],
            ['rahuEnd', 'Rahu kaal ends'],
          ] as const
        ).map(([k, label]) => (
          <div className="field" key={k}>
            <label htmlFor={`pd-${k}`}>{label}</label>
            <input id={`pd-${k}`} type="time" className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          </div>
        ))}
        <fieldset className="field span-all" style={{ border: 0, padding: 0 }}>
          <legend className="label">Special days</legend>
          <div className="actions">
            {SPECIAL.map((s) => (
              <label key={s} className="check">
                <input type="checkbox" checked={f.special.includes(s)} onChange={(e) => setF({ ...f, special: e.target.checked ? [...f.special, s] : f.special.filter((x) => x !== s) })} /> {s}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="pd-note">Note (বাংলা)</label>
          <input id="pd-note" className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="pd-note-en">Note (English)</label>
          <input id="pd-note-en" className="input" value={f.noteEn} onChange={(e) => setF({ ...f, noteEn: e.target.value })} />
        </div>
      </div>
      <div className="actions" style={{ marginTop: 16 }}>
        <button type="button" className="btn btn-primary" onClick={save}>
          Save correction
        </button>
        {day.source === 'verified' ? (
          <button type="button" className="btn" onClick={revert}>
            Go back to computed
          </button>
        ) : null}
      </div>
    </Dialog>
  );
}
