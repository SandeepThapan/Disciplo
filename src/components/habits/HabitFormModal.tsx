'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  DAY_LABELS,
  HABIT_CATEGORIES,
  HABIT_COLORS,
  type CreateHabitInput,
  type Habit,
  type HabitCategory,
  type HabitFrequencyType,
  type HabitType,
} from '@consist/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface HabitFormModalProps {
  open: boolean;
  editingHabit: Habit | null;
  onClose: () => void;
  onSubmit: (
    values: CreateHabitInput,
    habitId?: string
  ) => Promise<{ ok: boolean; error?: string; fieldErrors?: Record<string, string[]> }>;
}

export function HabitFormModal({
  open,
  editingHabit,
  onClose,
  onSubmit,
}: HabitFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<HabitCategory>('general');
  const [color, setColor] = useState<string>(HABIT_COLORS[0]);
  const [habitType, setHabitType] = useState<HabitType>('boolean');
  const [targetValue, setTargetValue] = useState('1');
  const [unit, setUnit] = useState('');
  const [frequencyType, setFrequencyType] =
    useState<HabitFrequencyType>('daily');
  const [scheduledDays, setScheduledDays] = useState<number[]>([
    0, 1, 2, 3, 4, 5, 6,
  ]);
  const [weeklyTargetCount, setWeeklyTargetCount] = useState('5');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});
    if (editingHabit) {
      setTitle(editingHabit.title);
      setDescription(editingHabit.description ?? '');
      setCategory(editingHabit.category);
      setColor(editingHabit.color);
      setHabitType(editingHabit.habitType);
      setTargetValue(String(editingHabit.targetValue));
      setUnit(editingHabit.unit ?? '');
      setFrequencyType(editingHabit.frequencyType);
      setScheduledDays(editingHabit.scheduledDays);
      setWeeklyTargetCount(String(editingHabit.weeklyTargetCount));
    } else {
      setTitle('');
      setDescription('');
      setCategory('general');
      setColor(HABIT_COLORS[0]);
      setHabitType('boolean');
      setTargetValue('1');
      setUnit('');
      setFrequencyType('daily');
      setScheduledDays([0, 1, 2, 3, 4, 5, 6]);
      setWeeklyTargetCount('5');
    }
  }, [open, editingHabit]);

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

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    const payload: CreateHabitInput = {
      title: title.trim(),
      description: description.trim() || null,
      category,
      color,
      icon: 'flame',
      habitType,
      targetValue: habitType === 'boolean' ? 1 : Number(targetValue),
      unit: habitType === 'boolean' ? null : unit.trim() || null,
      frequencyType,
      scheduledDays,
      weeklyTargetCount: Number(weeklyTargetCount),
    };

    try {
      const res = await onSubmit(payload, editingHabit?.id);
      if (!res.ok) {
        setErrorMessage(res.error ?? 'Could not save habit.');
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
        aria-labelledby="habit-modal-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl animate-scale-in"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2
            id="habit-modal-title"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            {editingHabit ? 'Edit Habit' : 'New Habit'}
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

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <Input
            label="Habit Name"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Read 20 pages"
            error={fieldErrors.title?.[0]}
            required
          />

          <div className="space-y-1.5">
            <label
              htmlFor="habit-description"
              className="block text-sm font-medium text-foreground"
            >
              Description (optional)
            </label>
            <textarea
              id="habit-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Why this matters or minimum viable rule..."
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="habit-category"
                className="block text-sm font-medium text-foreground"
              >
                Category
              </label>
              <select
                id="habit-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as HabitCategory)}
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {HABIT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-foreground">
                Accent Color
              </span>
              <div className="flex h-10 items-center gap-2">
                {HABIT_COLORS.map((swatch) => {
                  const selected = color === swatch;
                  return (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setColor(swatch)}
                      aria-label={`Color ${swatch}`}
                      className={`h-7 w-7 rounded-full transition-transform ${
                        selected
                          ? 'scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-surface'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: swatch }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Tracking Type */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-foreground">
              Tracking Mode
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    value: 'boolean',
                    label: 'Check-off',
                    sub: 'Done or not done',
                  },
                  {
                    value: 'quantitative',
                    label: 'Measurable',
                    sub: 'Target value & unit',
                  },
                ] as const
              ).map((option) => {
                const active = habitType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setHabitType(option.value)}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-accent bg-accent-subtle'
                        : 'border-border bg-surface hover:bg-surface-muted'
                    }`}
                  >
                    <p className="text-sm font-medium text-foreground">
                      {option.label}
                    </p>
                    <p className="text-xs text-foreground-secondary">
                      {option.sub}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {habitType === 'quantitative' ? (
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Daily Target"
                name="targetValue"
                type="number"
                min={0.1}
                step="any"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                error={fieldErrors.targetValue?.[0]}
                required
              />
              <Input
                label="Unit"
                name="unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="pages, min, L"
                error={fieldErrors.unit?.[0]}
                required
              />
            </div>
          ) : null}

          {/* Frequency */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-foreground">
              Frequency
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'daily', label: 'Daily' },
                  { value: 'specific_days', label: 'Specific Days' },
                  { value: 'weekly_target', label: 'Weekly Goal' },
                ] as const
              ).map((opt) => {
                const active = frequencyType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFrequencyType(opt.value)}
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

          {frequencyType === 'specific_days' ? (
            <div className="space-y-1.5">
              <span className="block text-xs text-foreground-secondary">
                Select scheduled days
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
          ) : null}

          {frequencyType === 'weekly_target' ? (
            <Input
              label="Target completions per week (1–7)"
              name="weeklyTargetCount"
              type="number"
              min={1}
              max={7}
              value={weeklyTargetCount}
              onChange={(e) => setWeeklyTargetCount(e.target.value)}
              error={fieldErrors.weeklyTargetCount?.[0]}
            />
          ) : null}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingHabit ? 'Save Habit' : 'Create Habit'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
