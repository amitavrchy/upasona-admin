'use client';

import { useState, type ReactNode } from 'react';
import { useT } from './locale';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/**
 * Chart palette, validated for colour-vision deficiency on white: dusk for a single series,
 * dusk + deep turmeric for two. Text stays in text inks; series colours mark identity only.
 */
export const SERIES = ['#4C5FD5', '#B07A06'] as const;
// Text, grid and surface colours follow the console theme (CSS variables, light and dark).
const INK = 'var(--color-ink)';
const SURFACE = 'var(--color-surface)';
const CURSOR = 'var(--color-hover)';
const GRID = 'var(--color-line-soft)';
const AXIS = { fontSize: 12, fill: 'var(--color-muted)' };

const compact = (n: number) => (Math.abs(n) >= 10_000 ? new Intl.NumberFormat('en', { notation: 'compact' }).format(n) : new Intl.NumberFormat('en').format(n));
const shortDate = (d: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(`${d}T00:00:00Z`));
export const pct = (v: number) => `${Math.round(v * 100)}%`;

type Datum = Record<string, string | number>;

/** A chart with a switch to the same numbers as a table (screen readers, exact values). */
export function ChartCard({ title, subtitle, table, children }: { title: string; subtitle?: string; table: { columns: string[]; rows: (string | number)[][] }; children: ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  const t = useT();
  return (
    <section className="panel panel-pad" aria-label={title}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 10 }}>
        <div>
          <h2>{title}</h2>
          {subtitle ? <p className="muted small">{subtitle}</p> : null}
        </div>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
          {asTable ? t('Show chart') : t('Show table')}
        </button>
      </div>
      {asTable ? (
        <div style={{ maxHeight: 260, overflowY: 'auto' }}>
          <table className="data">
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j} className="num">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{ height: 240 }}>{children}</div>
      )}
    </section>
  );
}

const tooltipStyle = { borderRadius: 8, border: '1px solid var(--color-line)', fontSize: 13, color: INK, background: SURFACE };

/** One series over time: 2px line, end value labelled, crosshair tooltip. */
export function TimeLine({ data, dataKey, name }: { data: Datum[]; dataKey: string; name: string }) {
  const last = data.length - 1;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 12, right: 36, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} axisLine={{ stroke: GRID }} tickLine={false} minTickGap={24} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={44} tickFormatter={compact} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => shortDate(String(l))} formatter={(v) => [compact(Number(v)), name]} cursor={{ stroke: 'var(--color-out)', strokeWidth: 1 }} />
        <Line
          type="monotone"
          dataKey={dataKey}
          name={name}
          stroke={SERIES[0]}
          strokeWidth={2}
          strokeLinecap="round"
          dot={false}
          activeDot={{ r: 5, stroke: SURFACE, strokeWidth: 2 }}
          isAnimationActive={false}
          label={(p: { x?: string | number; y?: string | number; index?: number; value?: unknown }) =>
            p.index === last ? (
              <text x={Number(p.x ?? 0) + 6} y={Number(p.y ?? 0) + 4} fontSize={12} fill={INK}>
                {compact(Number(p.value ?? 0))}
              </text>
            ) : (
              <g />
            )
          }
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/**
 * Columns over time; two keys are stacked (2px surface gap between segments), or side by side with
 * `grouped` when their sum means nothing. `tick` labels the dates (days unless given).
 */
export function TimeColumns({ data, keys, grouped, tick = shortDate, format = compact }: { data: Datum[]; keys: { key: string; name: string }[]; grouped?: boolean; tick?: (d: string) => string; format?: (n: number) => string }) {
  const stacked = keys.length > 1 && !grouped;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }} barCategoryGap="20%">
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={tick} tick={AXIS} axisLine={{ stroke: GRID }} tickLine={false} minTickGap={24} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={44} tickFormatter={(n) => format(Number(n))} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => tick(String(l))} formatter={(v) => format(Number(v))} cursor={{ fill: CURSOR }} />
        {keys.length > 1 ? <Legend iconType="circle" wrapperStyle={{ fontSize: 13, color: 'var(--color-ink-soft)' }} /> : null}
        {keys.map((k, i) => (
          <Bar
            key={k.key}
            dataKey={k.key}
            name={k.name}
            stackId={stacked ? 'a' : undefined}
            fill={SERIES[i]}
            maxBarSize={24}
            stroke={SURFACE}
            strokeWidth={stacked ? 1 : 0}
            radius={!stacked || i === keys.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Horizontal bars for a ranking or distribution; one value at each bar's tip. */
export function Bars({ data, label, value, format = compact, max }: { data: Datum[]; label: string; value: string; format?: (n: number) => string; max?: number }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 48, bottom: 4, left: 8 }} barCategoryGap="22%">
        <CartesianGrid stroke={GRID} horizontal={false} />
        <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} tickFormatter={(n) => format(Number(n))} domain={max !== undefined ? [0, max] : [0, 'auto']} allowDecimals={max !== undefined} />
        <YAxis type="category" dataKey={label} tick={{ ...AXIS, fill: INK }} axisLine={{ stroke: GRID }} tickLine={false} width={120} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => format(Number(v))} cursor={{ fill: CURSOR }} />
        <Bar dataKey={value} fill={SERIES[0]} maxBarSize={24} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((_, i) => (
            <Cell key={i} fill={SERIES[0]} />
          ))}
          <LabelList dataKey={value} position="right" formatter={(v) => format(Number(v))} style={{ fontSize: 12, fill: INK }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export { shortDate, compact };
