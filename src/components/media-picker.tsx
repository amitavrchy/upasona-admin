'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, type Page } from '@/lib/api';
import { uploadMedia, type MediaAsset, type MediaKind } from '@/lib/upload';
import { errorText, useToast } from './providers';
import { Dialog } from './ui';

const kindFor = (name: string): MediaKind | undefined =>
  /audio/i.test(name) ? 'audio' : /video/i.test(name) ? 'video' : /pdf/i.test(name) ? 'pdf' : /cover|image|photo|icon|thumb/i.test(name) ? 'image' : undefined;

export function UploadForm({ accept, onDone }: { accept?: string; onDone: (asset: MediaAsset) => void }) {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [license, setLicense] = useState('');
  const [attribution, setAttribution] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!file) return;
        setBusy(true);
        try {
          const asset = await uploadMedia(file, { title, license, attribution });
          toast('Uploaded');
          onDone(asset);
        } catch (err) {
          toast(errorText(err), 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="field span-all">
        <label htmlFor="up-file" className="req">
          File
        </label>
        <input id="up-file" type="file" accept={accept} required onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>
      <div className="field">
        <label htmlFor="up-title">Title</label>
        <input id="up-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={file?.name} />
      </div>
      <div className="field">
        <label htmlFor="up-license" className="req">
          License
        </label>
        <input id="up-license" className="input" required value={license} onChange={(e) => setLicense(e.target.value)} placeholder="CC-BY-SA-4.0" />
      </div>
      <div className="field span-all">
        <label htmlFor="up-attr">Attribution</label>
        <input id="up-attr" className="input" value={attribution} onChange={(e) => setAttribution(e.target.value)} placeholder="Who made it, as it should be credited" />
      </div>
      <div className="actions span-all">
        <button className="btn btn-primary" disabled={!file || !license || busy}>
          {busy ? 'Uploading…' : 'Upload'}
        </button>
      </div>
    </form>
  );
}

/** A storage key field with upload and pick-from-library buttons. */
export function MediaKeyInput({ id, name, value, onChange }: { id: string; name: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState<'upload' | 'pick' | null>(null);
  const kind = kindFor(name);
  const accept = kind === 'audio' ? 'audio/*' : kind === 'video' ? 'video/*' : kind === 'pdf' ? 'application/pdf' : kind === 'image' ? 'image/*' : undefined;
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Storage key" />
        <button type="button" className="btn btn-sm" style={{ height: 34 }} onClick={() => setOpen('upload')}>
          Upload
        </button>
        <button type="button" className="btn btn-sm" style={{ height: 34 }} onClick={() => setOpen('pick')}>
          Library
        </button>
      </div>
      <Dialog open={open === 'upload'} onOpenChange={(v) => setOpen(v ? 'upload' : null)} title="Upload a file" description="Files go straight to storage; the license is saved with the file.">
        <UploadForm
          accept={accept}
          onDone={(a) => {
            onChange(a.key);
            setOpen(null);
          }}
        />
      </Dialog>
      <Dialog open={open === 'pick'} onOpenChange={(v) => setOpen(v ? 'pick' : null)} title="Choose from the media library" wide>
        <MediaPickList
          kind={kind}
          onPick={(a) => {
            onChange(a.key);
            setOpen(null);
          }}
        />
      </Dialog>
    </div>
  );
}

function MediaPickList({ kind, onPick }: { kind?: MediaKind; onPick: (a: MediaAsset) => void }) {
  const [q, setQ] = useState('');
  const list = useQuery({ queryKey: ['media', kind, q], queryFn: () => api<Page<MediaAsset>>('/admin/media', { query: { kind, q: q || undefined, limit: 60 } }) });
  return (
    <div>
      <input className="input" placeholder="Search by title" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} aria-label="Search media" />
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Title</th>
              <th>Kind</th>
              <th>License</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(list.data?.items ?? []).map((a) => (
              <tr key={a.id}>
                <td className="clip">{a.title ?? a.key}</td>
                <td>{a.kind}</td>
                <td>{a.license}</td>
                <td>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => onPick(a)}>
                    Use
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data && !list.data.items.length ? <div className="empty">No files yet. Upload one first.</div> : null}
      </div>
    </div>
  );
}
