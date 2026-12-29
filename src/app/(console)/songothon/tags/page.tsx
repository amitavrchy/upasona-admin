'use client';

import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { useT } from '@/components/locale';
import { errorText, useSession, useToast } from '@/components/providers';
import { ColorPicker, TagChip, useTags } from '@/components/songothon';
import { ConfirmButton, Dialog, ErrorBox, Gate, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { number } from '@/lib/format';
import type { Tag } from '@/lib/membership';

export default function TagsPage() {
  return (
    <Gate module="membership">
      <Tags />
    </Gate>
  );
}

function Tags() {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const { can, division } = useSession();
  const tags = useTags();
  const [editing, setEditing] = useState<Partial<Tag> | null>(null);
  const write = can('membership', 'write');
  return (
    <>
      <PageHeader
        title={t('Member tags')}
        intro={t('Labels for grouping members, such as “New 2027”, “Volunteer” or “Youth wing”. Put them on members from the member list, then filter by them.')}
        actions={
          write ? (
            <button type="button" className="btn btn-primary" onClick={() => setEditing({ name: '', color: 'slate' })}>
              {t('New tag')}
            </button>
          ) : null
        }
      />
      <ErrorBox error={tags.error} />
      {!tags.data ? (
        tags.error ? null : <Loading />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('Tag')}</th>
                <th className="right">{t('Members')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {tags.data.map((x) => (
                <tr key={x.id}>
                  <td>
                    <TagChip tag={x} />
                  </td>
                  <td className="num right">
                    <Link href={`/membership?tagId=${x.id}`}>{number(x.members)}</Link>
                  </td>
                  <td>
                    {/* Tags are shared by every division, so only central staff rename or remove them. */}
                    {write && !division ? (
                      <div className="actions">
                        <button type="button" className="btn btn-sm" onClick={() => setEditing(x)}>
                          {t('Edit')}
                        </button>
                        <ConfirmButton
                          small
                          danger
                          label={t('Delete')}
                          confirm={t('“{name}” is taken off {n} members. The members themselves stay.', { name: x.name, n: x.members })}
                          onConfirm={async () => {
                            try {
                              await api(`/admin/membership/tags/${x.id}`, { method: 'DELETE' });
                              toast(t('Tag deleted'));
                              void qc.invalidateQueries({ queryKey: ['member-tags'] });
                              void qc.invalidateQueries({ queryKey: ['members'] });
                            } catch (e) {
                              toast(errorText(e), 'error');
                            }
                          }}
                        />
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!tags.data.length ? <div className="empty">{t('No tags yet.')}</div> : null}
        </div>
      )}
      {editing ? <TagDialog tag={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

function TagDialog({ tag, onClose }: { tag: Partial<Tag>; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState(tag.name ?? '');
  const [color, setColor] = useState(tag.color ?? 'slate');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={tag.id ? t('Edit tag') : t('New tag')}>
      <form
        style={{ display: 'grid', gap: 14 }}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api(`/admin/membership/tags${tag.id ? `/${tag.id}` : ''}`, { method: tag.id ? 'PATCH' : 'POST', body: { name: name.trim(), color } });
            toast(t('Saved'));
            void qc.invalidateQueries({ queryKey: ['member-tags'] });
            void qc.invalidateQueries({ queryKey: ['members'] });
            onClose();
          } catch (err) {
            toast(errorText(err), 'error');
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="field">
          <label htmlFor="tag-name">{t('Name')}</label>
          <input id="tag-name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <span className="label">{t('Colour')}</span>
          <ColorPicker value={color} onChange={setColor} />
        </div>
        <div className="actions">
          <button type="submit" className="btn btn-primary" disabled={busy || name.trim().length < 2}>
            {t('Save')}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            {t('Cancel')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
