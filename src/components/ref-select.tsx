'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { api, type Page } from '@/lib/api';
import { rowLabel } from '@/lib/labels';
import { useSession } from './providers';

type Row = Record<string, unknown> & { id: string };

function useOptions(resource: string, q: string) {
  return useQuery({
    queryKey: ['ref', resource, q],
    queryFn: () => api<Page<Row>>(`/admin/${resource}`, { query: { limit: 50, q: q || undefined } }),
    staleTime: 30_000,
  });
}

function useOne(resource: string, id: string | null) {
  return useQuery({ queryKey: ['row', resource, id], queryFn: () => api<Row>(`/admin/${resource}/${id}`), enabled: !!id, staleTime: 60_000 });
}

/** Pick one row of another content type, searching by its label. */
export function RefSelect({ id, resource, value, onChange, nullable }: { id: string; resource: string; value: string | null; onChange: (v: string | null) => void; nullable?: boolean }) {
  const [q, setQ] = useState('');
  const { typeOf } = useSession();
  const labelField = typeOf(resource)?.labelField;
  const options = useOptions(resource, q);
  const current = useOne(resource, value);
  const items = options.data?.items ?? [];
  const inList = items.some((r) => r.id === value);
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <select id={id} className="select" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">{nullable ? 'None' : 'Choose…'}</option>
          {value && !inList && current.data ? <option value={value}>{rowLabel(current.data, labelField)}</option> : null}
          {items.map((r) => (
            <option key={r.id} value={r.id}>
              {rowLabel(r, labelField)}
            </option>
          ))}
        </select>
        <input className="input" style={{ maxWidth: 130 }} placeholder="Search" aria-label="Search options" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {value ? (
        <Link className="help" href={`/c/${resource}/${value}`}>
          Open {rowLabel(current.data, labelField) || 'record'}
        </Link>
      ) : null}
    </div>
  );
}

/** Pick several rows (e.g. a quiz's questions); order is kept. */
export function RefMulti({ id, resource, value, onChange }: { id: string; resource: string; value: string[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState('');
  const { typeOf } = useSession();
  const labelField = typeOf(resource)?.labelField;
  const options = useOptions(resource, q);
  const known = new Map((options.data?.items ?? []).map((r) => [r.id, r]));
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {value.length ? (
        <ol className="small" style={{ paddingLeft: 20, listStyle: 'decimal' }}>
          {value.map((v) => (
            <li key={v}>
              {known.has(v) ? rowLabel(known.get(v), labelField) : v}{' '}
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange(value.filter((x) => x !== v))}>
                Remove
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <span className="help">None chosen. Leave empty to pick at random from the category.</span>
      )}
      <div style={{ display: 'flex', gap: 6 }}>
        <select
          id={id}
          className="select"
          value=""
          onChange={(e) => {
            if (e.target.value && !value.includes(e.target.value)) onChange([...value, e.target.value]);
          }}
        >
          <option value="">Add…</option>
          {(options.data?.items ?? [])
            .filter((r) => !value.includes(r.id))
            .map((r) => (
              <option key={r.id} value={r.id}>
                {rowLabel(r, labelField)}
              </option>
            ))}
        </select>
        <input className="input" style={{ maxWidth: 130 }} placeholder="Search" aria-label="Search options" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
    </div>
  );
}
