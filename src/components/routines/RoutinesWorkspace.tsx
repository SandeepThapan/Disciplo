'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Link2,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  addDays,
  createRoutineRepository,
  formatDisplayDate,
  formatRoutineTime,
  ROUTINE_TIME_OF_DAY_OPTIONS,
  type CreateRoutineInput,
  type Habit,
  type RoutineTimeOfDay,
  type RoutineWithSteps,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { RoutineFormModal } from './RoutineFormModal';

type RoutineFilter = 'scheduled' | 'all' | 'paused';

export function RoutinesWorkspace({
  userId,
  todayStr,
  initialRoutines,
  availableHabits,
}: {
  userId: string;
  todayStr: string;
  initialRoutines: RoutineWithSteps[];
  availableHabits: Habit[];
}) {
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [routines, setRoutines] = useState<RoutineWithSteps[]>(initialRoutines);
  const [filter, setFilter] = useState<RoutineFilter>('scheduled');
  const [timeFilter, setTimeFilter] = useState<RoutineTimeOfDay | 'all'>('all');
  const [loadingDate, setLoadingDate] = useState(false);
  const [busyStepId, setBusyStepId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoutineWithSteps | null>(null);

  async function refresh(nextDate: string) {
    setLoadingDate(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createRoutineRepository(supabase);
      const res = await repo.listRoutinesWithStatus(userId, nextDate, {
        includeInactive: true,
      });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setRoutines(res.data);
    } finally {
      setLoadingDate(false);
    }
  }

  async function handleDateChange(nextDate: string) {
    if (nextDate > todayStr) return;
    setSelectedDate(nextDate);
    await refresh(nextDate);
  }

  const activeRoutines = useMemo(
    () => routines.filter((r) => r.routine.isActive),
    [routines]
  );
  const scheduledRoutines = useMemo(
    () => activeRoutines.filter((r) => r.isScheduledForDate),
    [activeRoutines]
  );
  const pausedRoutines = useMemo(
    () => routines.filter((r) => !r.routine.isActive),
    [routines]
  );

  const visibleRoutines = useMemo(() => {
    const base =
      filter === 'scheduled'
        ? scheduledRoutines
        : filter === 'paused'
          ? pausedRoutines
          : activeRoutines;
    if (timeFilter === 'all') return base;
    return base.filter((r) => r.routine.timeOfDay === timeFilter);
  }, [filter, timeFilter, scheduledRoutines, activeRoutines, pausedRoutines]);

  const totalStepsToday = useMemo(
    () => scheduledRoutines.reduce((sum, r) => sum + r.steps.length, 0),
    [scheduledRoutines]
  );
  const completedStepsToday = useMemo(
    () => scheduledRoutines.reduce((sum, r) => sum + r.completedCount, 0),
    [scheduledRoutines]
  );
  const totalMinutesToday = useMemo(
    () => scheduledRoutines.reduce((sum, r) => sum + r.totalMinutes, 0),
    [scheduledRoutines]
  );

  async function handleToggleStep(
    routineItem: RoutineWithSteps,
    stepId: string,
    currentlyCompleted: boolean,
    linkedHabitId: string | null
  ) {
    setBusyStepId(stepId);
    setErrorMessage(null);
    const nextCompleted = !currentlyCompleted;

    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createRoutineRepository(supabase);
      const res = await repo.toggleRoutineStep(userId, {
        routineId: routineItem.routine.id,
        routineStepId: stepId,
        logDate: selectedDate,
        completed: nextCompleted,
        linkedHabitId,
      });

      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }

      setRoutines((prev) =>
        prev.map((entry) => {
          if (entry.routine.id !== routineItem.routine.id) return entry;
          const nextSteps = entry.steps.map((s) =>
            s.step.id === stepId ? { ...s, completed: nextCompleted } : s
          );
          return {
            ...entry,
            steps: nextSteps,
            completedCount: nextSteps.filter((s) => s.completed).length,
          };
        })
      );
    } finally {
      setBusyStepId(null);
    }
  }

  async function handleSaveRoutine(
    values: CreateRoutineInput,
    routineId?: string
  ) {
    const supabase = createBrowserSupabaseClient();
    const repo = createRoutineRepository(supabase);

    const res = routineId
      ? await repo.updateRoutine(userId, routineId, values)
      : await repo.createRoutine(userId, values);

    if (!res.ok) {
      return {
        ok: false,
        error: res.error.message,
        fieldErrors: res.error.fieldErrors,
      };
    }

    await refresh(selectedDate);
    return { ok: true };
  }

  async function handleToggleActive(item: RoutineWithSteps) {
    setErrorMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createRoutineRepository(supabase);
    const res = await repo.setRoutineActive(
      userId,
      item.routine.id,
      !item.routine.isActive
    );
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    await refresh(selectedDate);
  }

  async function handleDelete(item: RoutineWithSteps) {
    if (!window.confirm(`Delete routine "${item.routine.title}"?`)) return;
    setErrorMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createRoutineRepository(supabase);
    const res = await repo.deleteRoutine(userId, item.routine.id);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    setRoutines((prev) =>
      prev.filter((r) => r.routine.id !== item.routine.id)
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Daily Routines
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Build structured morning, afternoon, and evening protocols.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>New Routine</span>
        </Button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Scheduled Routines
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {scheduledRoutines.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Steps Completed
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {completedStepsToday} / {totalStepsToday}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Planned Protocol Time
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {totalMinutesToday} min
          </p>
        </Card>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
            <button
              type="button"
              disabled={loadingDate}
              onClick={() => handleDateChange(addDays(selectedDate, -1))}
              className="rounded-md p-1.5 text-foreground-secondary hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={loadingDate || selectedDate === todayStr}
              onClick={() => handleDateChange(todayStr)}
              className="px-2.5 py-1 text-xs font-medium text-foreground"
            >
              {formatDisplayDate(selectedDate, todayStr)}
            </button>
            <button
              type="button"
              disabled={loadingDate || selectedDate >= todayStr}
              onClick={() => handleDateChange(addDays(selectedDate, 1))}
              className="rounded-md p-1.5 text-foreground-secondary hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-surface-muted p-0.5">
            {(
              [
                { key: 'scheduled', label: `Scheduled (${scheduledRoutines.length})` },
                { key: 'all', label: `All (${activeRoutines.length})` },
                { key: 'paused', label: `Paused (${pausedRoutines.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === tab.key
                    ? 'bg-surface text-foreground shadow-sm'
                    : 'text-foreground-secondary hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setTimeFilter('all')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
              timeFilter === 'all'
                ? 'bg-accent-subtle text-accent'
                : 'text-foreground-secondary hover:text-foreground'
            }`}
          >
            All times
          </button>
          {ROUTINE_TIME_OF_DAY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTimeFilter(opt.value)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                timeFilter === opt.value
                  ? 'bg-accent-subtle text-accent'
                  : 'text-foreground-secondary hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}

      {visibleRoutines.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-sm font-medium text-foreground">
            No routines in this view yet.
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            Create a Morning or Evening routine to turn intentions into
            repeatable sequences.
          </p>
          <div className="mt-4">
            <Button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Create Routine</span>
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {visibleRoutines.map((item) => {
            const { routine, steps, completedCount, totalMinutes } = item;
            const pct =
              steps.length > 0
                ? Math.round((completedCount / steps.length) * 100)
                : 0;
            const timeLabel = formatRoutineTime(routine.startTime);

            return (
              <Card key={routine.id} className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-foreground">
                        {routine.title}
                      </h2>
                      <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] font-medium capitalize text-foreground-secondary">
                        {routine.timeOfDay}
                      </span>
                      {timeLabel ? (
                        <span className="inline-flex items-center gap-1 text-xs text-muted">
                          <Clock className="h-3 w-3" />
                          {timeLabel}
                        </span>
                      ) : null}
                      <span className="font-mono text-xs text-muted">
                        {totalMinutes} min
                      </span>
                    </div>
                    {routine.description ? (
                      <p className="text-xs text-foreground-secondary">
                        {routine.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(item);
                        setModalOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-muted hover:bg-surface-muted hover:text-foreground"
                      aria-label={`Edit ${routine.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      className="rounded-lg p-1.5 text-muted hover:bg-surface-muted hover:text-foreground"
                      aria-label={
                        routine.isActive
                          ? `Pause ${routine.title}`
                          : `Resume ${routine.title}`
                      }
                    >
                      {routine.isActive ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="rounded-lg p-1.5 text-muted hover:bg-danger-subtle hover:text-danger"
                      aria-label={`Delete ${routine.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-mono tabular-nums text-foreground-secondary">
                      {completedCount} / {steps.length} steps
                    </span>
                    <span className="font-mono tabular-nums text-muted">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Step Checklist */}
                <div className="divide-y divide-border rounded-xl border border-border">
                  {steps.map(({ step, completed }) => (
                    <button
                      key={step.id}
                      type="button"
                      disabled={
                        busyStepId === step.id ||
                        loadingDate ||
                        !routine.isActive
                      }
                      onClick={() =>
                        handleToggleStep(
                          item,
                          step.id,
                          completed,
                          step.habitId
                        )
                      }
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-muted/40 disabled:opacity-60"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            completed
                              ? 'border-accent bg-accent text-accent-foreground'
                              : 'border-border-strong bg-surface'
                          }`}
                        >
                          {completed ? (
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                          ) : null}
                        </span>
                        <span
                          className={`truncate text-sm ${
                            completed
                              ? 'text-foreground-secondary line-through'
                              : 'font-medium text-foreground'
                          }`}
                        >
                          {step.title}
                        </span>
                        {step.habitId ? (
                          <span
                            title="Linked to a habit"
                            className="inline-flex items-center gap-1 rounded bg-accent-subtle px-1.5 py-0.5 text-[10px] font-medium text-accent"
                          >
                            <Link2 className="h-2.5 w-2.5" />
                            Habit
                          </span>
                        ) : null}
                      </div>
                      <span className="shrink-0 font-mono text-xs tabular-nums text-muted">
                        {step.estimatedMinutes}m
                      </span>
                    </button>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <RoutineFormModal
        open={modalOpen}
        editing={editing}
        availableHabits={availableHabits}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveRoutine}
      />
    </div>
  );
}
