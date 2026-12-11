import { LOCALES, type Localized } from './format';

/** The JSON Schema subset the API's Zod schemas produce (OpenAPI 3.0 flavour). */
export type JsonSchema = {
  type?: 'object' | 'string' | 'number' | 'integer' | 'boolean' | 'array';
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: JsonSchema | boolean;
  items?: JsonSchema;
  enum?: (string | number)[];
  format?: string;
  pattern?: string;
  nullable?: boolean;
  default?: unknown;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  oneOf?: JsonSchema[];
  anyOf?: JsonSchema[];
  description?: string;
};

export type FormErrors = Record<string, string>;
export type Value = Record<string, unknown>;

export const isLocalizedSchema = (s?: JsonSchema) =>
  !!s?.properties && 'bn' in s.properties && Object.keys(s.properties).every((k) => (LOCALES as readonly string[]).includes(k));

/** Default value for a fresh form from the schema's defaults. */
export function initialValue(schema: JsonSchema | null | undefined): Value {
  const out: Value = {};
  for (const [k, s] of Object.entries(schema?.properties ?? {})) {
    if (s.default !== undefined) out[k] = structuredClone(s.default);
    else if (isLocalizedSchema(s) && schema?.required?.includes(k)) out[k] = { bn: '' };
  }
  return out;
}

/** Turn form state into a request body: empty optional strings and localized texts drop out. */
export function toBody(schema: JsonSchema | null | undefined, value: Value): Value {
  const out: Value = {};
  for (const [k, v] of Object.entries(value)) {
    const s = schema?.properties?.[k];
    if (!s) continue;
    out[k] = clean(s, v, schema?.required?.includes(k) ?? false);
    if (out[k] === undefined) delete out[k];
  }
  return out;
}

function clean(s: JsonSchema, v: unknown, required: boolean): unknown {
  if (isLocalizedSchema(s)) {
    const loc = Object.fromEntries(Object.entries((v ?? {}) as Localized).filter(([, t]) => typeof t === 'string' && t.trim() !== ''));
    if (!Object.keys(loc).length) return required ? { bn: '' } : s.nullable ? null : undefined;
    return loc;
  }
  if (v === '' || v === undefined) return required ? v : s.nullable ? null : undefined;
  if (s.type === 'object' && s.properties && v && typeof v === 'object' && !Array.isArray(v)) return toBody(s, v as Value);
  if (s.type === 'array' && Array.isArray(v) && s.items?.type === 'object' && s.items.properties) return v.map((x) => toBody(s.items, x as Value));
  return v;
}

export function errorsFrom(details: unknown): FormErrors {
  const out: FormErrors = {};
  if (!Array.isArray(details)) return out;
  for (const issue of details as { path?: (string | number)[]; message?: string }[]) {
    if (issue.path?.length) out[issue.path.join('.')] = issue.message ?? 'Invalid';
  }
  return out;
}
