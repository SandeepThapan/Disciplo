'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
} from 'lucide-react';
import {
  addDays,
  createHabitRepository,
  formatDisplayDate,
  type CreateHabitInput,
  type Habit,
  type HabitWithStatus,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { HabitCard } from './HabitCard';
import { HabitFormModal } from './HabitFormModal';

type FilterTab = 'due' | 'all' | 'archived';

interface HabitsWorkspaceProps {
  userId: string;
  todayStr: string;
  initialItems: HabitWithStatus[];
}

export function HabitsWorkspace({
  userId,
  todayStr,
  initialItems,
}: HabitsWorkspaceProps) {
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [items, setItems] = useState<HabitWithStatus[]>(initialItems);
  const [filter, setFilter] = useState<FilterTab>('due');
  const [busyHabitId, setBusyHabitId] = useState<string | null>(null);
  const [loadingDate, setLoadingDate] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  async function refreshForDate(nextDate: string) {
    setLoadingDate(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createHabitRepository(supabase);
      const res = await repo.listHabitsWithStatus(userId, nextDate, {
        includeArchived: true,
      });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setItems(res.data);
    } finally {
      setLoadingDate(false);
    }
  }

  async function handleDateChange(nextDate: string) {
    if (nextDate > todayStr) return;
    setSelectedDate(nextDate);
    await refreshForDate(nextDate);
  }

  const activeItems = useMemo(
    () => items.filter((item) => !item.habit.isArchived),
    [items]
  );

  const dueItems = useMemo(
    () => activeItems.filter((item) => item.isScheduledForDate),
    [activeItems]
  );

  const archivedItems = useMemo(
    () => items.filter((item) => item.habit.isArchived),
    [items]
  );

  const visibleItems = useMemo(() => {
    if (filter === 'due') return dueItems;
    if (filter === 'archived') return archivedItems;
    return activeItems;
  }, [filter, dueItems, activeItems, archivedItems]);

  const completedDueCount = useMemo(
    () => dueItems.filter((item) => item.log?.isCompleted).length,
    [dueItems]
  );

  const completionPct =
    dueItems.length > 0
      ? Math.round((completedDueCount / dueItems.length) * 100)
      : 0;

  const topStreak = useMemo(
    () =>
      activeItems.reduce(
        (max, item) => Math.max(max, item.streak.currentStreak),
        0
      ),
    [activeItems]
  );

  async function handleToggleBoolean(item: HabitWithStatus) {
    const currentlyCompleted = item.log?.isCompleted ?? false;
    const nextCompleted = !currentlyCompleted;
    const nextValue = nextCompleted ? 1 : 0;

    setBusyHabitId(item.habit.id);
    setErrorMessage(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createHabitRepository(supabase);
      const res = await repo.upsertHabitLog(userId, {
        habitId: item.habit.id,
        logDate: selectedDate,
        completedValue: nextValue,
        isCompleted: nextCompleted,
      });

      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }

      setItems((prev) =>
        prev.map((entry) =>
          entry.habit.id === item.habit.id
            ? { ...entry, log: res.data.log, streak: res.data.streak }
            : entry
        )
      );
    } finally {
      setBusyHabitId(null);
    }
  }

  async function handleUpdateQuantitative(
    item: HabitWithStatus,
    nextValue: number
  ) {
    const safeValue = Math.max(0, Number(nextValue.toFixed(2)));
    const isCompleted = safeValue >= item.habit.targetValue;

    setBusyHabitId(item.habit.id);
    setErrorMessage(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createHabitRepository(supabase);
      const res = await repo.upsertHabitLog(userId, {
        habitId: item.habit.id,
        logDate: selectedDate,
        completedValue: safeValue,
        isCompleted,
      });

      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }

      setItems((prev) =>
        prev.map((entry) =>
          entry.habit.id === item.habit.id
            ? { ...entry, log: res.data.log, streak: res.data.streak }
            : entry
        )
      );
    } finally {
      setBusyHabitId(null);
    }
  }

  async function handleModalSubmit(
    values: CreateHabitInput,
    habitId?: string
  ): Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
  }> {
    const supabase = createBrowserSupabaseClient();
    const repo = createHabitRepository(supabase);

    const res = habitId
      ? await repo.updateHabit(userId, habitId, values)
      : await repo.createHabit(userId, values);

    if (!res.ok) {
      return {
        ok: false,
        error: res.error.message,
        fieldErrors: res.error.fieldErrors,
      };
    }

    await refreshForDate(selectedDate);
    return { ok: true };
  }

  async function handleToggleArchive(habit: Habit) {
    setErrorMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createHabitRepository(supabase);
    const res = await repo.setHabitArchived(
      userId,
      habit.id,
      !habit.isArchived
    );
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    await refreshForDate(selectedDate);
  }

  async function handleDelete(habit: Habit) {
    if (!window.confirm(`Delete "${habit.title}" and all its logs?`)) {
      return;
    }
    setErrorMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createHabitRepository(supabase);
    const res = await repo.deleteHabit(userId, habit.id);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((item) => item.habit.id !== habit.id));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Habits
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Build daily consistency with measurable check-ins and automatic
            streak tracking.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingHabit(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>New Habit</span>
        </Button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Completed ({selectedDate === todayStr ? 'Today' : selectedDate})
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {completedDueCount} / {dueItems.length}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Completion Rate
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {completionPct}%
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Top Active Streak
          </p>
          <p className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-2xl font-semibold tabular-nums text-warning">
            <Flame className="h-5 w-5" />
            {topStreak}
          </p>
        </Card>
      </div>

      {/* Date Navigation & Filter Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
              { key: 'due', label: `Scheduled (${dueItems.length})` },
              { key: 'all', label: `All Active (${activeItems.length})` },
              { key: 'archived', label: `Archived (${archivedItems.length})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-surface text-foreground shadow-sm'
                    : 'text-foreground-secondary hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}

      {visibleItems.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-sm font-medium text-foreground">
            {filter === 'archived'
              ? 'No archived habits.'
              : 'No habits scheduled here yet.'}
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            {filter === 'archived'
              ? 'Archived habits appear here when you pause them.'
              : 'Create your first daily habit to start building momentum.'}
          </p>
          {filter !== 'archived' ? (
            <div className="mt-4">
              <Button
                onClick={() => {
                  setEditingHabit(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Create Habit</span>
              </Button>
            </div>
          ) : null}
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => (
            <HabitCard
              key={item.habit.id}
              item={item}
              busy={busyHabitId === item.habit.id || loadingDate}
              onToggleBoolean={handleToggleBoolean}
              onUpdateQuantitative={handleUpdateQuantitative}
              onEdit={(habit) => {
                setEditingHabit(habit);
                setModalOpen(true);
              }}
              onToggleArchive={handleToggleArchive}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <HabitFormModal
        open={modalOpen}
        editingHabit={editingHabit}
        onClose={() => setModalOpen(false)}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
}
