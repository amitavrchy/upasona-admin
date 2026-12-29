'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { TAG_COLORS, nameOf, type MemberRow, type Tag, type TagColor } from '@/lib/membership';
import type { Division } from '@/lib/songothon';
import { useT } from './locale';
import { useSession } from './providers';

/** The divisions this staff member may choose from (one, for a division's own staff). */
export function useDivisions() {
  return useQuery({ queryKey: ['divisions'], queryFn: () => api<Division[]>('/admin/songothon/divisions'), staleTime: 300_000 });
}

/**
 * Narrow a page to one division. Staff of a single division always see only their own, so for
 * them there is nothing to choose and nothing is shown. `extra` adds choices such as "central".
 */
export function DivisionSelect({ id, value, onChange, empty, extra = [] }: { id?: string; value: string; onChange: (v: string) => void; empty?: string; extra?: { value: string; label: string }[] }) {
  const t = useT();
  const { division } = useSession();
  const divisions = useDivisions();
  if (division) return null;
  return (
    <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label={id ? undefined : t('Division')}>
      <option value="">{empty ?? t('All divisions')}</option>
      {extra.map((x) => (
        <option key={x.value} value={x.value}>
          {x.label}
        </option>
      ))}
      {(divisions.data ?? []).map((d) => (
        <option key={d.id} value={d.id}>
          {nameOf(d.name)}
        </option>
      ))}
    </select>
  );
}

export function useTags() {
  return useQuery({ queryKey: ['member-tags'], queryFn: () => api<(Tag & { members: number })[]>('/admin/membership/tags'), staleTime: 60_000 });
}

export const TagChip = ({ tag }: { tag: Pick<Tag, 'name' | 'color'> }) => <span className={`tag tag-${tag.color}`}>{tag.name}</span>;

export function TagList({ tags }: { tags: Tag[] }) {
  if (!tags.length) return null;
  return (
    <span className="tag-list">
      {tags.map((x) => (
        <TagChip key={x.id} tag={x} />
      ))}
    </span>
  );
}

/** Every tag as a toggle. */
export function TagPicker({ value, onChange, label }: { value: string[]; onChange: (v: string[]) => void; label: string }) {
  const t = useT();
  const tags = useTags();
  if (tags.data && !tags.data.length) return <p className="small muted">{t('No tags yet. Create them under Member tags.')}</p>;
  return (
    <div className="tag-list" role="group" aria-label={label}>
      {(tags.data ?? []).map((x) => {
        const on = value.includes(x.id);
        return (
          <button key={x.id} type="button" className={`tag tag-${x.color}`} aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== x.id) : [...value, x.id])}>
            {x.name}
          </button>
        );
      })}
    </div>
  );
}

const COLOR_LABEL: Record<TagColor, string> = { slate: 'Grey', red: 'Red', orange: 'Orange', amber: 'Amber', green: 'Green', teal: 'Teal', blue: 'Blue', violet: 'Violet', pink: 'Pink' };

export function ColorPicker({ value, onChange }: { value: TagColor; onChange: (v: TagColor) => void }) {
  const t = useT();
  return (
    <div className="tag-list" role="group" aria-label={t('Colour')}>
      {TAG_COLORS.map((c) => (
        <button key={c} type="button" className={`tag tag-${c}`} aria-pressed={value === c} onClick={() => onChange(c)}>
          {t(COLOR_LABEL[c])}
        </button>
      ))}
    </div>
  );
}

/** Find a member by name, number, phone or email and pick them. */
export function MemberPicker({ id, onPick, exclude = [], regionId, activeOnly = true }: { id: string; onPick: (m: MemberRow) => void; exclude?: string[]; regionId?: string | null; activeOnly?: boolean }) {
  const t = useT();
  const [q, setQ] = useState('');
  const term = q.trim();
  const found = useQuery({
    queryKey: ['member-search', term, regionId, activeOnly],
    queryFn: () => api<MemberRow[]>('/admin/membership/members', { query: { q: term, status: activeOnly ? 'active' : undefined, regionId: regionId ?? undefined, limit: 10 } }),
    enabled: term.length >= 2,
  });
  const rows = (found.data ?? []).filter((m) => !exclude.includes(m.id));
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <input id={id} className="input" type="search" autoComplete="off" placeholder={t('Name, member no., phone or email')} value={q} onChange={(e) => setQ(e.target.value)} />
      {term.length >= 2 && found.data ? (
        rows.length ? (
          <ul style={{ display: 'grid', gap: 2 }}>
            {rows.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    onPick(m);
                    setQ('');
                  }}
                >
                  {m.fullName} <span className="muted small">{[m.memberNo, nameOf(m.regionName), m.phone ?? m.userPhone].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">{t('No members match.')}</p>
        )
      ) : null}
    </div>
  );
}
