'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, humanize } from '@/lib/format';
import { BanDialog, ModerateActions } from '../moderate';

type Item = {
  type: 'post' | 'answer';
  id: string;
  postId: string;
  title: string | null;
  body: string;
  status: string;
  reasons: string[] | null;
  reportCount: number;
  createdAt: string;
  author: { id: string; name: string | null };
  reports: { reason: string; note: string | null; createdAt: string }[];
};

export default function ForumQueuePage() {
  return (
    <Gate module="forum">
      <Queue />
    </Gate>
  );
}

function Queue() {
  const q = useQuery({ queryKey: ['forum', 'queue'], queryFn: () => api<Item[]>('/admin/forum/queue', { query: { limit: 100 } }), refetchInterval: 60_000 });
  const [ban, setBan] = useState<Item['author'] | null>(null);
  return (
    <>
      <PageHeader title="Forum queue" intro="Posts and answers held by the hate and spam filter, and visible ones that users reported. Oldest first." />
      <ErrorBox error={q.error} />
      {q.isLoading ? <Loading /> : null}
      <div style={{ display: 'grid', gap: 12 }}>
        {(q.data ?? []).map((i) => (
          <article key={`${i.type}-${i.id}`} className="panel panel-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <span className={`badge badge-${i.status === 'pending' ? 'review' : 'visible'}`}>{i.status === 'pending' ? 'Held by filter' : `${i.reportCount} reports`}</span>{' '}
                <strong>{i.type === 'post' ? (i.title ?? 'Untitled post') : 'Answer'}</strong>
                <div className="muted small">
                  {i.author.name ?? 'Unnamed user'} · {dateTime(i.createdAt)}
                </div>
              </div>
              <ModerateActions type={i.type} id={i.id} />
            </div>
            <p style={{ whiteSpace: 'pre-wrap', margin: '10px 0' }}>{i.body}</p>
            {i.reasons?.length ? <div className="note-box small">Filter matched: {i.reasons.map(humanize).join(', ')}</div> : null}
            {i.reports.length ? (
              <ul className="small" style={{ margin: '8px 0 0 18px' }}>
                {i.reports.map((r, n) => (
                  <li key={n}>
                    {humanize(r.reason)}
                    {r.note ? `: ${r.note}` : ''} <span className="muted">({dateTime(r.createdAt)})</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="actions" style={{ marginTop: 10 }}>
              {i.type === 'post' ? <PostFlags id={i.id} /> : null}
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setBan(i.author)}>
                Ban author from the forum
              </button>
            </div>
          </article>
        ))}
      </div>
      {q.data && !q.data.length ? <div className="empty">Nothing waiting. The queue refreshes every minute.</div> : null}
      {ban ? <BanDialog user={ban} onClose={() => setBan(null)} /> : null}
    </>
  );
}

function PostFlags({ id }: { id: string }) {
  const toast = useToast();
  const { can } = useSession();
  if (!can('forum', 'write')) return null;
  const set = async (patch: { pinned?: boolean; locked?: boolean }, msg: string) => {
    try {
      await api(`/admin/forum/posts/${id}`, { method: 'PATCH', body: patch });
      toast(msg);
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  return (
    <button type="button" className="btn btn-sm btn-ghost" onClick={() => set({ locked: true }, 'Post locked; no new answers')}>
      Lock post
    </button>
  );
}
