'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { UploadForm } from '@/components/media-picker';
import { errorText, useSession, useToast } from '@/components/providers';
import { RefSelect } from '@/components/ref-select';
import { OffsetPager } from '@/components/tools';
import { ConfirmButton, Dialog, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, humanize } from '@/lib/format';
import type { MediaAsset } from '@/lib/upload';
import { TRADITIONS, type Tradition } from '../shared';

type Doc = { id: string; kind: 'web' | 'pdf' | 'library'; siteId: string | null; url: string | null; title: string; tradition: string; license: string; status: string; error: string | null; chunkCount: number; fetchedAt: string | null; updatedAt: string };
type Chunk = { id: string; ordinal: number; page: number | null; text: string };

const LIMIT = 50;

export default function DocumentsPage() {
  return (
    <Gate module="chatbot">
      <Documents />
    </Gate>
  );
}

function Documents() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [offset, setOffset] = useState(0);
  const [chunksOf, setChunksOf] = useState<Doc | null>(null);
  const [adding, setAdding] = useState(false);
  const docs = useQuery({ queryKey: ['chat-docs', status, kind, offset], queryFn: () => api<Doc[]>('/admin/chatbot/documents', { query: { status: status || undefined, kind: kind || undefined, limit: LIMIT, offset } }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['chat-docs'] });
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast(ok);
      refresh();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  return (
    <>
      <PageHeader
        title="Indexed documents"
        intro="Everything the assistant can quote: pages crawled from approved sites, uploaded PDFs and published library books. Only indexed documents are searched."
        actions={
          can('chatbot', 'write') ? (
            <>
              <button type="button" className="btn" onClick={() => act(() => api('/admin/chatbot/library/sync', { body: {} }), 'Library books queued for indexing')}>
                Sync library books
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
                Add PDF
              </button>
            </>
          ) : null
        }
      />
      <div className="filters">
        <select className="select" value={status} onChange={(e) => (setStatus(e.target.value), setOffset(0))} aria-label="Status">
          <option value="">Any status</option>
          {['pending', 'indexed', 'failed', 'robots_blocked'].map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </select>
        <select className="select" value={kind} onChange={(e) => (setKind(e.target.value), setOffset(0))} aria-label="Kind">
          <option value="">Any kind</option>
          <option value="web">Web pages</option>
          <option value="pdf">PDFs</option>
          <option value="library">Library books</option>
        </select>
      </div>
      <ErrorBox error={docs.error} />
      {docs.isLoading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Title</th>
                <th>Kind</th>
                <th>Tradition</th>
                <th>Status</th>
                <th>Passages</th>
                <th>Fetched</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(docs.data ?? []).map((d) => (
                <tr key={d.id}>
                  <td className="clip">
                    {d.title}
                    {d.url ? (
                      <div className="muted small clip">
                        <a href={d.url} target="_blank" rel="noreferrer noopener">
                          {d.url}
                        </a>
                      </div>
                    ) : null}
                    {d.error ? <div className="err small">{d.error}</div> : null}
                  </td>
                  <td>{humanize(d.kind)}</td>
                  <td>{humanize(d.tradition)}</td>
                  <td>
                    <span className={`badge badge-${d.status === 'indexed' ? 'published' : d.status === 'failed' ? 'error' : 'draft'}`}>{d.status}</span>
                  </td>
                  <td className="num">{d.chunkCount}</td>
                  <td className="num">{dateTime(d.fetchedAt)}</td>
                  <td>
                    <div className="actions">
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setChunksOf(d)} disabled={!d.chunkCount}>
                        Passages
                      </button>
                      {can('chatbot', 'write') ? (
                        <>
                          <button type="button" className="btn btn-sm btn-ghost" onClick={() => act(() => api(`/admin/chatbot/documents/${d.id}/reindex`, { body: {} }), 'Queued for indexing')}>
                            Reindex
                          </button>
                          <ConfirmButton small danger label="Remove" confirm={`Remove “${d.title}” and its passages from the index?`} onConfirm={() => act(() => api(`/admin/chatbot/documents/${d.id}`, { method: 'DELETE' }), 'Removed')} />
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!docs.data?.length ? <div className="empty">No documents yet. Add an approved site under Chatbot sites, or upload a PDF.</div> : null}
          <OffsetPager offset={offset} limit={LIMIT} count={docs.data?.length ?? 0} onChange={setOffset} />
        </div>
      )}
      {chunksOf ? <Chunks doc={chunksOf} onClose={() => setChunksOf(null)} /> : null}
      {adding ? <AddPdf onClose={() => setAdding(false)} onDone={refresh} /> : null}
    </>
  );
}

function Chunks({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const chunks = useQuery({ queryKey: ['chat-chunks', doc.id], queryFn: () => api<Chunk[]>(`/admin/chatbot/documents/${doc.id}/chunks`) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={doc.title} description={`${doc.chunkCount} passages, as the assistant sees them`} wide>
      {chunks.isLoading ? <Loading /> : null}
      <div style={{ maxHeight: '60vh', overflowY: 'auto', display: 'grid', gap: 10 }}>
        {(chunks.data ?? []).map((c) => (
          <div key={c.id} className="panel panel-pad">
            <div className="muted small">
              Passage {c.ordinal + 1}
              {c.page ? `, page ${c.page}` : ''}
            </div>
            <p style={{ whiteSpace: 'pre-wrap' }}>{c.text}</p>
          </div>
        ))}
      </div>
    </Dialog>
  );
}

function AddPdf({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [asset, setAsset] = useState<MediaAsset | null>(null);
  const [title, setTitle] = useState('');
  const [tradition, setTradition] = useState<Tradition>('general');
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Add a PDF to the assistant" description="Upload the file with its license, then say which tradition it belongs to. It is indexed in the background." wide>
      {!asset ? (
        <UploadForm
          accept="application/pdf"
          onDone={(a) => {
            setAsset(a);
            setTitle(a.title ?? '');
          }}
        />
      ) : (
        <form
          className="grid-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await api('/admin/chatbot/documents/pdf', { body: { title, mediaKey: asset.key, tradition, sourceId, license: asset.license, attribution: asset.attribution ?? null } });
              toast('PDF added and queued for indexing');
              onDone();
              onClose();
            } catch (err) {
              toast(errorText(err), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="field span-all">
            <label htmlFor="pdf-title" className="req">
              Title
            </label>
            <input id="pdf-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="pdf-trad">Tradition</label>
            <select id="pdf-trad" className="select" value={tradition} onChange={(e) => setTradition(e.target.value as Tradition)}>
              {TRADITIONS.map((t) => (
                <option key={t} value={t}>
                  {humanize(t)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pdf-src">Source</label>
            <RefSelect id="pdf-src" resource="sources" value={sourceId} onChange={setSourceId} nullable />
          </div>
          <div className="actions span-all">
            <button className="btn btn-primary" disabled={busy || !title}>
              {busy ? 'Adding…' : 'Add to index'}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
