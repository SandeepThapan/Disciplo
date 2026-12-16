'use client';

import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import {
  DAY_LABELS,
  ROUTINE_TIME_OF_DAY_OPTIONS,
  type CreateRoutineInput,
  type Habit,
  type RoutineStepInput,
  type RoutineTimeOfDay,
  type RoutineWithSteps,
} from '@consist/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface RoutineFormModalProps {
  open: boolean;
  editing: RoutineWithSteps | null;
  availableHabits: Habit[];
  onClose: () => void;
  onSubmit: (
    values: CreateRoutineInput,
    routineId?: string
  ) => Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
  }>;
}

export function RoutineFormModal({
  open,
  editing,
  availableHabits,
  onClose,
  onSubmit,
}: RoutineFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [timeOfDay, setTimeOfDay] = useState<RoutineTimeOfDay>('morning');
  const [startTime, setStartTime] = useState('');
  const [scheduledDays, setScheduledDays] = useState<number[]>([
    0, 1, 2, 3, 4, 5, 6,
  ]);
  const [steps, setSteps] = useState<RoutineStepInput[]>([
    { title: '', estimatedMinutes: 5, habitId: null },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});
    if (editing) {
      setTitle(editing.routine.title);
      setDescription(editing.routine.description ?? '');
      setTimeOfDay(editing.routine.timeOfDay);
      setStartTime(
        editing.routine.startTime ? editing.routine.startTime.slice(0, 5) : ''
      );
      setScheduledDays(editing.routine.scheduledDays);
      setSteps(
        editing.steps.length > 0
          ? editing.steps.map(({ step }) => ({
              id: step.id,
              title: step.title,
              estimatedMinutes: step.estimatedMinutes,
              habitId: step.habitId,
            }))
          : [{ title: '', estimatedMinutes: 5, habitId: null }]
      );
    } else {
      setTitle('');
      setDescription('');
      setTimeOfDay('morning');
      setStartTime('06:30');
      setScheduledDays([0, 1, 2, 3, 4, 5, 6]);
      setSteps([{ title: '', estimatedMinutes: 5, habitId: null }]);
    }
  }, [open, editing]);

  if (!open) return null;

  function toggleDay(day: number) {
    setScheduledDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  }

  function updateStep(index: number, patch: Partial<RoutineStepInput>) {
    setSteps((prev) =>
      prev.map((step, i) => (i === index ? { ...step, ...patch } : step))
    );
  }

  function moveStep(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const current = next[index]!;
      next[index] = next[target]!;
      next[target] = current;
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const res = await onSubmit(
        {
          title: title.trim(),
          description: description.trim() || null,
          timeOfDay,
          startTime: startTime.trim() || null,
          scheduledDays,
          steps: steps.map((s) => ({
            id: s.id,
            title: s.title.trim(),
            estimatedMinutes: Number(s.estimatedMinutes) || 5,
            habitId: s.habitId || null,
          })),
        },
        editing?.routine.id
      );

      if (!res.ok) {
        setErrorMessage(res.error ?? 'Could not save routine.');
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        return;
      }

      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl animate-scale-in"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {editing ? 'Edit Routine' : 'New Routine'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMessage ? (
          <Alert tone="error" className="mb-4">
            {errorMessage}
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <Input
            label="Routine Name"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Morning Protocol"
            error={fieldErrors.title?.[0]}
            required
          />

          <Input
            label="Description (optional)"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="High-focus start to the day without distractions."
            error={fieldErrors.description?.[0]}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-foreground">
                Time of Day
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {ROUTINE_TIME_OF_DAY_OPTIONS.map((opt) => {
                  const active = timeOfDay === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTimeOfDay(opt.value)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-accent bg-accent-subtle text-accent'
                          : 'border-border bg-surface text-foreground-secondary hover:text-foreground'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Input
              label="Start Time (optional)"
              name="startTime"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              error={fieldErrors.startTime?.[0]}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">
              Scheduled Days
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DAY_LABELS.map((label, idx) => {
                const active = scheduledDays.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-accent bg-accent text-accent-foreground'
                        : 'border-border bg-surface text-foreground-secondary hover:text-foreground'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Steps Builder */}
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Routine Steps
                </h3>
                <p className="text-xs text-foreground-secondary">
                  Optionally link a step to a boolean habit to auto-complete it
                  when checked off.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setSteps((prev) => [
                    ...prev,
                    { title: '', estimatedMinutes: 5, habitId: null },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Step</span>
              </Button>
            </div>

            <div className="space-y-2.5">
              {steps.map((step, index) => (
                <div
                  key={step.id ?? `new-${index}`}
                  className="rounded-xl border border-border bg-surface-muted/40 p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 text-center font-mono text-xs text-muted">
                      {index + 1}
                    </span>
                    <input
                      type="text"
                      value={step.title}
                      onChange={(e) =>
                        updateStep(index, { title: e.target.value })
                      }
                      placeholder="Hydrate + 10 min sunlight"
                      required
                      className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    />
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={step.estimatedMinutes}
                      onChange={(e) =>
                        updateStep(index, {
                          estimatedMinutes: Number(e.target.value) || 1,
                        })
                      }
                      aria-label="Estimated minutes"
                      className="h-9 w-20 rounded-lg border border-border bg-surface px-2.5 text-center font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    />
                    <span className="text-xs text-muted">min</span>

                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveStep(index, -1)}
                      className="rounded-md p-1 text-muted hover:bg-surface-muted disabled:opacity-30"
                      aria-label="Move step up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === steps.length - 1}
                      onClick={() => moveStep(index, 1)}
                      className="rounded-md p-1 text-muted hover:bg-surface-muted disabled:opacity-30"
                      aria-label="Move step down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={steps.length <= 1}
                      onClick={() =>
                        setSteps((prev) => prev.filter((_, i) => i !== index))
                      }
                      className="rounded-md p-1 text-muted hover:text-danger disabled:opacity-30"
                      aria-label="Remove step"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {availableHabits.length > 0 ? (
                    <div className="pl-7">
                      <select
                        value={step.habitId ?? ''}
                        onChange={(e) =>
                          updateStep(index, {
                            habitId: e.target.value || null,
                          })
                        }
                        className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <option value="">No linked habit</option>
                        {availableHabits.map((h) => (
                          <option key={h.id} value={h.id}>
                            Link habit: {h.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editing ? 'Save Routine' : 'Create Routine'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
