'use client';

import { useState } from 'react';
import { LOCALES, LOCALE_NAMES, humanize, type Localized } from '@/lib/format';
import { initialValue, isLocalizedSchema, type FormErrors, type JsonSchema, type Value } from '@/lib/form-values';

export { errorsFrom, initialValue, isLocalizedSchema, toBody, type FormErrors, type JsonSchema } from '@/lib/form-values';
import { MediaKeyInput } from './media-picker';
import { RefMulti, RefSelect } from './ref-select';

const LONG_TEXT = /^(body|lyrics|description|instructions|meaning|notes|bio|summary|quote|translation|devanagari|sanskrit|text|benefits|safetyNotes|contraindications|moral|registrationInfo|transliteration|explanation|prompt|answer|reason|note|message|openingHours|address)$/;
const DEVANAGARI = /^(devanagari|sanskrit)$/;

export function SchemaForm({
  schema,
  value,
  onChange,
  refs,
  errors,
  omit = [],
}: {
  schema: JsonSchema;
  value: Value;
  onChange: (v: Value) => void;
  refs: Record<string, string>;
  errors?: FormErrors;
  omit?: string[];
}) {
  return <ObjectFields schema={schema} value={value} onChange={onChange} refs={refs} errors={errors ?? {}} path="" omit={omit} />;
}

function ObjectFields({ schema, value, onChange, refs, errors, path, omit = [] }: { schema: JsonSchema; value: Value; onChange: (v: Value) => void; refs: Record<string, string>; errors: FormErrors; path: string; omit?: string[] }) {
  const entries = Object.entries(schema.properties ?? {}).filter(([k]) => !omit.includes(k));
  // Wide controls (localized texts, lists, JSON) take a full row; small ones share rows.
  return (
    <div className="grid-form">
      {entries.map(([name, s]) => (
        <Field
          key={name}
          name={name}
          schema={s}
          required={schema.required?.includes(name) ?? false}
          value={value[name]}
          onChange={(v) => onChange({ ...value, [name]: v })}
          refs={refs}
          errors={errors}
          path={path ? `${path}.${name}` : name}
        />
      ))}
    </div>
  );
}

function isWide(name: string, s: JsonSchema) {
  if (isLocalizedSchema(s)) return true;
  if (s.type === 'array' && s.items?.type === 'object') return true;
  if (s.type === 'object') return true;
  if (s.oneOf || s.anyOf) return true;
  if (s.type === 'string' && (LONG_TEXT.test(name) || (s.maxLength ?? 0) > 400)) return true;
  return false;
}

