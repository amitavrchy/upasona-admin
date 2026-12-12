'use client';

import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import { api, saveBlob, type Page } from '@/lib/api';
import { humanize, show } from '@/lib/format';
import { rowLabel } from '@/lib/labels';
import { SHARED_REFS, type Resource } from '@/lib/resources';
import { useOperation, type ApiParam } from '@/lib/use-schema';
import { ImportDialog } from './import-dialog';
import { errorText, useSession, useToast } from './providers';
import { useT, type T } from './locale';
import { RefSelect } from './ref-select';
import { Badge, ErrorBox, Loading, PageHeader } from './ui';

type Row = Record<string, unknown> & { id: string; status?: string };
const STATUSES = ['draft', 'review', 'approved', 'published', 'archived'];
const RESERVED = new Set(['limit', 'cursor', 'q', 'status']);

export function ResourceList({ res }: { res: Resource }) {
  const { can, typeOf } = useSession();
  const toast = useToast();
  const t = useT();
  const qc = useQueryClient();
  const type = typeOf(res.path);
  const title = t(res.title);
  // Translated titles double as the singular noun in Bangla and Hindi.
  const thing = title !== res.title ? title : res.singular;
  const refs = { ...SHARED_REFS, ...res.refs };
  const [q, setQ] = useState('');
  const query = useDeferredValue(q);
  const [status, setStatus] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const op = useOperation(`/admin/${res.path}`, 'get');
  const extraParams = (op.data?.parameters ?? []).filter((p) => p.in === 'query' && !RESERVED.has(p.name));

  const list = useInfiniteQuery({
    queryKey: ['list', res.path, query, status, filters],
    queryFn: ({ pageParam }) => api<Page<Row>>(`/admin/${res.path}`, { query: { limit: 50, cursor: pageParam, q: query || undefined, status: status || undefined, ...filters } }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  const workflow = type?.workflow ?? rows.some((r) => 'status' in r);
  const columns = res.columns.filter((c) => c !== 'status' || workflow);
  const refresh = () => qc.invalidateQueries({ queryKey: ['list', res.path] });

  const bulk = async (to: string) => {
    try {
      const out = await api<{ moved: number; failed: number; results: { error?: string }[] }>(`/admin/${res.path}/transition`, { body: { ids: [...selected], to } });
      toast(
        out.failed
          ? t('{done} moved, {failed} could not move: {error}', { done: out.moved, failed: out.failed, error: out.results.find((r) => r.error)?.error ?? '' })
          : t('{done} moved to {to}', { done: out.moved, to: t(humanize(to)) }),
        out.failed ? 'error' : 'ok',
      );
      setSelected(new Set());
      refresh();
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  const exportAs = async (format: 'csv' | 'json') => {
    try {
      const out = await api<{ format: string; data: unknown }>(`/admin/${res.path}/export`, { query: { format, ...filters } });
      const blob = new Blob([format === 'csv' ? String(out.data) : JSON.stringify(out.data, null, 2)], { type: format === 'csv' ? 'text/csv' : 'application/json' });
      saveBlob(blob, `${res.path.replace(/\//g, '-')}.${format}`);
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));

  return (
    <>
      <PageHeader
        title={title}
        intro={res.hint}
        actions={
          <>
            <button type="button" className="btn" onClick={() => exportAs('csv')}>
              {t('Export CSV')}
            </button>
            <button type="button" className="btn" onClick={() => exportAs('json')}>
              {t('Export JSON')}
            </button>
            {can(res.module, 'write') ? <ImportDialog path={res.path} title={res.title} onDone={refresh} /> : null}
            {can(res.module, 'write') ? (
              <Link className="btn btn-primary" href={`/c/${res.path}/new`}>
                {t('New {thing}', { thing })}
              </Link>
            ) : null}
          </>
        }
      />

      <div className="filters">
        <input className="input" type="search" placeholder={t('Search {things}', { things: title.toLowerCase() })} aria-label={t('Search')} value={q} onChange={(e) => setQ(e.target.value)} />
        {workflow ? (
          <select className="select" aria-label={t('Status')} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('Any status')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(humanize(s))}
              </option>
            ))}
          </select>
        ) : null}
        {extraParams.map((p) => (
          <FilterControl key={p.name} t={t} param={p} refs={refs} value={filters[p.name] ?? ''} onChange={(v) => setFilters((f) => ({ ...f, [p.name]: v }))} />
        ))}
      </div>

      {selected.size ? (
        <div className="note-box actions" style={{ marginBottom: 12 }}>
          <strong>{t('{count} selected', { count: selected.size })}</strong>
          <button type="button" className="btn btn-sm" onClick={() => bulk('review')}>
            {t('Send for review')}
          </button>
          {can(res.module, 'review') ? (
            <button type="button" className="btn btn-sm" onClick={() => bulk('approved')}>
              {t('Approve')}
            </button>
          ) : null}
          {can(res.module, 'publish') ? (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => bulk('published')}>
              {t('Publish')}
            </button>
          ) : null}
          {can(res.module, 'publish') ? (
            <button type="button" className="btn btn-sm" onClick={() => bulk('archived')}>
              {t('Archive')}
            </button>
          ) : null}
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSelected(new Set())}>
            {t('Clear')}
          </button>
        </div>
      ) : null}

      <ErrorBox error={list.error} />
      {list.isLoading ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                {workflow ? (
                  <th style={{ width: 36 }}>
                    <input type="checkbox" aria-label={t('Select all')} checked={allChecked} onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())} />
                  </th>
                ) : null}
                {columns.map((c) => (
                  <th key={c}>{t(humanize(c))}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {workflow ? (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={t('Select {item}', { item: rowLabel(row, type?.labelField) })}
                        checked={selected.has(row.id)}
                        onChange={(e) =>
                          setSelected((s) => {
                            const n = new Set(s);
                            if (e.target.checked) n.add(row.id);
                            else n.delete(row.id);
                            return n;
                          })
                        }
                      />
                    </td>
                  ) : null}
                  {columns.map((c, i) => (
                    <td key={c} className={i === 0 ? undefined : 'clip'}>
                      {i === 0 ? (
                        <Link className="row-link" href={`/c/${res.path}/${row.id}`}>
                          {show(row[c]) === '—' ? rowLabel(row, type?.labelField) || t('Untitled') : show(row[c])}
                        </Link>
                      ) : (
                        <Cell column={c} value={row[c]} refs={refs} />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length ? (
            <div className="empty">
              {query || status || Object.values(filters).some(Boolean) ? t('Nothing matches these filters.') : t('Nothing here yet.')}
              {can(res.module, 'write') && !query ? (
                <>
                  {' '}
                  <Link href={`/c/${res.path}/new`} className="row-link">
                    {t('Add the first one')}
                  </Link>{' '}
                  {t('or import a file.')}
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
      <div className="table-foot">
        <span>
          {t('{count} shown', { count: rows.length })}
          {list.hasNextPage ? t(', more available') : ''}
        </span>
        {list.hasNextPage ? (
          <button type="button" className="btn btn-sm" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
            {list.isFetchingNextPage ? t('Loading…') : t('Load more')}
          </button>
        ) : null}
      </div>
    </>
  );
}

function Cell({ column, value, refs }: { column: string; value: unknown; refs: Record<string, string> }) {
  if (column === 'status' && typeof value === 'string') return <Badge value={value} />;
  if (refs[column] && typeof value === 'string') return <RefLabel resource={refs[column]} id={value} />;
  return <>{show(value)}</>;
}

/** Shows the label of a referenced row (cached per id). */
export function RefLabel({ resource, id }: { resource: string; id: string }) {
  const { typeOf } = useSession();
  const t = useT();
  const row = useQuery({ queryKey: ['row', resource, id], queryFn: () => api<Row>(`/admin/${resource}/${id}`), staleTime: 60_000 });
  return (
    <Link href={`/c/${resource}/${id}`} className="muted">
      {row.data ? rowLabel(row.data, typeOf(resource)?.labelField) : row.isError ? t('Missing') : '…'}
    </Link>
  );
}

function FilterControl({ t, param, refs, value, onChange }: { t: T; param: ApiParam; refs: Record<string, string>; value: string; onChange: (v: string) => void }) {
  const s = param.schema ?? {};
  if (s.enum) {
    return (
      <select className="select" aria-label={humanize(param.name)} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t('Any {field}', { field: humanize(param.name).toLowerCase() })}</option>
        {s.enum.map((o) => (
          <option key={String(o)} value={String(o)}>
            {humanize(String(o))}
          </option>
        ))}
      </select>
    );
  }
  if (refs[param.name]) {
    return (
      <div style={{ minWidth: 260 }}>
        <RefSelect id={`flt-${param.name}`} resource={refs[param.name]!} value={value || null} onChange={(v) => onChange(v ?? '')} nullable />
      </div>
    );
  }
  return <input className="input" aria-label={humanize(param.name)} placeholder={humanize(param.name)} value={value} onChange={(e) => onChange(e.target.value)} type={s.format === 'date' ? 'date' : 'text'} />;
}
