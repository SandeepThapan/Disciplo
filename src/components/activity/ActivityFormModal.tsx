'use client';

import React, { useState } from 'react';
import {
  ACTIVITY_CATEGORIES,
  type Activity,
  type ActivityCategory,
  type ActivityInput,
  type AppError,
} from '@consist/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';

/** Mount only while open, so the fields always start from `activity`. */
export function ActivityFormModal({
  activity,
  date,
  todayStr,
  onClose,
  onSubmit,
}: {
  activity: Activity | null;
  date: string;
  todayStr: string;
  onClose: () => void;
  onSubmit: (values: ActivityInput) => Promise<AppError | null>;
}) {
  const [title, setTitle] = useState(activity?.title ?? '');
  const [category, setCategory] = useState<ActivityCategory>(
    activity?.category ?? 'other'
  );
  const [activityDate, setActivityDate] = useState(
    activity?.activityDate ?? date
  );
  const [startTime, setStartTime] = useState(activity?.startTime ?? '');
  const [duration, setDuration] = useState(
    activity?.durationMinutes ? String(activity.durationMinutes) : ''
  );
  const [details, setDetails] = useState(activity?.details ?? '');
  const [error, setError] = useState<AppError | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const failure = await onSubmit({
        title,
        category,
        activityDate,
        startTime: startTime || null,
        durationMinutes: duration ? Number(duration) : null,
        details: details || null,
      });
      if (failure) setError(failure);
      else onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={activity ? 'Edit activity' : 'Add activity'}
      onClose={onClose}
    >
      {error && !error.fieldErrors ? (
        <Alert tone="error" className="mb-4">
          {error.message}
        </Alert>
      ) : null}
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="What did you do?"
          name="title"
          value={title}
          maxLength={160}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Evening walk"
          error={error?.fieldErrors?.title?.[0]}
          required
        />
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-foreground">
            Category
          </legend>
          <div className="flex flex-wrap gap-2">
            {ACTIVITY_CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={category === c.value}
                onClick={() => setCategory(c.value)}
                className={`h-9 rounded-full border px-3.5 text-[13px] font-medium transition-colors ${
                  category === c.value
                    ? 'border-accent bg-accent text-accent-foreground'
                    : 'border-border bg-surface text-foreground-secondary hover:border-border-strong'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>
        <Input
          label="Date"
          name="activityDate"
          type="date"
          max={todayStr}
          value={activityDate}
          onChange={(e) => setActivityDate(e.target.value)}
          error={error?.fieldErrors?.activityDate?.[0]}
          required
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Time (optional)"
            name="startTime"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            error={error?.fieldErrors?.startTime?.[0]}
          />
          <Input
            label="Minutes (optional)"
            name="durationMinutes"
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            error={error?.fieldErrors?.durationMinutes?.[0]}
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="activity-details"
            className="block text-sm font-medium text-foreground"
          >
            Details (optional)
          </label>
          <textarea
            id="activity-details"
            rows={3}
            maxLength={1000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