function Field({ name, schema: s, required, value, onChange, refs, errors, path }: { name: string; schema: JsonSchema; required: boolean; value: unknown; onChange: (v: unknown) => void; refs: Record<string, string>; errors: FormErrors; path: string }) {
  const id = `f-${path.replace(/\./g, '-')}`;
  const error = errors[path] ?? Object.entries(errors).find(([k]) => k.startsWith(`${path}.`))?.[1];
  const label = (
    <label htmlFor={id} className={required ? 'req' : undefined}>
      {humanize(name)}
    </label>
  );
  const wrap = (control: React.ReactNode, help?: string) => (
    <div className={`field${isWide(name, s) ? ' span-all' : ''}`}>
      {label}
      {control}
      {help ? <span className="help">{help}</span> : null}
      {error ? <span className="err">{error}</span> : null}
    </div>
  );

  if (isLocalizedSchema(s)) return wrap(<LocalizedInput id={id} name={name} value={(value ?? {}) as Localized} onChange={onChange} long={LONG_TEXT.test(name)} />);

  if (s.oneOf || s.anyOf || (s.type === 'object' && !s.properties)) {
    return wrap(<JsonInput id={id} value={value} onChange={onChange} />, 'JSON. The shape depends on the type chosen above.');
  }

  if (s.type === 'object' && s.properties) {
    return (
      <div className="field span-all">
        <span className={`label${required ? ' req' : ''}`}>{humanize(name)}</span>
        <div className="fieldset">
          <ObjectFields schema={s} value={(value ?? {}) as Value} onChange={onChange} refs={refs} errors={errors} path={path} />
        </div>
        {error ? <span className="err">{error}</span> : null}
      </div>
    );
  }

  if (s.type === 'array') {
    const items = s.items ?? {};
    if (items.type === 'object' && items.properties) {
      return <ObjectList name={name} schema={s} required={required} value={(value ?? []) as Value[]} onChange={onChange} refs={refs} errors={errors} path={path} />;
    }
    if (items.format === 'uuid' && refs[name])
      return wrap(
        <RefMulti
          id={id}
          resource={refs[name]}
          value={(value ?? []) as string[]}
          onChange={onChange}
          emptyHint={name === 'questionIds' ? 'None chosen. Leave empty to pick at random from the category.' : name === 'regionIds' ? 'None chosen: applies to every region.' : 'None chosen.'}
        />,
      );
    if (/Keys$/.test(name)) return wrap(<TagInput id={id} value={(value ?? []) as string[]} onChange={onChange} />, 'Media keys, separated by commas. Upload files in the media library.');
    if (items.enum) {
      return wrap(
        <div className="actions">
          {items.enum.map((opt) => {
            const list = (value ?? []) as (string | number)[];
            return (
              <label key={String(opt)} className="check">
                <input type="checkbox" checked={list.includes(opt)} onChange={(e) => onChange(e.target.checked ? [...list, opt] : list.filter((x) => x !== opt))} />
                {humanize(String(opt))}
              </label>
            );
          })}
        </div>,
      );
    }
    const numeric = items.type === 'number' || items.type === 'integer';
    return wrap(<TagInput id={id} numeric={numeric} value={(value ?? []) as (string | number)[]} onChange={onChange} />, numeric ? 'Numbers, separated by commas.' : 'Separate entries with commas.');
  }

  if (s.type === 'boolean') {
    return (
      <div className="field" style={{ alignSelf: 'end' }}>
        <label className="check" htmlFor={id}>
          <input id={id} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          {humanize(name)}
        </label>
        {error ? <span className="err">{error}</span> : null}
      </div>
    );
  }

  if (s.enum) {
    return wrap(
      <select id={id} className="select" value={value === undefined || value === null ? '' : String(value)} onChange={(e) => onChange(e.target.value === '' ? (s.nullable ? null : undefined) : e.target.value)}>
        {!required || value === undefined ? <option value="">{required ? 'Choose…' : 'None'}</option> : null}
        {s.enum.map((opt) => (
          <option key={String(opt)} value={String(opt)}>
            {humanize(String(opt))}
          </option>
        ))}
      </select>,
    );
  }

  if (s.type === 'number' || s.type === 'integer') {
    return wrap(
      <input
        id={id}
        className="input num"
        type="number"
        step={s.type === 'integer' ? 1 : 'any'}
        min={s.minimum}
        max={s.maximum}
        value={value === undefined || value === null ? '' : String(value)}
        onChange={(e) => onChange(e.target.value === '' ? (s.nullable ? null : undefined) : Number(e.target.value))}
      />,
      /amount|fee/i.test(name) ? 'In minor units (paisa, cents).' : undefined,
    );
  }

  // Strings
  if (s.format === 'uuid' && refs[name]) return wrap(<RefSelect id={id} resource={refs[name]} value={(value as string | null) ?? null} onChange={onChange} nullable={!required} />);
  if (/Key$/.test(name)) return wrap(<MediaKeyInput id={id} name={name} value={(value as string | null) ?? ''} onChange={(v) => onChange(v || (s.nullable ? null : undefined))} />);
  if (s.format === 'date') return wrap(<input id={id} className="input num" type="date" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || (s.nullable ? null : undefined))} />);
  if (s.format === 'date-time') {
    const local = value ? toLocalInput(String(value)) : '';
    return wrap(<input id={id} className="input num" type="datetime-local" value={local} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : s.nullable ? null : undefined)} />);
  }
  if (s.pattern?.includes('[0-5]\\d') && /time|start|end/i.test(name)) {
    return wrap(<input id={id} className="input num" type="time" value={((value as string) ?? '').slice(0, 5)} onChange={(e) => onChange(e.target.value || (s.nullable ? null : undefined))} />);
  }
  if (LONG_TEXT.test(name) || (s.maxLength ?? 0) > 400) {
    return wrap(<textarea id={id} className={`textarea${DEVANAGARI.test(name) ? ' deva' : ''}`} lang={DEVANAGARI.test(name) ? 'sa' : undefined} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />);
  }
  return wrap(
    <input
      id={id}
      className="input"
      type={s.format === 'email' ? 'email' : s.format === 'uri' ? 'url' : 'text'}
      value={(value as string) ?? ''}
      maxLength={s.maxLength}
      onChange={(e) => onChange(e.target.value)}
    />,
    name === 'slug' ? 'Lowercase letters, numbers and hyphens. Used in links.' : name === 'license' ? 'Required on every content item, for example CC-BY-SA-4.0 or Public domain.' : undefined,
  );
}

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};

