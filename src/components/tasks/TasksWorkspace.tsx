'use client';

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Check,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  createTaskRepository,
  isTaskOverdue,
  TASK_PRIORITIES,
  type CreateTaskInput,
  type Routine,
  type Task,
  type TaskPriority,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TaskFormModal } from './TaskFormModal';

type TaskView = 'today' | 'upcoming' | 'open' | 'completed';

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: 'border-border bg-surface-muted text-muted',
  medium: 'border-accent/30 bg-accent-subtle text-accent',
  high: 'border-warning/30 bg-warning-subtle text-warning',
  urgent: 'border-danger/30 bg-danger-subtle text-danger',
};

export function TasksWorkspace({
  userId,
  todayStr,
  initialTasks,
  routines,
}: {
  userId: string;
  todayStr: string;
  initialTasks: Task[];
  routines: Routine[];
}) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [view, setView] = useState<TaskView>('today');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [addingQuick, setAddingQuick] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [carryingOver, setCarryingOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const routineTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of routines) map.set(r.id, r.title);
    return map;
  }, [routines]);

  const openTasks = useMemo(
    () =>
      tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress'),
    [tasks]
  );

  const overdueTasks = useMemo(
    () => openTasks.filter((t) => isTaskOverdue(t, todayStr)),
    [openTasks, todayStr]
  );

  const todayAndOverdueTasks = useMemo(
    () =>
      openTasks.filter(
        (t) => t.dueDate === todayStr || isTaskOverdue(t, todayStr)
      ),
    [openTasks, todayStr]
  );

  const upcomingTasks = useMemo(
    () => openTasks.filter((t) => t.dueDate && t.dueDate > todayStr),
    [openTasks, todayStr]
  );

  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === 'completed'),
    [tasks]
  );

  const visibleTasks = useMemo(() => {
    if (view === 'today') return todayAndOverdueTasks;
    if (view === 'upcoming') return upcomingTasks;
    if (view === 'completed') return completedTasks;
    return openTasks;
  }, [view, todayAndOverdueTasks, upcomingTasks, completedTasks, openTasks]);

  async function refreshTasks() {
    const supabase = createBrowserSupabaseClient();
    const repo = createTaskRepository(supabase);
    const res = await repo.listTasks(userId);
    if (res.ok) setTasks(res.data);
  }

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setAddingQuick(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createTaskRepository(supabase);
      const res = await repo.createTask(userId, {
        title: quickTitle.trim(),
        dueDate: todayStr,
        priority: quickPriority,
        status: 'pending',
        estimatedPomodoros: 1,
      });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setQuickTitle('');
      setTasks((prev) => [res.data, ...prev]);
    } finally {
      setAddingQuick(false);
    }
  }

  async function handleToggleComplete(task: Task) {
    const nextCompleted = task.status !== 'completed';
    setBusyTaskId(task.id);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createTaskRepository(supabase);
      const res = await repo.toggleTaskCompleted(userId, task.id, nextCompleted);
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? res.data : t))
      );
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleCarryOver() {
    setCarryingOver(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createTaskRepository(supabase);
      const res = await repo.carryOverOverdueTasks(userId, todayStr);
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      await refreshTasks();
    } finally {
      setCarryingOver(false);
    }
  }

  async function handleModalSubmit(values: CreateTaskInput, taskId?: string) {
    const supabase = createBrowserSupabaseClient();
    const repo = createTaskRepository(supabase);
    const res = taskId
      ? await repo.updateTask(userId, taskId, values)
      : await repo.createTask(userId, values);

    if (!res.ok) {
      return {
        ok: false,
        error: res.error.message,
        fieldErrors: res.error.fieldErrors,
      };
    }

    await refreshTasks();
    return { ok: true };
  }

  async function handleDelete(task: Task) {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;
    setErrorMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createTaskRepository(supabase);
    const res = await repo.deleteTask(userId, task.id);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
            Daily Tasks
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Capture high-priority execution items and keep overdue work moving.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingTask(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>New Task</span>
        </Button>
      </div>

      {/* Quick Add Bar */}
      <Card className="p-4">
        <form
          onSubmit={handleQuickAdd}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Quick add a task for today..."
            className="h-11 rounded-xl sm:flex-1 border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
          <select
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
            aria-label="Priority"
            className="h-11 rounded-xl border border-border bg-surface px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {TASK_PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          <Button type="submit" loading={addingQuick}>
            Add Today
          </Button>
        </form>
      </Card>

      {/* Overdue Carry-Over Banner */}
      {overdueTasks.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-sm text-warning">
            <CalendarClock className="h-4 w-4 shrink-0" />
            <span>
              You have{' '}
              <strong className="font-semibold">{overdueTasks.length}</strong>{' '}
              overdue task{overdueTasks.length > 1 ? 's' : ''}.
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            loading={carryingOver}
            onClick={handleCarryOver}
          >
            Move all to Today
          </Button>
        </div>
      ) : null}

      {/* Filter Tabs */}
      <div className="segmented">
        {(
          [
            { key: 'today', label: `Today (${todayAndOverdueTasks.length})` },
            { key: 'upcoming', label: `Upcoming (${upcomingTasks.length})` },
            { key: 'open', label: `All Open (${openTasks.length})` },
            { key: 'completed', label: `Completed (${completedTasks.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setView(tab.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === tab.key
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-foreground-secondary hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}

      {visibleTasks.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-sm font-medium text-foreground">
            No tasks in this view.
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            Use the quick-add bar above to queue up today&apos;s priorities.
          </p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {visibleTasks.map((task) => {
            const completed = task.status === 'completed';
            const overdue = isTaskOverdue(task, todayStr);
            const routineName = task.routineId
              ? routineTitleMap.get(task.routineId)
              : null;

            return (
              <div
                key={task.id}
                className={`flex items-start justify-between gap-2 rounded-2xl border bg-surface p-3.5 sm:gap-4 sm:p-4 ${
                  completed
                    ? 'border-border bg-surface/50'
                    : overdue
                      ? 'border-danger/40'
                      : 'border-border'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <button
                    type="button"
                    disabled={busyTaskId === task.id}
                    onClick={() => handleToggleComplete(task)}
                    aria-label={`Mark ${task.title} ${completed ? 'pending' : 'completed'}`}
                    className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors before:absolute before:-inset-2.5 before:content-[''] ${
                      completed
                        ? 'border-success bg-success text-surface'
                        : 'border-border-strong bg-surface hover:border-accent'
                    }`}
                  >
                    {completed ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    ) : null}
                  </button>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[15px] font-medium ${
                          completed
                            ? 'text-muted line-through'
                            : 'text-foreground'
                        }`}
                      >
                        {task.title}
                      </span>

                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${PRIORITY_STYLES[task.priority]}`}
                      >
                        {task.priority}
                      </span>

                      {routineName ? (
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs text-foreground-secondary">
                          {routineName}
                        </span>
                      ) : null}
                    </div>

                    {task.description ? (
                      <p className="text-xs text-foreground-secondary">
                        {task.description}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                      {task.dueDate ? (
                        <span
                          className={`inline-flex items-center gap-1 tabular-nums ${
                            overdue ? 'font-medium text-danger' : ''
                          }`}
                        >
                          <Calendar className="h-3 w-3" />
                          {task.dueDate === todayStr ? 'Today' : task.dueDate}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(task);
                      setModalOpen(true);
                    }}
                    className="rounded-full p-2 text-muted hover:bg-surface-muted hover:text-foreground"
                    aria-label={`Edit ${task.title}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(task)}
                    className="rounded-full p-2 text-muted hover:bg-danger-subtle hover:text-danger"
                    aria-label={`Delete ${task.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskFormModal
        open={modalOpen}
        editingTask={editingTask}
        todayStr={todayStr}
        routines={routines}
        onClose={() => setModalOpen(false)}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
}
