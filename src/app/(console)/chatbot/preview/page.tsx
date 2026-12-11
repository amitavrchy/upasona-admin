'use client';

import { useState } from 'react';
import { errorText, useToast } from '@/components/providers';
import { Gate, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { humanize } from '@/lib/format';
import { TRADITIONS, type Tradition } from '../shared';

type Passage = { chunkId: string; documentId: string; title: string; url: string | null; page: number | null; tradition: string; license: string; text: string; score: number };

export default function PreviewPage() {
  return (
    <Gate module="chatbot">
      <Preview />
    </Gate>
  );
}

function Preview() {
  const toast = useToast();
  const [question, setQuestion] = useState('');
  const [traditions, setTraditions] = useState<Tradition[]>([]);
  const [result, setResult] = useState<Passage[] | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <PageHeader
        title="Try a question"
        intro="See which passages the assistant would be given for a question, with their match scores. No answer is generated and nothing is logged. If nothing is listed, users get “I couldn’t find this in the approved sources”."
      />
      <form
        className="panel panel-pad"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            setResult(await api<Passage[]>('/admin/chatbot/preview', { body: { question, traditions: traditions.length ? traditions : undefined } }));
          } catch (err) {
            toast(errorText(err), 'error');
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="field">
          <label htmlFor="pv-q" className="req">
            Question
          </label>
          <textarea id="pv-q" className="textarea" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="গীতায় কর্মযোগ সম্পর্কে কী বলা হয়েছে?" required minLength={2} />
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: '12px 0' }}>
          <legend className="label">Only these traditions (leave empty for all)</legend>
          <div className="actions">
            {TRADITIONS.map((t) => (
              <label key={t} className="check">
                <input type="checkbox" checked={traditions.includes(t)} onChange={(e) => setTraditions(e.target.checked ? [...traditions, t] : traditions.filter((x) => x !== t))} /> {humanize(t)}
              </label>
            ))}
          </div>
        </fieldset>
        <button className="btn btn-primary" disabled={busy || question.trim().length < 2}>
          {busy ? 'Searching…' : 'Find passages'}
        </button>
      </form>
      {result ? (
        <div className="section">
          {result.length ? (
            <div style={{ display: 'grid', gap: 10 }}>
              {result.map((p, i) => (
                <article key={p.chunkId} className="panel panel-pad">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <strong>
                      [{i + 1}] {p.title}
                      {p.page ? `, page ${p.page}` : ''}
                    </strong>
                    <span className="num">match {p.score.toFixed(3)}</span>
                  </div>
                  <div className="muted small">
                    {humanize(p.tradition)} · {p.license}
                    {p.url ? (
                      <>
                        {' · '}
                        <a href={p.url} target="_blank" rel="noreferrer noopener">
                          source
                        </a>
                      </>
                    ) : null}
                  </div>
                  <p style={{ whiteSpace: 'pre-wrap', marginTop: 6 }}>{p.text}</p>
                </article>
              ))}
            </div>
          ) : (
            <div className="note-box">No passage is close enough. The assistant would say it couldn’t find this in the approved sources, without calling the model.</div>
          )}
        </div>
      ) : null}
    </>
  );
}
