'use client';

import Papa from 'papaparse';
import { useState } from 'react';
import { api, download } from '@/lib/api';
import { errorText, useToast } from './providers';
import { RefSelect } from './ref-select';
import { useT } from './locale';
import { Dialog } from './ui';

type Report = { total: number; valid: number; created?: number; imported?: number; applied?: number; errors: { row: number; field?: string; message: string }[]; warnings?: { row: number; message: string }[] };

/**
 * Bulk import for any content type: CSV (dotted headers such as title.bn) or a JSON array.
 * Always dry-runs first and shows a per-row report; nothing is written until every row passes.
 */
export function ImportDialog({
  path,
  title,
  onDone,
  endpoint,
  templateHref,
  extraBody,
  withDefaults = true,
  description = 'Rows are checked first. Imported items start as drafts.',
}: {
  path: string;
  title: string;
  onDone: () => void;
  endpoint?: string;
  templateHref?: string;
  /** Extra body fields for custom import endpoints (e.g. overwrite). */
  extraBody?: Record<string, unknown>;
  /** Show the default license/source fields (content imports only). */
  withDefaults?: boolean;
  description?: string;
}) {
  const toast = useToast();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [license, setLicense] = useState('');
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const url = endpoint ?? `/admin/${path}/import`;

  const preview = format === 'csv' && text ? Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true, preview: 5 }) : null;

  const body = (dryRun: boolean) => {
    const defaults: Record<string, unknown> = {};
    if (license) defaults.license = license;
    if (sourceId) defaults.sourceId = sourceId;
    if (format === 'json') {
      const parsed = JSON.parse(text) as unknown;
      const rows = Array.isArray(parsed) ? parsed : (parsed as { rows?: unknown[]; data?: unknown[] }).rows ?? (parsed as { data?: unknown[] }).data ?? [];
      return { rows, dryRun, ...(withDefaults ? { defaults } : {}), ...extraBody };
    }
    return { csv: text, dryRun, ...(withDefaults ? { defaults } : {}), ...extraBody };
  };

  const run = async (dryRun: boolean) => {
    setBusy(true);
    try {
      const res = await api<Report>(url, { body: body(dryRun) });
      setReport(res);
      if (!dryRun && !res.errors.length) {
        toast(`Imported ${res.created ?? res.imported ?? res.applied ?? res.valid} rows`);
        onDone();
        setOpen(false);
        setText('');
        setReport(null);
      }
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        {t('Import')}
      </button>
      <Dialog open={open} onOpenChange={setOpen} title={`Import ${title.toLowerCase()}`} description={description} wide>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="imp-format">Format</label>
            <select id="imp-format" className="select" value={format} onChange={(e) => setFormat(e.target.value as 'csv' | 'json')}>
              <option value="csv">CSV (headers like title.bn, title.en)</option>
              <option value="json">JSON array</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="imp-file">File</label>
            <input
              id="imp-file"
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setFormat(f.name.endsWith('.json') ? 'json' : 'csv');
                setText(await f.text());
                setReport(null);
              }}
            />
          </div>
          {withDefaults ? (
            <>
              <div className="field">
                <label htmlFor="imp-license">License for rows without one</label>
                <input id="imp-license" className="input" value={license} onChange={(e) => setLicense(e.target.value)} placeholder="CC-BY-SA-4.0" />
              </div>
              <div className="field">
                <label htmlFor="imp-source">Source for rows without one</label>
                <RefSelect id="imp-source" resource="sources" value={sourceId} onChange={setSourceId} nullable />
              </div>
            </>
          ) : null}
          <div className="field span-all">
            <label htmlFor="imp-text">Or paste</label>
            <textarea
              id="imp-text"
              className="textarea code"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setReport(null);
              }}
            />
            <span className="help">
              Tip: export the current list to get a file with the right columns.{' '}
              {templateHref ? (
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => download(templateHref, 'template.csv')}>
                  Download template
                </button>
              ) : null}
            </span>
          </div>
        </div>

        {preview?.data.length ? (
          <div className="section" style={{ marginTop: 16 }}>
            <h3>First rows</h3>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    {preview.meta.fields?.map((f) => (
                      <th key={f}>{f}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.data.map((row, i) => (
                    <tr key={i}>
                      {preview.meta.fields?.map((f) => (
                        <td key={f} className="clip">
                          {row[f]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {report ? (
          <div className="section" style={{ marginTop: 16 }}>
            <h3>
              {report.errors.length ? `${report.errors.length} rows need fixing` : `All ${report.valid} rows are valid`}
              <span className="muted small"> of {report.total}</span>
            </h3>
            {report.errors.length ? (
              <div className="table-wrap" style={{ maxHeight: 260, overflowY: 'auto' }}>
                <table className="data">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Problem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.errors.map((e, i) => (
                      <tr key={i}>
                        <td className="num">{e.row || '—'}</td>
                        <td>
                          {e.field ? <strong>{e.field}: </strong> : null}
                          {e.message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {report.warnings?.length ? (
              <div className="note-box" style={{ marginTop: 10 }}>
                {report.warnings.slice(0, 10).map((w, i) => (
                  <div key={i}>
                    Row {w.row}: {w.message}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="actions" style={{ marginTop: 16 }}>
          <button type="button" className="btn" disabled={!text || busy} onClick={() => run(true)}>
            Check rows
          </button>
          <button type="button" className="btn btn-primary" disabled={!text || busy || !report || report.errors.length > 0} onClick={() => run(false)}>
            Import {report?.valid ?? ''} rows
          </button>
        </div>
      </Dialog>
    </>
  );
}
