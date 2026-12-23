'use client';

import React, { useEffect, useState } from 'react';
import { Bell, BellRing, Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  createReminderRepository,
  formatReminderDays,
  formatReminderTime,
  type Habit,
  type Reminder,
  type Routine,
  type SaveReminderInput,
  type Task,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ReminderFormModal } from './ReminderFormModal';

export function RemindersWorkspace({
  userId,
  timezone,
  initialReminders,
  habits,
  routines,
  tasks,
}: {
  userId: string;
  timezone: string;
  initialReminders: Reminder[];
  habits: Habit[];
  routines: Routine[];
  tasks: Task[];
}) {
  const [reminders, setReminders] = useState<Reminder[]>(initialReminders);
  const [permissionState, setPermissionState] = useState<
    NotificationPermission | 'unsupported'
  >('default');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermissionState('unsupported');
      return;
    }
    setPermissionState(Notification.permission);
  }, []);

  async function requestBrowserPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setPermissionState(perm);
    if (perm === 'granted') {
      new Notification('Disciplo Reminders Active', {
        body: 'Browser alerts are enabled while Disciplo is open. Mobile push schedules sync automatically in the mobile app.',
      });
    }
  }

  async function refresh() {
    const supabase = createBrowserSupabaseClient();
    const repo = createReminderRepository(supabase);
    const res = await repo.listReminders(userId);
    if (res.ok) setReminders(res.data);
  }

  async function handleSave(values: SaveReminderInput, reminderId?: string) {
    const supabase = createBrowserSupabaseClient();
    const repo = createReminderRepository(supabase);
    const res = reminderId
      ? await repo.updateReminder(userId, reminderId, values)
      : await repo.createReminder(userId, values);

    if (!res.ok) {
      return {
        ok: false,
        error: res.error.message,
        fieldErrors: res.error.fieldErrors,
      };
    }

    await refresh();
    return { ok: true };
  }

  async function handleToggleEnabled(reminder: Reminder) {
    setBusyId(reminder.id);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createReminderRepository(supabase);
      const res = await repo.setReminderEnabled(
        userId,
        reminder.id,
        !reminder.isEnabled
      );
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setReminders((prev) =>
        prev.map((r) => (r.id === reminder.id ? res.data : r))
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(reminder: Reminder) {
    if (!window.confirm(`Delete reminder "${reminder.title}"?`)) return;
    setErrorMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createReminderRepository(supabase);
    const res = await repo.deleteReminder(userId, reminder.id);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    setReminders((prev) => prev.filter((r) => r.id !== reminder.id));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
            Custom Reminders
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Schedule recurring nudges for habits, routines, and tasks. Synced
            with local notifications on mobile.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>New Reminder</span>
        </Button>
      </div>

      {/* Browser Notification Permission Bar */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-accent-subtle p-2 text-accent">
            <BellRing className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">
              Browser Notifications:{' '}
              <span className="capitalize">{permissionState}</span>
            </p>
            <p className="text-xs text-foreground-secondary">
              Reminders created here automatically sync to your Expo mobile
              device schedule.
            </p>
          </div>
        </div>

        {permissionState === 'default' || permissionState === 'granted' ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={requestBrowserPermission}
          >
            {permissionState === 'granted'
              ? 'Send Test Alert'
              : 'Enable Browser Alerts'}
          </Button>
        ) : null}
      </Card>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}

      {reminders.length === 0 ? (
        <Card className="py-12 text-center">
          <Bell className="mx-auto h-6 w-6 text-muted" />
          <p className="mt-3 text-sm font-medium text-foreground">
            No reminders configured yet.
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            Create reminders for your morning routine, evening wind-down, or
            key daily habits.
          </p>
          <div className="mt-4">
            <Button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Create Reminder</span>
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {reminders.map((reminder) => (
            <Card
              key={reminder.id}
              className={`flex items-center justify-between gap-4 p-4 ${
                reminder.isEnabled ? '' : 'opacity-65'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-foreground">
                    <Clock className="h-3.5 w-3.5 text-accent" />
                    {formatReminderTime(reminder.reminderTime)}
                  </span>
                  <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] font-medium capitalize text-foreground-secondary">
                    {reminder.targetType}
                  </span>
                  <h3 className="truncate text-sm font-semibold text-foreground">
                    {reminder.title}
                  </h3>
                </div>

                {reminder.body ? (
                  <p className="text-xs text-foreground-secondary">
                    {reminder.body}
                  </p>
                ) : null}

                <p className="text-xs text-muted">
                  {formatReminderDays(reminder.daysOfWeek)} · {reminder.timezone}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={reminder.isEnabled}
                  disabled={busyId === reminder.id}
                  onClick={() => handleToggleEnabled(reminder)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    reminder.isEnabled ? 'bg-accent' : 'bg-surface-muted border border-border'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      reminder.isEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditing(reminder);
                    setModalOpen(true);
                  }}
                  className="rounded-lg p-1.5 text-muted hover:bg-surface-muted hover:text-foreground"
                  aria-label={`Edit ${reminder.title}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(reminder)}
                  className="rounded-lg p-1.5 text-muted hover:bg-danger-subtle hover:text-danger"
                  aria-label={`Delete ${reminder.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ReminderFormModal
        open={modalOpen}
        editing={editing}
        timezone={timezone}
        habits={habits}
        routines={routines}
        tasks={tasks}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
      />
    </div>
  );
}
