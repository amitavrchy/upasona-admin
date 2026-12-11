'use client';

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { errorText, useSession, useToast } from '@/components/providers';
import { RefSelect } from '@/components/ref-select';
import { ErrorBox, Gate, Loading, PageHeader, Badge } from '@/components/ui';
import { WorkflowRail } from '@/components/workflow-rail';
import { api } from '@/lib/api';
import { dateTime, show } from '@/lib/format';

type Exercise = { id: string; type: string; prompt: unknown; position: number };
type Lesson = { id: string; title: unknown; status: string; xp: number; position: number; exercises: Exercise[] };
type Unit = { id: string; title: unknown; position: number; lessons: Lesson[] };
type Tree = { course: Record<string, unknown> & { id: string; title: unknown; status: 'draft' | 'review' | 'approved' | 'published' | 'archived' }; units: Unit[]; tests: { id: string; title: unknown; status: string; exercises: Exercise[] }[] };
type Snapshot = { id: string; version: number; status: string; note: string | null; createdAt: string };

/** Containers: unit ids. Items inside: lesson ids. Units themselves sort under the 'units' container. */
type Layout = { units: string[]; lessons: Record<string, string[]> };

const layoutOf = (t: Tree): Layout => ({ units: t.units.map((u) => u.id), lessons: Object.fromEntries(t.units.map((u) => [u.id, u.lessons.map((l) => l.id)])) });

export default function CourseBuilderPage() {
  return (
    <Gate module="sanskrit">
      <Builder />
    </Gate>
  );
}

function Builder() {
  const params = useSearchParams();
  const [courseId, setCourseId] = useState<string | null>(() => params.get('courseId'));
  return (
    <>
      <PageHeader
        title="Course builder"
        intro="Drag units and lessons into the order learners will meet them; lessons can move between units. Save the order, then take a snapshot before big changes so you can compare later."
      />
      <div className="filters">
        <div style={{ minWidth: 320 }}>
          <RefSelect id="builder-course" resource="sanskrit/courses" value={courseId} onChange={setCourseId} />
        </div>
        <Link className="btn" href="/c/sanskrit/courses/new">
          New course
        </Link>
      </div>
      {courseId ? <CourseTree key={courseId} courseId={courseId} /> : <div className="empty">Choose a course to arrange its units and lessons.</div>}
    </>
  );
}

