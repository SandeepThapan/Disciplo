'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  TASK_PRIORITIES,
  type CreateTaskInput,
  type Routine,
  type Task,
  type TaskPriority,
} from '@consist/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface TaskFormModalProps {
  open: boolean;
  editingTask: Task | null;
  todayStr: string;
  routines: Routine[];
  onClose: () => void;
  onSubmit: (
    values: CreateTaskInput,
    taskId?: string
  ) => Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
  }>;
}

export function TaskFormModal({
  open,
  editingTask,
  todayStr,
  routines,
  onClose,
  onSubmit,
}: TaskFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(todayStr);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [routineId, setRoutineId] = useState<string>('');
  const [estimatedPomodoros, setEstimatedPomodoros] = useState('1');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description ?? '');
      setDueDate(editingTask.dueDate ?? '');
      setPriority(editingTask.priority);
      setRoutineId(editingTask.routineId ?? '');
      setEstimatedPomodoros(String(editingTask.estimatedPomodoros));
    } else {
      setTitle('');
      setDescription('');
      setDueDate(todayStr);
      setPriority('medium');
      setRoutineId('');
      setEstimatedPomodoros('1');
    }
  }, [open, editingTask, todayStr]);

  if (!open) return null;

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
          dueDate: dueDate.trim() || null,
          priority,
          status: editingTask?.status ?? 'pending',
          routineId: routineId || null,
          estimatedPomodoros: Number(estimatedPomodoros) || 1,
        },
        editingTask?.id
      );

      if (!res.ok) {
        setErrorMessage(res.error ?? 'Could not save task.');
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
            {editingTask ? 'Edit Task' : 'New Task'}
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
          <Input
            label="Task Title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ship Phase 3 deployment checklist"
            error={fieldErrors.title?.[0]}
            required
          />

          <div className="space-y-1.5">
            <label
              htmlFor="task-description"
              className="block text-sm font-medium text-foreground"
            >
              Notes (optional)
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Acceptance criteria, links, or context..."
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Due Date"
              name="dueDate"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              error={fieldErrors.dueDate?.[0]}
            />

            <Input
              label="Estimated Focus Blocks"
              name="estimatedPomodoros"
              type="number"
              min={1}
              max={20}
              value={estimatedPomodoros}
              onChange={(e) => setEstimatedPomodoros(e.target.value)}
              error={fieldErrors.estimatedPomodoros?.[0]}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">
              Priority
            </span>
            <div className="grid grid-cols-4 gap-2">
              {TASK_PRIORITIES.map((opt) => {
                const active = priority === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPriority(opt.value)}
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

          {routines.length > 0 ? (
            <div className="space-y-1.5">
              <label
                htmlFor="task-routine"
                className="block text-sm font-medium text-foreground"
              >
                Assign to Routine (optional)
              </label>
              <select
                id="task-routine"
                value={routineId}
                onChange={(e) => setRoutineId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <option value="">Standalone task</option>
                {routines.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingTask ? 'Save Task' : 'Create Task'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
