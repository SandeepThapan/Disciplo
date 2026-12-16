'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  DAY_LABELS,
  REMINDER_TARGET_TYPES,
  type Habit,
  type Reminder,
  type ReminderTargetType,
  type Routine,
  type SaveReminderInput,
  type Task,
} from '@consist/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface ReminderFormModalProps {
  open: boolean;
  editing: Reminder | null;
  timezone: string;
  habits: Habit[];
  routines: Routine[];
  tasks: Task[];
  onClose: () => void;
  onSubmit: (
    values: SaveReminderInput,
    reminderId?: string
  ) => Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
  }>;
}

export function ReminderFormModal({
  open,
  editing,
  timezone,
  habits,
  routines,
  tasks,
  onClose,
  onSubmit,
}: ReminderFormModalProps) {
  const [targetType, setTargetType] = useState<ReminderTargetType>('general');
  const [targetId, setTargetId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [reminderTime, setReminderTime] = useState('08:00');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});
    if (editing) {
      setTargetType(editing.targetType);
      setTargetId(editing.targetId ?? '');
      setTitle(editing.title);
      setBody(editing.body ?? '');
      setReminderTime(editing.reminderTime.slice(0, 5));
      setDaysOfWeek(editing.daysOfWeek);
    } else {
      setTargetType('general');
      setTargetId('');
      setTitle('');
      setBody('');
      setReminderTime('08:00');
      setDaysOfWeek([0, 1, 2, 3, 4, 5, 6]);
    }
  }, [open, editing]);

  if (!open) return null;

  function toggleDay(day: number) {
    setDaysOfWeek((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  }

  const targetOptions =
    targetType === 'habit'
      ? habits.map((h) => ({ id: h.id, label: h.title }))
      : targetType === 'routine'
        ? routines.map((r) => ({ id: r.id, label: r.title }))
        : targetType === 'task'
          ? tasks.map((t) => ({ id: t.id, label: t.title }))
          : [];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});
    try {
      const res = await onSubmit(
        {
          targetType,
          targetId: targetType === 'general' ? null : targetId || null,
          title: title.trim(),
          body: body.trim() || null,
          reminderTime,
          daysOfWeek,
          isEnabled: editing?.isEnabled ?? true,
          timezone,
        },
        editing?.id
      );

      if (!res.ok) {
        setErrorMessage(res.error ?? 'Could not save reminder.');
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
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl animate-scale-in"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {editing ? 'Edit Reminder' : 'New Reminder'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">
              Link To
            </span>
            <div className="grid grid-cols-4 gap-2">
              {REMINDER_TARGET_TYPES.map((opt) => {
                const active = targetType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setTargetType(opt.value);
                      setTargetId('');
                    }}
                    className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors ${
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

          {targetType !== 'general' ? (
            <div className="space-y-1.5">
              <label
                htmlFor="reminder-target"
                className="block text-sm font-medium text-foreground capitalize"
              >
                Select {targetType}
              </label>
              <select
                id="reminder-target"
                value={targetId}
                onChange={(e) => {
                  const chosenId = e.target.value;
                  setTargetId(chosenId);
                  const found = targetOptions.find((o) => o.id === chosenId);
                  if (found && !title.trim()) {
                    setTitle(found.label);
                  }
                }}
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground"
                required
              >
                <option value="">Choose a {targetType}...</option>
                {targetOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldErrors.targetId?.[0] ? (
                <p className="text-xs text-danger">{fieldErrors.targetId[0]}</p>
              ) : null}
            </div>
          ) : null}

          <Input
            label="Notification Title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Morning Protocol Check-in"
            error={fieldErrors.title?.[0]}
            required
          />

          <Input
            label="Message (optional)"
            name="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Stay consistent—complete your morning blocks."
            error={fieldErrors.body?.[0]}
          />

          <Input
            label="Reminder Time"
            name="reminderTime"
            type="time"
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
            error={fieldErrors.reminderTime?.[0]}
            required
          />

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">
              Repeat Days
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DAY_LABELS.map((label, idx) => {
                const active = daysOfWeek.includes(idx);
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

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editing ? 'Save Reminder' : 'Create Reminder'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
