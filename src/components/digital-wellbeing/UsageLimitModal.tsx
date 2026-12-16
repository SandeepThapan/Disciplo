'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  SOCIAL_PLATFORMS,
  type AppUsageLimit,
  type SaveUsageLimitInput,
  type SocialPlatform,
} from '@consist/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface UsageLimitModalProps {
  open: boolean;
  editing: AppUsageLimit | null;
  onClose: () => void;
  onSubmit: (
    values: SaveUsageLimitInput,
    limitId?: string
  ) => Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
  }>;
}

export function UsageLimitModal({
  open,
  editing,
  onClose,
  onSubmit,
}: UsageLimitModalProps) {
  const [platform, setPlatform] = useState<SocialPlatform>('instagram');
  const [displayName, setDisplayName] = useState('Instagram');
  const [dailyLimitMinutes, setDailyLimitMinutes] = useState('30');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});
    if (editing) {
      setPlatform(editing.platform);
      setDisplayName(editing.displayName);
      setDailyLimitMinutes(String(editing.dailyLimitMinutes));
    } else {
      setPlatform('instagram');
      setDisplayName('Instagram');
      setDailyLimitMinutes('30');
    }
  }, [open, editing]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});
    try {
      const res = await onSubmit(
        {
          platform,
          displayName: displayName.trim(),
          dailyLimitMinutes: Number(dailyLimitMinutes) || 30,
          isActive: editing?.isActive ?? true,
        },
        editing?.id
      );

      if (!res.ok) {
        setErrorMessage(res.error ?? 'Could not save app limit.');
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
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl animate-scale-in"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {editing ? 'Edit App Limit' : 'New Daily App Limit'}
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
            <label
              htmlFor="usage-platform"
              className="block text-sm font-medium text-foreground"
            >
              Platform
            </label>
            <select
              id="usage-platform"
              value={platform}
              onChange={(e) => {
                const next = e.target.value as SocialPlatform;
                setPlatform(next);
                const found = SOCIAL_PLATFORMS.find((p) => p.value === next);
                if (found && !editing) {
                  setDisplayName(found.label);
                }
              }}
              className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground"
            >
              {SOCIAL_PLATFORMS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="App Display Name"
            name="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Instagram"
            error={fieldErrors.displayName?.[0]}
            required
          />

          <Input
            label="Daily Limit (minutes)"
            name="dailyLimitMinutes"
            type="number"
            min={5}
            max={600}
            value={dailyLimitMinutes}
            onChange={(e) => setDailyLimitMinutes(e.target.value)}
            hint="Allowed range: 5 to 600 minutes per day."
            error={fieldErrors.dailyLimitMinutes?.[0]}
            required
          />

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editing ? 'Save Limit' : 'Add Limit'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
