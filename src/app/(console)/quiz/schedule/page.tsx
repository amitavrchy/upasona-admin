'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Bars, ChartCard, pct } from '@/components/charts';
import { errorText, useSession, useToast } from '@/components/providers';
import { MonthGrid, MonthNav, addDaysIso, daysInMonth, monthStart, todayIso } from '@/components/tools';
import { ErrorBox, Gate, Loading, PageHeader, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { number, show } from '@/lib/format';

type Schedule = { from: string; to: string; bankSize: number; days: { date: string; quiz: { id: string; title: unknown; status: string; questionCount: number } | null }[] };
type Stats = { from: string; to: string; quizzes: { quizId: string; title: unknown; attempts: number; avgScore: number }[] };

export default function QuizSchedulePage() {
  return (
    <Gate module="quiz">
      <QuizSchedule />
    </Gate>
  );
}

function QuizSchedule() {
  const [tab, setTab] = useState<'calendar' | 'stats'>('calendar');
  return (
    <>
      <PageHeader title="Daily quiz" intro="One quiz per day, drawn from the published question bank. Generate fills empty days ahead; you can still edit any generated quiz." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'calendar', label: 'Calendar' },
          { value: 'stats', label: 'Results' },
        ]}
      />
      {tab === 'calendar' ? <Calendar /> : <Results />}
    </>
  );
}

function Calendar() {
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const [month, setMonth] = useState(monthStart(todayIso()));
  const s = useQuery({ queryKey: ['quiz-schedule', month], queryFn: () => api<Schedule>('/admin/quiz/schedule', { query: { from: month, days: daysInMonth(month) } }) });
  const byDate = new Map(s.data?.days.map((d) => [d.date, d.quiz]));
  const gaps = s.data?.days.filter((d) => !d.quiz && d.date >= todayIso()).length ?? 0;
  return (
    <section className="section">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <MonthNav month={month} onChange={setMonth} />
        <div className="actions">
          {s.data ? (
            <span className="muted small">
              {number(s.data.bankSize)} published questions. {gaps ? `${gaps} upcoming days without a quiz.` : 'Every upcoming day has a quiz.'}
            </span>
          ) : null}
          {can('quiz', 'publish') ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                try {
                  const from = month < todayIso() ? todayIso() : month;
                  const r = await api<{ created: number }>('/admin/quiz/schedule/generate', { body: { from, days: 45 } });
                  toast(r.created ? `Created ${r.created} daily quizzes` : 'Nothing to create; every day already has a quiz');
                  qc.invalidateQueries({ queryKey: ['quiz-schedule'] });
                } catch (err) {
                  toast(errorText(err), 'error');
                }
              }}
            >
              Generate missing days
            </button>
          ) : null}
        </div>
      </div>
      <ErrorBox error={s.error} />
      {s.isLoading ? (
        <Loading />
      ) : (
        <MonthGrid
          month={month}
          render={(date) => {
            const q = byDate.get(date);
            return q ? (
              <Link href={`/c/quiz/quizzes/${q.id}`} className={`chip${q.status === 'published' ? '' : ' chip-special'}`} title={`${show(q.title)} (${q.status})`}>
                {show(q.title)} · {q.questionCount}
              </Link>
            ) : date >= todayIso() ? (
              <span className="chip chip-missing">No quiz</span>
            ) : null;
          }}
        />
      )}
    </section>
  );
}

function Results() {
  const [to, setTo] = useState(todayIso());
  const [from, setFrom] = useState(addDaysIso(todayIso(), -29));
  const s = useQuery({ queryKey: ['quiz-stats', from, to], queryFn: () => api<Stats>('/admin/quiz/stats', { query: { from, to } }) });
  const rows = s.data?.quizzes ?? [];
  return (
    <section className="section">
      <div className="filters">
        <label className="check">
          From <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="check">
          To <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <ErrorBox error={s.error} />
      {!s.data ? (
        <Loading />
      ) : !rows.length ? (
        <div className="empty">No quiz was completed in this period.</div>
      ) : (
        <div className="chart-grid">
          <ChartCard title="Attempts per quiz" subtitle="Top 10 by completed attempts" table={{ columns: ['Quiz', 'Attempts', 'Average score'], rows: rows.map((r) => [show(r.title), r.attempts, pct(r.avgScore)]) }}>
            <Bars data={rows.slice(0, 10).map((r) => ({ label: show(r.title), attempts: r.attempts }))} label="label" value="attempts" />
          </ChartCard>
          <ChartCard title="Average score" subtitle="Share of questions answered correctly" table={{ columns: ['Quiz', 'Average score'], rows: rows.map((r) => [show(r.title), pct(r.avgScore)]) }}>
            <Bars data={rows.slice(0, 10).map((r) => ({ label: show(r.title), score: r.avgScore }))} label="label" value="score" format={pct} max={1} />
          </ChartCard>
        </div>
      )}
    </section>
  );
}
