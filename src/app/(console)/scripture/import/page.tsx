'use client';

import Papa from 'papaparse';
import { useState } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { RefSelect } from '@/components/ref-select';
import { Gate, PageHeader, Stat } from '@/components/ui';
import { api, saveBlob } from '@/lib/api';

type Report = { total: number; valid: number; errors: { row: number; field?: string; message: string }[]; created: number; updated: number; commentaries: number };

const SAMPLE = `chapter,verse,chapter_title.bn,devanagari,transliteration.bn,transliteration.en,translation.bn,translation.en,commentary.author,commentary.body.bn,commentary.body.en,commentary.source
2,47,সাংখ্যযোগ,"कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।","কর্মণ্যেবাধিকারস্তে মা ফলেষু কদাচন","karmaṇy-evādhikāras te mā phaleṣhu kadāchana","কর্মেই তোমার অধিকার, ফলে কখনও নয়।","You have a right to your actions, never to their fruits.",Swami Example,"...","...",Gita Press
`;

export default function ScriptureImportPage() {
  return (
    <Gate module="scripture" action="write">
      <ScriptureImport />
    </Gate>
  );
}

function ScriptureImport() {
  const toast = useToast();
  const { can } = useSession();
  const [textId, setTextId] = useState<string | null>(null);
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [data, setData] = useState('');
  const [license, setLicense] = useState('');
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [publish, setPublish] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const preview = format === 'csv' && data ? Papa.parse<Record<string, string>>(data, { header: true, skipEmptyLines: true, preview: 5 }) : null;

  const run = async (dryRun: boolean) => {
    if (!textId) return;
    setBusy(true);
    try {
      const r = await api<Report>('/admin/scripture/import', { body: { textId, format, data, dryRun, publish, license, sourceId } });
      setReport(r);
      if (!dryRun && !r.errors.length) toast(`Imported: ${r.created} new verses, ${r.updated} updated, ${r.commentaries} commentaries`);
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Scripture import"
        intro="Load a whole text's verses from CSV (dotted headers such as translation.bn) or JSON. Rows are matched by chapter and verse, missing chapters are created, and a commentary per row is added with its source. Nothing is written unless every row is valid."
        actions={
          <button type="button" className="btn" onClick={() => saveBlob(new Blob([SAMPLE], { type: 'text/csv' }), 'verses-sample.csv')}>
            Download sample CSV
          </button>
        }
      />
      <div className="panel panel-pad">
        <div className="grid-form">
          <div className="field">
            <label htmlFor="si-text" className="req">
              Text
            </label>
            <RefSelect id="si-text" resource="scripture/texts" value={textId} onChange={setTextId} />
          </div>
          <div className="field">
            <label htmlFor="si-format">Format</label>
            <select id="si-format" className="select" value={format} onChange={(e) => setFormat(e.target.value as 'csv' | 'json')}>
              <option value="csv">CSV</option>
              <option value="json">JSON array</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="si-license" className="req">
              License
            </label>
            <input id="si-license" className="input" value={license} onChange={(e) => setLicense(e.target.value)} placeholder="Public domain" required />
          </div>
          <div className="field">
            <label htmlFor="si-source">Source for commentaries without one</label>
            <RefSelect id="si-source" resource="sources" value={sourceId} onChange={setSourceId} nullable />
          </div>
          <div className="field span-all">
            <label htmlFor="si-file">File</label>
            <input
              id="si-file"
              type="file"
              accept=".csv,.json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setFormat(f.name.endsWith('.json') ? 'json' : 'csv');
                setData(await f.text());
                setReport(null);
              }}
            />
          </div>
          <div className="field span-all">
            <label htmlFor="si-data">Or paste</label>
            <textarea
              id="si-data"
              className="textarea code"
              value={data}
              onChange={(e) => {
                setData(e.target.value);
                setReport(null);
              }}
            />
          </div>
          <label className="check span-all">
            <input type="checkbox" checked={publish} disabled={!can('scripture', 'publish')} onChange={(e) => setPublish(e.target.checked)} /> Publish imported verses now (needs publish permission;
            otherwise they start as drafts)
          </label>
        </div>
        <div className="actions" style={{ marginTop: 14 }}>
          <button type="button" className="btn" disabled={!textId || !data || !license || busy} onClick={() => run(true)}>
            Check rows
          </button>
          <button type="button" className="btn btn-primary" disabled={!textId || !data || !license || busy || !report || report.errors.length > 0} onClick={() => run(false)}>
            Import {report?.valid ?? ''} verses
          </button>
        </div>
      </div>

      {preview?.data.length ? (
        <div className="section table-wrap">
          <table className="data">
            <thead>
              <tr>
                {preview.meta.fields?.slice(0, 8).map((f) => (
                  <th key={f}>{f}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {preview.data.map((r, i) => (
                <tr key={i}>
                  {preview.meta.fields?.slice(0, 8).map((f) => (
                    <td key={f} className="clip">
                      {r[f]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {report ? (
        <div className="section panel panel-pad">
          <dl className="stat-row" style={{ marginBottom: 12 }}>
            <Stat label="Rows" value={report.total} />
            <Stat label="Valid" value={report.valid} />
            <Stat label="New verses" value={report.created} />
            <Stat label="Updated" value={report.updated} />
            <Stat label="Commentaries" value={report.commentaries} />
          </dl>
          {report.errors.length ? (
            <table className="data">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Field</th>
                  <th>Problem</th>
                </tr>
              </thead>
              <tbody>
                {report.errors.map((e, i) => (
                  <tr key={i}>
                    <td className="num">{e.row}</td>
                    <td>{e.field ?? '—'}</td>
                    <td>{e.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">Every row is valid.</p>
          )}
        </div>
      ) : null}
    </>
  );
}
