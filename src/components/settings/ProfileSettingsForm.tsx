'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  COMMON_TIMEZONES,
  createProfileRepository,
  type Profile,
} from '@consist/shared';
import type { ThemePreference } from '@consist/design-tokens';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/providers/ThemeProvider';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function ProfileSettingsForm({
  userId,
  userEmail,
  initialProfile,
}: {
  userId: string;
  userEmail: string;
  initialProfile: Profile | null;
}) {
  const router = useRouter();
  const { preference, setPreference } = useTheme();

  const [fullName, setFullName] = useState(initialProfile?.fullName ?? '');
  const [username, setUsername] = useState(initialProfile?.username ?? '');
  const [timezone, setTimezone] = useState(initialProfile?.timezone ?? 'UTC');
  const [dayStartHour, setDayStartHour] = useState(
    String(initialProfile?.dayStartHour ?? 0)
  );
  const [dailyFocusGoalMinutes, setDailyFocusGoalMinutes] = useState(
    String(initialProfile?.dailyFocusGoalMinutes ?? 120)
  );
  const [themePreference, setThemePreference] = useState<ThemePreference>(
    initialProfile?.themePreference ?? preference
  );

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});

    try {
      const supabase = createBrowserSupabaseClient();
      const profileRepo = createProfileRepository(supabase);

      const result = await profileRepo.updateProfile(userId, {
        fullName: fullName.trim() || null,
        username: username.trim() || null,
        timezone,
        dayStartHour: Number(dayStartHour),
        dailyFocusGoalMinutes: Number(dailyFocusGoalMinutes),
        themePreference,
      });

      if (!result.ok) {
        setErrorMessage(result.error.message);
        if (result.error.fieldErrors) {
          setFieldErrors(result.error.fieldErrors);
        }
        return;
      }

      setPreference(result.data.themePreference);
      setSuccessMessage('Profile preferences saved.');
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save profile.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Profile &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-foreground-secondary">
          Manage your personal identity, timezone, and daily discipline targets.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Personal Profile"
          description="Your display details and timezone used for streak & routine boundaries."
        />

        {errorMessage ? (
          <Alert tone="error" className="mb-5">
            {errorMessage}
          </Alert>
        ) : null}

        {successMessage ? (
          <Alert tone="success" className="mb-5">
            {successMessage}
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Email"
              name="email"
              value={userEmail}
              disabled
              hint="Managed through Supabase Auth."
            />

            <Input
              label="Full Name"
              name="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Mercer"
              error={fieldErrors.fullName?.[0]}
            />

            <Input
              label="Username"
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="alex_mercer"
              hint="Letters, numbers, and underscores only."
              error={fieldErrors.username?.[0]}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="timezone"
                className="block text-sm font-medium text-foreground"
              >
                Timezone
              </label>
              <select
                id="timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {!COMMON_TIMEZONES.includes(
                  timezone as (typeof COMMON_TIMEZONES)[number]
                ) ? (
                  <option value={timezone}>{timezone}</option>
                ) : null}
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
              {fieldErrors.timezone?.[0] ? (
                <p className="text-xs text-danger">{fieldErrors.timezone[0]}</p>
              ) : null}
            </div>

            <Input
              label="Day Start Hour (0–12)"
              name="dayStartHour"
              type="number"
              min={0}
              max={12}
              value={dayStartHour}
              onChange={(e) => setDayStartHour(e.target.value)}
              hint="Hour when your logical day resets (e.g. 4 for 4:00 AM)."
              error={fieldErrors.dayStartHour?.[0]}
            />

            <Input
              label="Daily Focus Goal (minutes)"
              name="dailyFocusGoalMinutes"
              type="number"
              min={15}
              max={720}
              step={15}
              value={dailyFocusGoalMinutes}
              onChange={(e) => setDailyFocusGoalMinutes(e.target.value)}
              hint="Target deep work minutes per day (15–720)."
              error={fieldErrors.dailyFocusGoalMinutes?.[0]}
            />
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Appearance</p>
              <p className="text-xs text-foreground-secondary">
                Choose Light, Dark, or follow your OS setting.
              </p>
            </div>
            <ThemeToggle
              onSelect={(next) => {
                setThemePreference(next);
              }}
            />
          </div>

          <div className="flex justify-end border-t border-border pt-5">
            <Button type="submit" loading={saving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
