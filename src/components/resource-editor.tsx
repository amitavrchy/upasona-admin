'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { dateTime, humanize } from '@/lib/format';
import { rowLabel } from '@/lib/labels';
import { SHARED_REFS, type Resource } from '@/lib/resources';
import { useOperation } from '@/lib/use-schema';
import { useT } from './locale';
import { ResourceExtras } from './resource-extras';
import { errorText, useSession, useToast } from './providers';
import { SchemaForm, errorsFrom, initialValue, toBody, type FormErrors } from './schema-form';
import { ConfirmButton, ErrorBox, Loading, PageHeader } from './ui';
import { VersionsPanel } from './versions';
import { WorkflowRail } from './workflow-rail';

type Row = Record<string, unknown> & { id: string; status?: 'draft' | 'review' | 'approved' | 'published' | 'archived' };

/** Create or edit one item; the form comes from the API's request schema for this type. */
export function ResourceEditor({ res, id }: { res: Resource; id: string | null }) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const t = useT();
  const { can, typeOf } = useSession();
  const type = typeOf(res.path);
  const refs = useMemo(() => ({ ...SHARED_REFS, ...res.refs }), [res.refs]);
  const createOp = useOperation(`/admin/${res.path}`, 'post');
  const row = useQuery({ queryKey: ['row', res.path, id], queryFn: () => api<Row>(`/admin/${res.path}/${id}`), enabled: !!id });
  const schema = createOp.data?.body ?? null;

  const params = useSearchParams();
  // Local edits are tied to the row version they started from; fresh data (save, restore) resets them.
  const [edit, setEdit] = useState<{ at: number; value: Record<string, unknown> } | null>(null);
  const base = useMemo(() => {
    if (!schema) return null;
    const keys = Object.keys(schema.properties ?? {});
    if (!id) return { ...initialValue(schema), ...Object.fromEntries(keys.filter((k) => params.has(k)).map((k) => [k, params.get(k)])) };
    if (!row.data) return null;
    return Object.fromEntries(keys.filter((k) => k in row.data!).map((k) => [k, row.data![k]]));
  }, [schema, id, row.data, params]);
  const value = edit && edit.at === row.dataUpdatedAt ? edit.value : base;
  const setValue = (v: Record<string, unknown>) => setEdit({ at: row.dataUpdatedAt, value: v });
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);


  const editable = id ? can(res.module, 'write') && (row.data?.status !== 'published' || can(res.module, 'publish')) : can(res.module, 'write');

  const save = async () => {
    if (!schema || !value) return;
    setSaving(true);
    setErrors({});
    try {
      const body = toBody(schema, value);
      const saved = id
        ? await api<Row>(`/admin/${res.path}/${id}`, { method: 'PATCH', body: changedOnly(body, row.data) })
        : await api<Row>(`/admin/${res.path}`, { body });
      toast(id ? t('Changes saved') : t('Created as a draft'));
      qc.invalidateQueries({ queryKey: ['list', res.path] });
      qc.setQueryData(['row', res.path, saved.id], saved);
      if (!id) router.replace(`/c/${res.path}/${saved.id}`);
      else qc.invalidateQueries({ queryKey: ['versions', res.path, id] });
    } catch (e) {
      if (e instanceof ApiError) setErrors(errorsFrom(e.details));
      toast(errorText(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  const reload = () => {
    qc.invalidateQueries({ queryKey: ['row', res.path, id] });
    qc.invalidateQueries({ queryKey: ['versions', res.path, id] });
    qc.invalidateQueries({ queryKey: ['list', res.path] });
  };

  if (createOp.isLoading || (id && row.isLoading)) return <Loading />;
  if (createOp.error || row.error) return <ErrorBox error={createOp.error ?? row.error} />;

  const title = id ? rowLabel(row.data, type?.labelField) || humanize(res.singular) : t('New {thing}', { thing: t(res.title) !== res.title ? t(res.title) : res.singular });
  const workflow = !!id && !!row.data?.status && (type?.workflow ?? true);

  return (
    <>
      <PageHeader
        crumbs={[{ label: t(res.title), href: `/c/${res.path}` }]}
        title={title}
        intro={id && row.data?.updatedAt ? t('Last changed {when}', { when: dateTime(row.data.updatedAt as string) }) : t('Saved as a draft. Send it for review when it is ready.')}
        actions={
          <>
            {id && can(res.module, 'delete') ? (
              <ConfirmButton
                danger
                label={t('Delete')}
                confirm={t('This removes the item for good. Items that refer to it may block the delete.')}
                onConfirm={async () => {
                  try {
                    await api(`/admin/${res.path}/${id}`, { method: 'DELETE' });
                    toast(t('Deleted'));
                    qc.invalidateQueries({ queryKey: ['list', res.path] });
                    router.push(`/c/${res.path}`);
                  } catch (e) {
                    toast(errorText(e), 'error');
                  }
                }}
              />
            ) : null}
            {editable ? (
              <button type="button" className="btn btn-primary" disabled={saving || !value} onClick={save}>
                {saving ? t('Saving…') : id ? t('Save changes') : t('Create')}
              </button>
            ) : null}
          </>
        }
      />

      {workflow && row.data ? (
        <div style={{ marginBottom: 20 }}>
          <WorkflowRail path={res.path} module={res.module} row={row.data as never} onChanged={reload} />
        </div>
      ) : null}

      <div className={id ? 'split' : undefined}>
        <form
          className="panel panel-pad"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {!editable ? <p className="note-box" style={{ marginBottom: 14 }}>{row.data?.status === 'published' ? t('Published items can only be edited by roles with publish permission.') : t('Your role can view this but not change it.')}</p> : null}
          <fieldset disabled={!editable} style={{ border: 0, padding: 0, margin: 0 }}>
            {schema && value ? <SchemaForm schema={schema} value={value} onChange={setValue} refs={refs} errors={errors} /> : null}
          </fieldset>
          {Object.keys(errors).length ? <p className="err" style={{ marginTop: 12 }}>{t('Some fields need attention. They are marked above.')}</p> : null}
        </form>
        {id && row.data ? (
          <aside style={{ display: 'grid', gap: 16, minWidth: 0 }}>
            <ResourceExtras res={res} row={row.data} onChanged={reload} />
            {'version' in row.data ? <VersionsPanel path={res.path} id={id} canRestore={editable} onRestored={reload} /> : null}
          </aside>
        ) : null}
      </div>
    </>
  );
}

/** PATCH only the fields that changed, so concurrent edits to other fields survive. */
function changedOnly(body: Record<string, unknown>, before: Row | undefined) {
  if (!before) return body;
  return Object.fromEntries(Object.entries(body).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k] ?? undefined)));
}

