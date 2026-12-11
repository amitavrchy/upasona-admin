'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { KeyValues, OffsetPager } from '@/components/tools';
import { Dialog, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, show } from '@/lib/format';

type Submission = { id: string; userId: string; kind: 'new' | 'correction'; templeId: string | null; data: Record<string, unknown>; note: string | null; status: 'pending' | 'approved' | 'rejected'; reviewNote: string | null; reviewedAt: string | null; createdAt: string };
const LIMIT = 50;

export default function TempleSubmissionsPage() {
  return (
    <Gate module="temples">
      <Submissions />
    </Gate>
  );
}

function Submissions() {
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected' | ''>('pending');
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<Submission | null>(null);
  const list = useQuery({ queryKey: ['temple-subs', status, offset], queryFn: () => api<Submission[]>('/admin/temple-submissions', { query: { status: status || undefined, limit: LIMIT, offset } }) });
  return (
    <>
      <PageHeader title="Temple submissions" intro="New temples and corrections sent by users. Check the details (map position, arati times, contact) before approving; approved temples are marked verified." />
      <div className="filters">
        <select className="select" value={status} onChange={(e) => (setStatus(e.target.value as typeof status), setOffset(0))} aria-label="Status">
          <option value="pending">Waiting for review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">All</option>
        </select>
      </div>
      <ErrorBox error={list.error} />
      {list.isLoading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Sent</th>
                <th>Temple</th>
                <th>Type</th>
                <th>Place</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((s) => (
                <tr key={s.id}>
                  <td className="num">{dateTime(s.createdAt)}</td>
                  <td>
                    <button type="button" className="row-link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} onClick={() => setOpen(s)}>
                      {show(s.data.name)}
                    </button>
                  </td>
                  <td>{s.kind === 'new' ? 'New temple' : 'Correction'}</td>
                  <td>{[s.data.city, s.data.country].filter(Boolean).map(String).join(', ') || '—'}</td>
                  <td>
                    <span className={`badge badge-${s.status === 'pending' ? 'review' : s.status === 'approved' ? 'published' : 'rejected'}`}>{s.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.data?.length ? <div className="empty">No submissions here.</div> : null}
          <OffsetPager offset={offset} limit={LIMIT} count={list.data?.length ?? 0} onChange={setOffset} />
        </div>
      )}
      {open ? <Review s={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function Review({ s, onClose }: { s: Submission; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [note, setNote] = useState('');
  const [license, setLicense] = useState('CC BY-SA 4.0');
  const [publish, setPublish] = useState(false);
  const lat = Number(s.data.latitude);
  const lng = Number(s.data.longitude);
  const done = (msg: string) => {
    toast(msg);
    qc.invalidateQueries({ queryKey: ['temple-subs'] });
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={show(s.data.name)} description={`${s.kind === 'new' ? 'New temple' : 'Correction'} sent ${dateTime(s.createdAt)}`} wide>
      {s.note ? <div className="note-box" style={{ marginBottom: 12 }}>From the user: {s.note}</div> : null}
      {s.templeId ? (
        <p style={{ marginBottom: 8 }}>
          <Link className="row-link" href={`/c/temples/${s.templeId}`}>
            Open the current temple entry
          </Link>
        </p>
      ) : null}
      {Number.isFinite(lat) && Number.isFinite(lng) ? (
        <p style={{ marginBottom: 8 }}>
          <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`} target="_blank" rel="noreferrer noopener">
            Check the position on OpenStreetMap
          </a>
        </p>
      ) : null}
      <div style={{ maxHeight: '40vh', overflowY: 'auto', marginBottom: 12 }}>
        <KeyValues data={s.data} />
      </div>
      {s.status === 'pending' && can('temples', 'review') ? (
        <>
          <div className="grid-form">
            <div className="field span-all">
              <label htmlFor="ts-note">Note to the user (required to reject)</label>
              <textarea id="ts-note" className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            {s.kind === 'new' ? (
              <>
                <div className="field">
                  <label htmlFor="ts-license">License for the entry</label>
                  <input id="ts-license" className="input" value={license} onChange={(e) => setLicense(e.target.value)} />
                </div>
                <label className="check" style={{ alignSelf: 'end' }}>
                  <input type="checkbox" checked={publish} disabled={!can('temples', 'publish')} onChange={(e) => setPublish(e.target.checked)} /> Publish now
                </label>
              </>
            ) : null}
          </div>
          <div className="actions" style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                try {
                  await api(`/admin/temple-submissions/${s.id}/approve`, { body: { publish, reviewNote: note || undefined, license } });
                  done(s.kind === 'new' ? (publish ? 'Temple approved and published' : 'Temple approved as a draft') : 'Correction applied');
                } catch (err) {
                  toast(errorText(err), 'error');
                }
              }}
            >
              Approve
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={note.trim().length < 2}
              onClick={async () => {
                try {
                  await api(`/admin/temple-submissions/${s.id}/reject`, { body: { reviewNote: note } });
                  done('Submission rejected; the user was told why');
                } catch (err) {
                  toast(errorText(err), 'error');
                }
              }}
            >
              Reject
            </button>
          </div>
        </>
      ) : s.reviewNote ? (
        <p className="muted">Review note: {s.reviewNote}</p>
      ) : null}
    </Dialog>
  );
}
