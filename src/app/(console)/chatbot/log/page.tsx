'use client';

import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { pct } from '@/components/charts';
import { errorText, useSession, useToast } from '@/components/providers';
import { Dialog, ErrorBox, Gate, Loading, PageHeader, Stat } from '@/components/ui';
import { api, type Page } from '@/lib/api';
import { dateTime, number } from '@/lib/format';

type Citation = { n: number; documentId: string; title: string; url: string | null; page: number | null; tradition: string; license: string; citedText: string };
type Message = {
  id: string;
  question: string;
  answer: string | null;
  status: string;
  citations: Citation[];
  locale: string;
  traditions: string[];
  topScore: number | null;
  model: string | null;
  latencyMs: number | null;
  blockedReason: string | null;
  feedback: number | null;
  feedbackNote: string | null;
  flagged: boolean;
  flagReason: string | null;
  reviewStatus: 'open' | 'ok' | 'wrong' | null;
  reviewNote: string | null;
  createdAt: string;
};
type Stats = { days: number; questions: number; users: number; helpful: number; unhelpful: number; flaggedOpen: number; avgLatencyMs: number; byStatus: { status: string; count: number }[]; embeddings: string };

const STATUS_LABEL: Record<string, string> = { answered: 'Answered', not_found: 'Not in sources', blocked: 'Blocked', refused: 'Declined', error: 'Error' };

export default function AnswerLogPage() {
  return (
    <Gate module="chatbot">
      <AnswerLog />
    </Gate>
  );
}