export function LocalizedInput({ id, name, value, onChange, long }: { id: string; name: string; value: Localized; onChange: (v: Localized) => void; long?: boolean }) {
  return (
    <div className="loc">
      {LOCALES.map((l) => {
        const v = value?.[l] ?? '';
        const props = {
          id: l === 'bn' ? id : `${id}-${l}`,
          lang: l,
          value: v,
          'aria-label': `${humanize(name)} (${LOCALE_NAMES[l]})`,
          className: `${long ? 'textarea' : 'input'}${!v && value?.bn ? ' missing' : ''}`,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...value, [l]: e.target.value }),
        };
        return (
          <div key={l}>
            <div className="loc-lang">
              <span>{LOCALE_NAMES[l]}</span>
              {l === 'bn' ? <span>required</span> : !v && value?.bn ? <span>missing</span> : null}
            </div>
            {long ? <textarea {...props} /> : <input {...props} />}
          </div>
        );
      })}
    </div>
  );
}

function TagInput({ id, value, onChange, numeric }: { id: string; value: (string | number)[]; onChange: (v: (string | number)[]) => void; numeric?: boolean }) {
  const joined = value.join(', ');
  const [text, setText] = useState(joined);
  const [prev, setPrev] = useState(joined);
  if (prev !== joined) {
    // The value changed from outside (e.g. a restore): show it.
    setPrev(joined);
    setText(joined);
  }
  return (
    <input
      id={id}
      className="input"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() =>
        onChange(
          text
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t) => (numeric ? Number(t) : t)),
        )
      }
    />
  );
}

function JsonInput({ id, value, onChange }: { id: string; value: unknown; onChange: (v: unknown) => void }) {
  const [text, setText] = useState(() => (value === undefined ? '' : JSON.stringify(value, null, 2)));
  const [bad, setBad] = useState(false);
  return (
    <>
      <textarea
        id={id}
        className="textarea code"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (!e.target.value.trim()) {
            setBad(false);
            onChange(undefined);
            return;
          }
          try {
            onChange(JSON.parse(e.target.value));
            setBad(false);
          } catch {
            setBad(true);
          }
        }}
      />
      {bad ? <span className="err">Not valid JSON yet.</span> : null}
    </>
  );
}

function ObjectList({ name, schema, required, value, onChange, refs, errors, path }: { name: string; schema: JsonSchema; required: boolean; value: Value[]; onChange: (v: Value[]) => void; refs: Record<string, string>; errors: FormErrors; path: string }) {
  const items = schema.items!;
  const move = (i: number, d: number) => {
    const next = [...value];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x!);
    onChange(next);
  };
  return (
    <div className="field span-all">
      <span className={`label${required ? ' req' : ''}`}>{humanize(name)}</span>
      {value.map((row, i) => (
        <div key={i} className="fieldset">
          <div className="fieldset-head">
            <strong className="small">
              {humanize(name).replace(/s$/, '')} {i + 1}
            </strong>
            <div className="actions">
              <button type="button" className="btn btn-sm btn-ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                Up
              </button>
              <button type="button" className="btn btn-sm btn-ghost" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                Down
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => onChange(value.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          </div>
          <ObjectFields schema={items} value={row} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} refs={refs} errors={errors} path={`${path}.${i}`} />
        </div>
      ))}
      <div>
        <button type="button" className="btn btn-sm" disabled={!!schema.maxItems && value.length >= schema.maxItems} onClick={() => onChange([...value, initialValue(items)])}>
          Add {humanize(name).replace(/s$/, '').toLowerCase()}
        </button>
      </div>
      {errors[path] ? <span className="err">{errors[path]}</span> : null}
    </div>
  );
}

/** Map an API validation error (Zod issues in `details`) onto form paths. */
