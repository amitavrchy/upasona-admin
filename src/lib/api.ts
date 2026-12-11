'use client';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errorCode?: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export type Query = Record<string, string | number | boolean | null | undefined>;

const qs = (query?: Query) => {
  if (!query) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

function messageOf(body: unknown, status: number): string {
  const m = (body as { message?: unknown } | null)?.message;
  if (Array.isArray(m)) return m.join('; ');
  if (typeof m === 'string') return m;
  return status === 403 ? 'Your role does not allow this.' : `Request failed (${status}).`;
}

/** Calls the API through the console's same-origin proxy (tokens live in httpOnly cookies). */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; query?: Query; headers?: Record<string, string> } = {}): Promise<T> {
  const res = await fetch(`/api/proxy${path}${qs(opts.query)}`, {
    method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
    headers: { ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...opts.headers },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  if (res.status === 401 && typeof window !== 'undefined') {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload drops all cached data after the session ends
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
  }
  if (res.status === 204) return undefined as T;
  const type = res.headers.get('content-type') ?? '';
  const body = type.includes('json') ? await res.json() : await res.text();
  if (!res.ok) {
    const b = body as { errorCode?: string; details?: unknown };
    throw new ApiError(res.status, messageOf(body, res.status), b?.errorCode, b?.details);
  }
  return body as T;
}

/** Fetches a file through the proxy and saves it in the browser. */
export async function download(path: string, filename: string, query?: Query) {
  const res = await fetch(`/api/proxy${path}${qs(query)}`);
  if (!res.ok) throw new ApiError(res.status, `Download failed (${res.status}).`);
  const blob = await res.blob();
  saveBlob(blob, filename);
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type Page<T> = { items: T[]; nextCursor: string | null };

/** Saves a content export (`{ format, data }` from `/export`) as a file. */
export async function exportFile(path: string, filename: string, format: 'csv' | 'json', query?: Query) {
  const out = await api<{ format: string; data: unknown }>(path, { query: { ...query, format } });
  saveBlob(new Blob([format === 'csv' ? String(out.data) : JSON.stringify(out.data, null, 2)], { type: format === 'csv' ? 'text/csv' : 'application/json' }), filename);
}
