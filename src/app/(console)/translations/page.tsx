'use client';

import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { LOCALE_NAMES, humanize, type Localized } from '@/lib/format';
import { resourceByPath } from '@/lib/resources';

type Locale = 'en' | 'hi' | 'sa';
type Summary = { entityType: string; module: string; path: string | null; fields: string[]; total: number; missing: number };
type Items = { fields: string[]; items: { id: string; label: string; status: string | null; fields: Record<string, Localized | null> }[]; nextCursor: string | null };

export default function TranslationsPage() {
  return (
    <Gate module="translations">
      <Translations />
    </Gate>
  );
}

const typeTitle = (s: { entityType: string; path: string | null }) => (s.path && resourceByPath(s.path)?.title) || humanize(s.entityType);

function Translations() {
  const [locale, setLocale] = useState<Locale>('en');
  const [type, setType] = useState<Summary | null>(null);
  const summary = useQuery({ queryKey: ['tr-summary', locale], queryFn: () => api<Summary[]>('/admin/content/translations/summary', { query: { locale } }) });
  const rows = (summary.data ?? []).filter((s) => s.total > 0).sort((a, b) => b.missing - a.missing);
  return (
    <>
      <PageHeader
        title="Translations"
        intro="Bangla is the source language. Pick a language to see what still needs translating, then fill it in beside the Bangla text. Saving records a new version of the item."
      />
      <div className="filters">
        <div className="tabs" role="tablist" aria-label="Target language">
          {(['en', 'hi', 'sa'] as const).map((l) => (
            <button key={l} type="button" role="tab" className="tab" aria-selected={locale === l} onClick={() => (setLocale(l), setType(null))}>
              {LOCALE_NAMES[l]}
            </button>
          ))}
        </div>
      </div>
      <ErrorBox error={summary.error} />
      {type ? (
        <>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setType(null)} style={{ marginBottom: 10 }}>
            All content types
          </button>
          <Editor type={type} locale={locale} />
        </>
      ) : !summary.data ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Content type</th>
                <th>Fields</th>
                <th style={{ textAlign: 'right' }}>Missing {LOCALE_NAMES[locale]}</th>
                <th style={{ textAlign: 'right' }}>Items</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.entityType}>
                  <td>{typeTitle(s)}</td>
                  <td className="muted small">{s.fields.join(', ')}</td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {s.missing}
                  </td>
                  <td className="num" style={{ textAlign: 'right' }}>
                    {s.total}
                  </td>
                  <td>
                    {s.missing ? (
                      <button type="button" className="btn btn-sm" onClick={() => setType(s)}>
                        Translate
                      </button>
                    ) : (
                      <span className="badge badge-ok">Done</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Editor({ type, locale }: { type: Summary; locale: Locale }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const list = useInfiniteQuery({
    queryKey: ['tr-items', type.entityType, locale],
    queryFn: ({ pageParam }) => api<Items>('/admin/content/translations', { query: { entityType: type.entityType, locale, limit: 20, cursor: pageParam ?? undefined } }),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const fields = list.data?.pages[0]?.fields ?? type.fields;
  const save = async (id: string) => {
    const d = drafts[id] ?? {};
    const body = { fields: Object.fromEntries(Object.entries(d).filter(([, v]) => v.trim()).map(([f, v]) => [f, { [locale]: v }])) };
    if (!Object.keys(body.fields).length) return;
    try {
      await api(`/admin/content/translations/${type.entityType}/${id}`, { method: 'PATCH', body });
      toast('Translation saved');
      setDrafts((d) => {
        const next = { ...d };
        delete next[id];
        return next;
      });
      qc.invalidateQueries({ queryKey: ['tr-items', type.entityType, locale] });
      qc.invalidateQueries({ queryKey: ['tr-summary', locale] });
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };
  return (
    <section>
      <h2 style={{ marginBottom: 10 }}>
        {typeTitle(type)}: {type.missing} items need {LOCALE_NAMES[locale]}
      </h2>
      <ErrorBox error={list.error} />
      {list.isLoading ? <Loading /> : null}
      <div style={{ display: 'grid', gap: 12 }}>
        {items.map((it) => (
          <article key={it.id} className="panel panel-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
              <strong>{it.label}</strong>
              {type.path ? (
                <Link className="btn btn-sm btn-ghost" href={`/c/${type.path}/${it.id}`}>
                  Open item
                </Link>
              ) : null}
            </div>
            {fields.map((f) => {
              const v = it.fields[f];
              if (!v?.bn) return null;
              const existing = v[locale] ?? '';
              const long = (v.bn ?? '').length > 80;
              const value = drafts[it.id]?.[f] ?? existing;
              const onChange = (text: string) => setDrafts((d) => ({ ...d, [it.id]: { ...d[it.id], [f]: text } }));
              return (
                <div key={f} className="grid-form" style={{ marginBottom: 8 }}>
                  <div className="field">
                    <span className="label">{humanize(f)} · বাংলা</span>
                    <div className="loc" lang="bn" style={{ whiteSpace: 'pre-wrap' }}>
                      {v.bn}
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor={`tr-${it.id}-${f}`}>
                      {humanize(f)} · {LOCALE_NAMES[locale]}
                    </label>
                    {long ? (
                      <textarea id={`tr-${it.id}-${f}`} lang={locale} className="textarea" value={value} onChange={(e) => onChange(e.target.value)} disabled={!can('translations', 'write')} />
                    ) : (
                      <input id={`tr-${it.id}-${f}`} lang={locale} className="input" value={value} onChange={(e) => onChange(e.target.value)} disabled={!can('translations', 'write')} />
                    )}
                  </div>
                </div>
              );
            })}
            {can('translations', 'write') ? (
              <button type="button" className="btn btn-sm btn-primary" disabled={!drafts[it.id]} onClick={() => save(it.id)}>
                Save {LOCALE_NAMES[locale]}
              </button>
            ) : null}
          </article>
        ))}
      </div>
      {!list.isLoading && !items.length ? <div className="empty">Everything here is translated.</div> : null}
      {list.hasNextPage ? (
        <button type="button" className="btn btn-sm" style={{ marginTop: 12 }} onClick={() => list.fetchNextPage()}>
          Load more
        </button>
      ) : null}
    </section>
  );
}
