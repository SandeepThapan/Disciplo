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
      className={`rounded-2xl border border-border p-3.5 transition-colors sm:p-4 ${
        isCompleted ? 'bg-surface/50' : 'bg-surface'
      }`}
    >
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          {habit.habitType === 'boolean' ? (
            <button
              type="button"
              disabled={busy || habit.isArchived}
              onClick={() => onToggleBoolean(item)}
              aria-label={`Mark ${habit.title} ${isCompleted ? 'incomplete' : 'complete'}`}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:opacity-50 ${
                isCompleted
                  ? 'border-transparent text-white'
                  : 'bg-surface text-transparent hover:bg-surface-muted'
              }`}
              style={
                isCompleted
                  ? { backgroundColor: habit.color }
                  : { borderColor: habit.color }
              }
            >
              {isCompleted ? <Check className="h-5 w-5 stroke-[3]" /> : null}
            </button>
          ) : (
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(${habit.color} ${progressPct}%, rgb(var(--color-surface-muted)) 0)`,
              }}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-[11px] font-semibold tabular-nums text-foreground">
                {isCompleted ? (
                  <Check className="h-4 w-4 stroke-[3]" />
                ) : (
                  `${progressPct}%`
                )}
              </span>
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={`text-[15px] font-semibold ${
                  isCompleted
                    ? 'text-muted'
                    : 'text-foreground'
                }`}
              >
                {habit.title}
              </h3>

              <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs text-foreground-secondary">
                {categoryLabel}
              </span>

              {!isScheduledForDate && !habit.isArchived ? (
                <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted">
                  Rest day
                </span>
              ) : null}
            </div>

            {habit.description ? (
              <p className="mt-0.5 text-[13px] text-foreground-secondary">
                {habit.description}
              </p>
            ) : null}

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
              <span>{formatFrequencySummary(habit)}</span>
              <span className="inline-flex items-center gap-1 font-medium tabular-nums text-warning">
                <Flame className="h-3.5 w-3.5" />
                {streak.currentStreak}
                {habit.frequencyType === 'weekly_target' ? 'w' : 'd'} streak
              </span>
              <span className="tabular-nums">
                Best: {streak.longestStreak}
                {habit.frequencyType === 'weekly_target' ? 'w' : 'd'}
              </span>
            </div>

            {habit.habitType === 'quantitative' ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium tabular-nums text-foreground">
                  {completedValue} of {habit.targetValue} {habit.unit ?? ''}
                </span>
                {!habit.isArchived ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || completedValue <= 0}
                      onClick={() =>
                        onUpdateQuantitative(
                          item,
                          Math.max(0, completedValue - 1)
                        )
                      }
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-foreground hover:bg-surface-muted disabled:opacity-40"
                      aria-label="Decrease value"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onUpdateQuantitative(item, completedValue + 1)
                      }
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-foreground hover:bg-surface-muted disabled:opacity-40"
                      aria-label="Increase value"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    {!isCompleted ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onUpdateQuantitative(item, habit.targetValue)
                        }
                        className="h-10 rounded-full border border-border bg-surface px-4 text-[13px] font-medium text-foreground hover:bg-surface-muted disabled:opacity-40"
                      >
                        Mark done
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => onEdit(habit)}
            className="rounded-full p-2 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            aria-label={`Edit ${habit.title}`}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleArchive(habit)}
            className="rounded-full p-2 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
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
            className="rounded-full p-2 text-muted transition-colors hover:bg-danger-subtle hover:text-danger"
            aria-label={`Delete ${habit.title}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