function AnswerLog() {
  const [f, setF] = useState<{ status: string; flagged: string; feedback: string; review: string; q: string }>({ status: '', flagged: '', feedback: '', review: '', q: '' });
  const [open, setOpen] = useState<Message | null>(null);
  const stats = useQuery({ queryKey: ['chat-stats'], queryFn: () => api<Stats>('/admin/chatbot/stats', { query: { days: 30 } }) });
  const query = { status: f.status || undefined, flagged: f.flagged || undefined, feedback: f.feedback || undefined, review: f.review || undefined, q: f.q || undefined, limit: 50 };
  const log = useInfiniteQuery({
    queryKey: ['chat-log', query],
    queryFn: ({ pageParam }) => api<Page<Message>>('/admin/chatbot/messages', { query: { ...query, cursor: pageParam ?? undefined } }),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
  });
  const rows = log.data?.pages.flatMap((p) => p.items) ?? [];
  const s = stats.data;
  const rated = s ? s.helpful + s.unhelpful : 0;

  return (
    <>
      <PageHeader title="Answer log" intro="Every question and what the assistant replied, with its citations. Review flagged and unhelpful answers; mark wrong ones so sources or the blocklist can be fixed." />
      {s ? (
        <dl className="stat-row" style={{ marginBottom: 18 }}>
          <Stat label="Questions (30 days)" value={number(s.questions)} />
          <Stat label="People asking" value={number(s.users)} />
          <Stat label="Rated helpful" value={rated ? pct(s.helpful / rated) : '—'} />
          <Stat label="Flags to review" value={number(s.flaggedOpen)} />
          <Stat label="Average reply time" value={`${(s.avgLatencyMs / 1000).toFixed(1)} s`} />
          <Stat label="Not in sources" value={number(s.byStatus.find((b) => b.status === 'not_found')?.count ?? 0)} />
        </dl>
      ) : null}
      <div className="filters">
        <input className="input" type="search" placeholder="Search questions and answers" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search" />
        <select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Outcome">
          <option value="">Any outcome</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select className="select" value={f.flagged} onChange={(e) => setF({ ...f, flagged: e.target.value })} aria-label="Flagged">
          <option value="">Flagged or not</option>
          <option value="true">Flagged by a user</option>
          <option value="false">Not flagged</option>
        </select>
        <select className="select" value={f.feedback} onChange={(e) => setF({ ...f, feedback: e.target.value })} aria-label="Feedback">
          <option value="">Any rating</option>
          <option value="1">Helpful</option>
          <option value="-1">Not helpful</option>
        </select>
        <select className="select" value={f.review} onChange={(e) => setF({ ...f, review: e.target.value })} aria-label="Review">
          <option value="">Any review state</option>
          <option value="open">Needs review</option>
          <option value="ok">Reviewed: fine</option>
          <option value="wrong">Reviewed: wrong</option>
        </select>
      </div>
      <ErrorBox error={log.error} />
      {log.isLoading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Asked</th>
                <th>Question</th>
                <th>Outcome</th>
                <th>Sources</th>
                <th>Rating</th>
                <th>Review</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td className="num">{dateTime(m.createdAt)}</td>
                  <td className="clip">
                    <button type="button" className="row-link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }} onClick={() => setOpen(m)}>
                      {m.question}
                    </button>
                  </td>
                  <td>
                    <span className={`badge badge-${m.status === 'answered' ? 'published' : m.status === 'not_found' ? 'draft' : 'error'}`}>{STATUS_LABEL[m.status] ?? m.status}</span>
                  </td>
                  <td className="num">{m.citations?.length ?? 0}</td>
                  <td>{m.feedback === 1 ? 'Helpful' : m.feedback === -1 ? 'Not helpful' : '—'}</td>
                  <td>
                    {m.flagged ? <span className="badge badge-error">Flagged</span> : null} {m.reviewStatus && m.reviewStatus !== 'open' ? <span className={`badge badge-${m.reviewStatus === 'ok' ? 'ok' : 'bad'}`}>{m.reviewStatus}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length ? <div className="empty">No questions match these filters.</div> : null}
          {log.hasNextPage ? (
            <div className="table-foot">
              <button type="button" className="btn btn-sm" onClick={() => log.fetchNextPage()} disabled={log.isFetchingNextPage}>
                {log.isFetchingNextPage ? 'Loading…' : 'Load older'}
              </button>
            </div>
          ) : null}
        </div>
      )}
      {open ? <MessageDialog m={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function MessageDialog({ m, onClose }: { m: Message; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [note, setNote] = useState(m.reviewNote ?? '');
  const review = async (patch: Partial<Pick<Message, 'reviewStatus' | 'flagged'>>) => {
    try {
      await api(`/admin/chatbot/messages/${m.id}`, { method: 'PATCH', body: { ...patch, reviewNote: note || null } });
      toast('Review saved');
      qc.invalidateQueries({ queryKey: ['chat-log'] });
      qc.invalidateQueries({ queryKey: ['chat-stats'] });
      onClose();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Question and answer" description={`${dateTime(m.createdAt)} · ${m.locale} · ${m.model ?? 'no model call'}${m.topScore !== null ? ` · best match ${m.topScore.toFixed(2)}` : ''}`} wide>
      <h3>Question</h3>
      <p style={{ marginBottom: 12 }}>{m.question}</p>
      <h3>Answer</h3>
      <p style={{ whiteSpace: 'pre-wrap', marginBottom: 12 }}>{m.answer ?? m.blockedReason ?? '—'}</p>
      {m.citations?.length ? (
        <>
          <h3>Citations</h3>
          <ol style={{ margin: '6px 0 12px 18px' }}>
            {m.citations.map((c) => (
              <li key={c.n} style={{ marginBottom: 6 }}>
                <strong>{c.title}</strong>
                {c.page ? `, page ${c.page}` : ''} <span className="muted small">({c.tradition}, {c.license})</span>
                {c.url ? (
                  <>
                    {' '}
                    <a href={c.url} target="_blank" rel="noreferrer noopener">
                      open
                    </a>
                  </>
                ) : null}
                <div className="muted small">“{c.citedText}”</div>
              </li>
            ))}
          </ol>
        </>
      ) : null}
      {m.flagReason ? <div className="note-box" style={{ marginBottom: 12 }}>User flag: {m.flagReason}</div> : null}
      {m.feedbackNote ? <div className="note-box" style={{ marginBottom: 12 }}>User feedback: {m.feedbackNote}</div> : null}
      {can('chatbot', 'write') ? (
        <>
          <div className="field">
            <label htmlFor="rv-note">Reviewer note</label>
            <textarea id="rv-note" className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="actions" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary" onClick={() => review({ reviewStatus: 'ok', flagged: false })}>
              Answer is fine
            </button>
            <button type="button" className="btn btn-danger" onClick={() => review({ reviewStatus: 'wrong' })}>
              Answer is wrong
            </button>
            <button type="button" className="btn" onClick={() => review({ reviewStatus: 'open', flagged: !m.flagged })}>
              {m.flagged ? 'Remove flag' : 'Flag for later'}
            </button>
          </div>
        </>
      ) : null}
    </Dialog>
  );
}
