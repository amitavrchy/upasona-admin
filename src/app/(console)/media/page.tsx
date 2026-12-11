'use client';

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { UploadForm } from '@/components/media-picker';
import { errorText, useSession, useToast } from '@/components/providers';
import { ConfirmButton, Dialog, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api, type Page } from '@/lib/api';
import { dateTime, humanize } from '@/lib/format';
import type { MediaAsset } from '@/lib/upload';

const KINDS = ['image', 'audio', 'video', 'pdf', 'other'];
const size = (n: number) => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function MediaPage() {
  return (
    <Gate module="media">
      <Media />
    </Gate>
  );
}

function Media() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [uploading, setUploading] = useState(false);
  const list = useInfiniteQuery({
    queryKey: ['media', kind, q],
    queryFn: ({ pageParam }) => api<Page<MediaAsset & { url: string | null }>>('/admin/media', { query: { kind: kind || undefined, q: q || undefined, limit: 48, cursor: pageParam ?? undefined } }),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
  });
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <>
      <PageHeader
        title="Media library"
        intro="Images, audio, video and PDFs used across the app. Every file carries its license and attribution, which the app shows next to it. Files are served through short-lived signed links."
        actions={
          can('media', 'write') ? (
            <button type="button" className="btn btn-primary" onClick={() => setUploading(true)}>
              Upload
            </button>
          ) : null
        }
      />
      <div className="filters">
        <input className="input" type="search" placeholder="Title or key" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select className="select" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind">
          <option value="">All kinds</option>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {humanize(k)}
            </option>
          ))}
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
                <th>Preview</th>
                <th>Title</th>
                <th>Kind</th>
                <th>License</th>
                <th>Size</th>
                <th>Uploaded</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td style={{ width: 140 }}>
                    {a.url && a.kind === 'image' ? (
                      // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived storage URLs
                      <img src={a.url} alt={a.title ?? ''} style={{ width: 120, height: 72, objectFit: 'cover', borderRadius: 6 }} />
                    ) : a.url && a.kind === 'audio' ? (
                      <audio controls preload="none" src={a.url} style={{ width: 200 }} />
                    ) : a.url ? (
                      <a href={a.url} target="_blank" rel="noreferrer noopener">
                        Open
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {a.title ?? '—'}
                    <div className="muted small clip" style={{ maxWidth: 280 }}>
                      <code>{a.key}</code>
                    </div>
                    {!a.confirmed ? <span className="badge badge-pending">Upload not confirmed</span> : null}
                  </td>
                  <td>{humanize(a.kind)}</td>
                  <td>
                    {a.license}
                    {a.attribution ? <div className="muted small">{a.attribution}</div> : null}
                  </td>
                  <td className="num">
                    {size(a.size)}
                    {a.durationSeconds ? <div className="muted small">{Math.round(a.durationSeconds)} s</div> : null}
                  </td>
                  <td className="num">{dateTime(a.createdAt)}</td>
                  <td>
                    <div className="actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => {
                          void navigator.clipboard.writeText(a.key);
                          toast('Storage key copied');
                        }}
                      >
                        Copy key
                      </button>
                      {can('media', 'delete') ? (
                        <ConfirmButton
                          small
                          danger
                          label="Delete"
                          confirm="Delete this file? Content that still points to it will show nothing."
                          onConfirm={async () => {
                            try {
                              await api(`/admin/media/${a.id}`, { method: 'DELETE' });
                              toast('Deleted');
                              qc.invalidateQueries({ queryKey: ['media'] });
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
          {!rows.length ? <div className="empty">No files yet. Upload one to use it in content.</div> : null}
          {list.hasNextPage ? (
            <div className="table-foot">
              <button type="button" className="btn btn-sm" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>
                Load more
              </button>
            </div>
          ) : null}
        </div>
      )}
      <Dialog open={uploading} onOpenChange={setUploading} title="Upload a file" description="The file goes straight to storage; the license is required." wide>
        <UploadForm
          onDone={() => {
            setUploading(false);
            qc.invalidateQueries({ queryKey: ['media'] });
          }}
        />
      </Dialog>
    </>
  );
}
