'use client';

import React from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Flame,
  Minus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  formatFrequencySummary,
  HABIT_CATEGORIES,
  type Habit,
  type HabitWithStatus,
} from '@consist/shared';

interface HabitCardProps {
  item: HabitWithStatus;
  busy: boolean;
  onToggleBoolean: (item: HabitWithStatus) => void;
  onUpdateQuantitative: (item: HabitWithStatus, nextValue: number) => void;
  onEdit: (habit: Habit) => void;
  onToggleArchive: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}

export function HabitCard({
  item,
  busy,
  onToggleBoolean,
  onUpdateQuantitative,
  onEdit,
  onToggleArchive,
  onDelete,
}: HabitCardProps) {
  const { habit, log, streak, isScheduledForDate } = item;
  const completedValue = log?.completedValue ?? 0;
  const isCompleted = log?.isCompleted ?? false;
  const categoryLabel =
    HABIT_CATEGORIES.find((c) => c.value === habit.category)?.label ??
    habit.category;

  const progressPct =
    habit.habitType === 'quantitative'
      ? Math.min(100, Math.round((completedValue / habit.targetValue) * 100))
      : isCompleted
        ? 100
        : 0;

  return (
    <div
      className={`group relative rounded-xl border bg-surface p-4 transition-colors ${
        isCompleted ? 'border-success/40 bg-success-subtle/20' : 'border-border'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          {habit.habitType === 'boolean' ? (
            <button
              type="button"
              disabled={busy || habit.isArchived}
              onClick={() => onToggleBoolean(item)}
              aria-label={`Mark ${habit.title} ${isCompleted ? 'incomplete' : 'complete'}`}
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-50 ${
                isCompleted
                  ? 'border-transparent text-white'
                  : 'border-border-strong bg-surface hover:border-accent'
              }`}
              style={isCompleted ? { backgroundColor: habit.color } : undefined}
            >
              {isCompleted ? <Check className="h-4 w-4 stroke-[2.5]" /> : null}
            </button>
          ) : (
            <span
              className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: habit.color }}
            />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={`text-sm font-semibold ${
                  isCompleted
                    ? 'text-foreground line-through decoration-muted/60'
                    : 'text-foreground'
                }`}
              >
                {habit.title}
              </h3>

              <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-foreground-secondary">
                {categoryLabel}
              </span>

              {!isScheduledForDate && !habit.isArchived ? (
                <span className="rounded-md border border-border px-2 py-0.5 text-[11px] text-muted">
                  Rest day
                </span>
              ) : null}
            </div>

            {habit.description ? (
              <p className="mt-1 text-xs text-foreground-secondary">
                {habit.description}
              </p>
            ) : null}

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
              <span>{formatFrequencySummary(habit)}</span>
              <span className="inline-flex items-center gap-1 font-mono font-medium tabular-nums text-warning">
                <Flame className="h-3.5 w-3.5" />
                {streak.currentStreak}
                {habit.frequencyType === 'weekly_target' ? 'w' : 'd'} streak
              </span>
              <span className="font-mono tabular-nums">
                Best: {streak.longestStreak}
                {habit.frequencyType === 'weekly_target' ? 'w' : 'd'}
              </span>
            </div>

            {habit.habitType === 'quantitative' ? (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-medium tabular-nums text-foreground">
                    {completedValue} / {habit.targetValue}{' '}
                    {habit.unit ?? ''}
                  </span>
                  <span className="font-mono tabular-nums text-muted">
                    {progressPct}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${progressPct}%`,
                      backgroundColor: habit.color,
                    }}
                  />
                </div>
                {!habit.isArchived ? (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy || completedValue <= 0}
                      onClick={() =>
                        onUpdateQuantitative(
                          item,
                          Math.max(0, completedValue - 1)
                        )
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-foreground hover:bg-surface-muted disabled:opacity-40"
                      aria-label="Decrease value"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onUpdateQuantitative(item, completedValue + 1)
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-foreground hover:bg-surface-muted disabled:opacity-40"
                      aria-label="Increase value"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    {!isCompleted ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onUpdateQuantitative(item, habit.targetValue)
                        }
                        className="ml-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-40"
                      >
                        Complete ({habit.targetValue})
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(habit)}
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            aria-label={`Edit ${habit.title}`}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleArchive(habit)}
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            aria-label={
              habit.isArchived
                ? `Unarchive ${habit.title}`
                : `Archive ${habit.title}`
            }
          >
            {habit.isArchived ? (
              <ArchiveRestore className="h-4 w-4" />
            ) : (
              <Archive className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onDelete(habit)}
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-danger-subtle hover:text-danger"
            aria-label={`Delete ${habit.title}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