function CourseTree({ courseId }: { courseId: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useSession();
  const editable = can('sanskrit', 'write');
  const tree = useQuery({ queryKey: ['sanskrit-tree', courseId], queryFn: () => api<Tree>(`/admin/sanskrit/courses/${courseId}/tree`) });
  const snaps = useQuery({ queryKey: ['sanskrit-snapshots', courseId], queryFn: () => api<Snapshot[]>(`/admin/sanskrit/courses/${courseId}/snapshots`) });
  // Unsaved drag results, tied to the tree version they were made on.
  const [edit, setEdit] = useState<{ at: number; layout: Layout } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');

  const layout = edit && edit.at === tree.dataUpdatedAt ? edit.layout : tree.data ? layoutOf(tree.data) : null;
  const setLayout = (fn: (l: Layout) => Layout) => {
    if (layout) setEdit({ at: tree.dataUpdatedAt, layout: fn(layout) });
  };

  const index = useMemo(() => {
    const units = new Map(tree.data?.units.map((u) => [u.id, u]));
    const lessons = new Map(tree.data?.units.flatMap((u) => u.lessons.map((l) => [l.id, l] as const)));
    return { units, lessons };
  }, [tree.data]);

  const dirty = !!tree.data && !!layout && JSON.stringify(layoutOf(tree.data)) !== JSON.stringify(layout);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  if (tree.error) return <ErrorBox error={tree.error} />;
  if (!tree.data || !layout) return <Loading />;
  const t = tree.data;

  const containerOf = (id: string) => (layout.units.includes(id) ? id : Object.keys(layout.lessons).find((u) => layout.lessons[u].includes(id)));

  const onDragStart = (e: DragStartEvent) => setActive(String(e.active.id));
  const onDragOver = (e: DragOverEvent) => {
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    if (!o || index.units.has(a)) return; // units only reorder on drop
    const from = containerOf(a);
    const to = o.startsWith('drop:') ? o.slice(5) : containerOf(o);
    if (!from || !to || from === to) return;
    setLayout((l) => {
      const target = [...l.lessons[to]];
      const at = target.indexOf(o);
      target.splice(at < 0 ? target.length : at, 0, a);
      return { ...l, lessons: { ...l.lessons, [from]: l.lessons[from].filter((x) => x !== a), [to]: target } };
    });
  };
  const onDragEnd = (e: DragEndEvent) => {
    setActive(null);
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    if (!o || a === o) return;
    setLayout((l) => {
      if (index.units.has(a)) {
        const target = index.units.has(o) ? o : containerOf(o.startsWith('drop:') ? o.slice(5) : o);
        if (!target) return l;
        return { ...l, units: arrayMove(l.units, l.units.indexOf(a), l.units.indexOf(target)) };
      }
      const c = containerOf(a);
      if (!c || !l.lessons[c].includes(o)) return l;
      return { ...l, lessons: { ...l.lessons, [c]: arrayMove(l.lessons[c], l.lessons[c].indexOf(a), l.lessons[c].indexOf(o)) } };
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const next = await api<Tree>(`/admin/sanskrit/courses/${courseId}/structure`, { method: 'PUT', body: { units: layout.units.map((id) => ({ id, lessons: layout.lessons[id] })) } });
      qc.setQueryData(['sanskrit-tree', courseId], next);
      toast('Order saved');
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const snapshot = async () => {
    try {
      const s = await api<{ version: number }>(`/admin/sanskrit/courses/${courseId}/snapshots`, { body: { note: note || undefined } });
      setNote('');
      toast(`Snapshot ${s.version} saved`);
      qc.invalidateQueries({ queryKey: ['sanskrit-snapshots', courseId] });
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  const lessonCount = Object.values(layout.lessons).reduce((n, l) => n + l.length, 0);

  return (
    <div className="split section">
      <div>
        <div className="panel panel-pad" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
            <h2>
              {show(t.course.title)} <Badge value={t.course.status} />
            </h2>
            <span className="muted small">
              {layout.units.length} units, {lessonCount} lessons, {t.tests.length} level tests
            </span>
          </div>
          <div style={{ marginTop: 12 }}>
            <WorkflowRail path="sanskrit/courses" module="sanskrit" row={t.course} onChanged={() => qc.invalidateQueries({ queryKey: ['sanskrit-tree', courseId] })} />
          </div>
        </div>

        <div className="actions" style={{ marginBottom: 12 }}>
          {editable ? (
            <>
              <button type="button" className="btn btn-primary" disabled={!dirty || saving} onClick={save}>
                {saving ? 'Saving…' : dirty ? 'Save order' : 'Order saved'}
              </button>
              <button type="button" className="btn" disabled={!dirty} onClick={() => setEdit(null)}>
                Undo changes
              </button>
              <Link className="btn" href={`/c/sanskrit/units/new?courseId=${courseId}`}>
                Add unit
              </Link>
            </>
          ) : null}
          <span className="muted small">Keyboard: focus a handle, press Space, move with arrow keys, Space again to drop.</span>
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
          <SortableContext items={layout.units} strategy={verticalListSortingStrategy}>
            <div className="tree">
              {layout.units.map((uid, ui) => {
                const u = index.units.get(uid)!;
                return (
                  <SortableBox key={uid} id={uid} disabled={!editable} className="tree-unit">
                    {(handle) => (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {handle}
                          <strong>
                            Unit {ui + 1}: {show(u.title)}
                          </strong>
                          <span style={{ marginLeft: 'auto' }} className="actions">
                            <Link className="btn btn-sm btn-ghost" href={`/c/sanskrit/units/${uid}`}>
                              Edit
                            </Link>
                            {editable ? (
                              <Link className="btn btn-sm btn-ghost" href={`/c/sanskrit/lessons/new?courseId=${courseId}&unitId=${uid}`}>
                                Add lesson
                              </Link>
                            ) : null}
                          </span>
                        </div>
                        <LessonList unitId={uid} ids={layout.lessons[uid]}>
                          {layout.lessons[uid].map((lid, li) => {
                            const l = index.lessons.get(lid)!;
                            return (
                              <SortableBox key={lid} id={lid} disabled={!editable} className="tree-row">
                                {(h) => (
                                  <>
                                    {h}
                                    <span className="muted num">{li + 1}.</span>
                                    <Link className="row-link" href={`/c/sanskrit/lessons/${lid}`}>
                                      {show(l.title)}
                                    </Link>
                                    <Badge value={l.status} />
                                    <span className="muted small" style={{ marginLeft: 'auto' }}>
                                      {l.exercises.length} exercises · {l.xp} XP
                                    </span>
                                    {editable ? (
                                      <Link className="btn btn-sm btn-ghost" href={`/c/sanskrit/exercises/new?lessonId=${lid}`}>
                                        Add exercise
                                      </Link>
                                    ) : null}
                                  </>
                                )}
                              </SortableBox>
                            );
                          })}
                        </LessonList>
                      </>
                    )}
                  </SortableBox>
                );
              })}
            </div>
          </SortableContext>
          <DragOverlay>
            {active ? <div className="tree-row" style={{ boxShadow: '0 6px 18px rgba(27,31,59,.18)' }}>{show(index.units.get(active)?.title ?? index.lessons.get(active)?.title)}</div> : null}
          </DragOverlay>
        </DndContext>
        {!layout.units.length ? <div className="empty">This course has no units yet. Add one to start.</div> : null}

        {t.tests.length ? (
          <div className="section">
            <h3 style={{ marginBottom: 8 }}>Level tests</h3>
            {t.tests.map((x) => (
              <div key={x.id} className="tree-row">
                <Link className="row-link" href={`/c/sanskrit/tests/${x.id}`}>
                  {show(x.title)}
                </Link>
                <Badge value={x.status} />
                <span className="muted small" style={{ marginLeft: 'auto' }}>
                  {x.exercises.length} questions
                </span>
                {editable ? (
                  <Link className="btn btn-sm btn-ghost" href={`/c/sanskrit/exercises/new?testId=${x.id}`}>
                    Add question
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <aside className="panel panel-pad">
        <h2 style={{ marginBottom: 8 }}>Snapshots</h2>
        <p className="muted small" style={{ marginBottom: 10 }}>
          A snapshot stores the whole course (units, lessons, exercises) as a numbered version.
        </p>
        {editable ? (
          <div className="field" style={{ marginBottom: 12 }}>
            <label htmlFor="snap-note">Note</label>
            <input id="snap-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Before reordering unit 3" />
            <button type="button" className="btn btn-sm" style={{ marginTop: 6 }} onClick={snapshot}>
              Take snapshot
            </button>
          </div>
        ) : null}
        {(snaps.data ?? []).map((s) => (
          <div key={s.id} style={{ padding: '8px 0', borderTop: '1px solid var(--color-line-soft)' }}>
            <strong>Version {s.version}</strong> <Badge value={s.status} />
            <div className="muted small">{dateTime(s.createdAt)}</div>
            {s.note ? <div className="small">{s.note}</div> : null}
          </div>
        ))}
        {snaps.data && !snaps.data.length ? <p className="muted small">No snapshots yet.</p> : null}
      </aside>
    </div>
  );
}

function SortableBox({ id, disabled, className, children }: { id: string; disabled?: boolean; className: string; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  const handle = disabled ? null : (
    <button type="button" className="handle" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label="Drag to reorder">
      ⋮⋮
    </button>
  );
  return (
    <div ref={setNodeRef} className={className} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}>
      {children(handle)}
    </div>
  );
}

function LessonList({ unitId, ids, children }: { unitId: string; ids: string[]; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `drop:${unitId}` });
  return (
    <SortableContext items={ids} strategy={verticalListSortingStrategy}>
      <div ref={setNodeRef} className="tree-lessons" style={isOver ? { background: 'var(--color-dusk-soft)' } : undefined}>
        {children}
        {!ids.length ? <span className="muted small">Drop lessons here</span> : null}
      </div>
    </SortableContext>
  );
}
