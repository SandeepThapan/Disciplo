'use client';

import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  ACTIVITY_CATEGORIES,
  addDays,
  createActivityRepository,
  DAY_LABELS,
  formatDisplayDate,
  formatMinutes,
  getDayOfWeek,
  sortActivities,
  sumActivityMinutes,
  type Activity,
  type ActivityInput,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ActivityFormModal } from './ActivityFormModal';

export function ActivityWorkspace({
  userId,
  todayStr,
  initialActivities,
  initialError,
}: {
  userId: string;
  todayStr: string;
  initialActivities: Activity[];
  initialError: string | null;
}) {
  const [weekEnd, setWeekEnd] = useState(todayStr);
  const [selected, setSelected] = useState(todayStr);
  const [activities, setActivities] = useState(initialActivities);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Activity | 'new' | null>(null);
  const latestRequest = useRef(0);

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekEnd, i - 6));
  const dayActivities = sortActivities(
    activities.filter((a) => a.activityDate === selected)
  );
  const total = sumActivityMinutes(dayActivities);

  async function moveWeek(delta: number) {
    const target = addDays(weekEnd, delta);
    const end = target > todayStr ? todayStr : target;
    const request = ++latestRequest.current;
    setWeekEnd(end);
    setSelected(end);
    setLoading(true);
    setErrorMessage(null);
    const repo = createActivityRepository(createBrowserSupabaseClient());
    const res = await repo.listActivities(userId, addDays(end, -6), end);
    if (request !== latestRequest.current) return;
    setLoading(false);
    if (res.ok) setActivities(res.data);
    else setErrorMessage(res.error.message);
  }

  async function handleSave(values: ActivityInput) {
    const id = editing && editing !== 'new' ? editing.id : undefined;
    const repo = createActivityRepository(createBrowserSupabaseClient());
    const res = await repo.saveActivity(userId, values, id);
    if (!res.ok) return res.error;
    setActivities((prev) => [...prev.filter((a) => a.id !== id), res.data]);
    return null;
  }

  async function handleDelete(activity: Activity) {
    if (!window.confirm(`Delete "${activity.title}"?`)) return;
    const repo = createActivityRepository(createBrowserSupabaseClient());
    const res = await repo.deleteActivity(userId, activity.id);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    setActivities((prev) => prev.filter((a) => a.id !== activity.id));
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
          Activity
        </h1>
        <Button onClick={() => setEditing('new')}>
          <Plus className="h-4 w-4" />
          Add activity
        </Button>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => moveWeek(-7)}
          aria-label="Earlier week"
          className="flex h-11 w-8 shrink-0 items-center justify-center rounded-xl text-foreground-secondary hover:bg-surface-muted"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="grid flex-1 grid-cols-7 gap-1 sm:gap-2">
          {days.map((day) => {
            const active = day === selected;
            const logged = activities.some((a) => a.activityDate === day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                aria-label={formatDisplayDate(day, todayStr)}
                onClick={() => setSelected(day)}
                className={`flex flex-col items-center rounded-xl py-2 transition-colors ${
                  active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-foreground-secondary hover:bg-surface-muted'
                }`}
              >
                <span className="text-xs">{DAY_LABELS[getDayOfWeek(day)]}</span>
                <span className="text-lg font-semibold tabular-nums">
                  {Number(day.slice(8))}
                </span>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${logged ? 'bg-current' : ''}`}
                />
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => moveWeek(7)}
          disabled={weekEnd === todayStr}
          aria-label="Later week"
          className="flex h-11 w-8 shrink-0 items-center justify-center rounded-xl text-foreground-secondary hover:bg-surface-muted disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}

      <Card className="p-0">
        <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-4 sm:px-5">
          <h2 className="text-base font-semibold text-foreground">
            {formatDisplayDate(selected, todayStr)}
          </h2>
          {total > 0 ? (
            <span className="text-sm tabular-nums text-foreground-secondary">
              {formatMinutes(total)} logged
            </span>
          ) : null}
        </div>
        {dayActivities.length === 0 ? (
          <p className="px-4 pb-6 pt-2 text-sm text-foreground-secondary sm:px-5">
            {loading ? 'Loading...' : 'Nothing logged for this day.'}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {dayActivities.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                <span className="w-12 shrink-0 pt-0.5 text-sm tabular-nums text-muted">
                  {a.startTime ?? '–'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-medium text-foreground">
                    {a.title}
                  </p>
                  <p className="mt-0.5 text-[13px] text-foreground-secondary">
                    {
                      ACTIVITY_CATEGORIES.find((c) => c.value === a.category)
                        ?.label
                    }
                    {a.durationMinutes
                      ? `, ${formatMinutes(a.durationMinutes)}`
                      : ''}
                  </p>
                  {a.details ? (
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground-secondary">
                      {a.details}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(a)}
                  aria-label={`Edit ${a.title}`}
                  className="rounded-full p-2 text-muted hover:bg-surface-muted hover:text-foreground"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(a)}
                  aria-label={`Delete ${a.title}`}
                  className="rounded-full p-2 text-muted hover:bg-danger-subtle hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {editing ? (
        <ActivityFormModal
          activity={editing === 'new' ? null : editing}
          date={selected}
          todayStr={todayStr}
          onClose={() => setEditing(null)}
          onSubmit={handleSave}
        />
      ) : null}
    </div>
  );
}
