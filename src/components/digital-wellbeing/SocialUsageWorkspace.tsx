'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  addDays,
  createSocialUsageRepository,
  formatDisplayDate,
  SOCIAL_PLATFORMS,
  summarizeUsageAgainstLimits,
  type AppUsageLimit,
  type AppUsageLog,
  type SaveUsageLimitInput,
  type SocialPlatform,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { UsageLimitModal } from './UsageLimitModal';

export function SocialUsageWorkspace({
  userId,
  todayStr,
  initialLimits,
  initialTodayLogs,
  initialWeekLogs,
}: {
  userId: string;
  todayStr: string;
  initialLimits: AppUsageLimit[];
  initialTodayLogs: AppUsageLog[];
  initialWeekLogs: AppUsageLog[];
}) {
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [limits, setLimits] = useState<AppUsageLimit[]>(initialLimits);
  const [logs, setLogs] = useState<AppUsageLog[]>(initialTodayLogs);
  const [weekLogs, setWeekLogs] = useState<AppUsageLog[]>(initialWeekLogs);

  const [quickPlatform, setQuickPlatform] = useState<SocialPlatform>('other');
  const [quickAppName, setQuickAppName] = useState('');
  const [quickMinutes, setQuickMinutes] = useState('15');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [loadingDate, setLoadingDate] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLimit, setEditingLimit] = useState<AppUsageLimit | null>(null);

  const overview = useMemo(
    () => summarizeUsageAgainstLimits(limits, logs),
    [limits, logs]
  );

  const weekDailyTotals = useMemo(() => {
    const start = addDays(todayStr, -6);
    const byDate = new Map<string, number>();
    for (let i = 0; i < 7; i++) {
      byDate.set(addDays(start, i), 0);
    }
    for (const log of weekLogs) {
      byDate.set(
        log.logDate,
        (byDate.get(log.logDate) ?? 0) + log.durationMinutes
      );
    }
    return [...byDate.entries()].map(([date, minutes]) => ({ date, minutes }));
  }, [weekLogs, todayStr]);

  const maxWeekMinutes = Math.max(
    30,
    ...weekDailyTotals.map((d) => d.minutes)
  );

  async function refreshAll(targetDate: string) {
    setLoadingDate(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createSocialUsageRepository(supabase);
      const [limRes, dayRes, weekRes] = await Promise.all([
        repo.listLimits(userId),
        repo.listLogsForDate(userId, targetDate),
        repo.listLogsForRange(userId, addDays(todayStr, -6), todayStr),
      ]);
      if (limRes.ok) setLimits(limRes.data);
      if (dayRes.ok) setLogs(dayRes.data);
      if (weekRes.ok) setWeekLogs(weekRes.data);
    } finally {
      setLoadingDate(false);
    }
  }

  async function handleDateChange(nextDate: string) {
    if (nextDate > todayStr) return;
    setSelectedDate(nextDate);
    await refreshAll(nextDate);
  }

  async function handleAdjustLimitLog(
    limit: AppUsageLimit,
    nextMinutes: number
  ) {
    setBusyKey(limit.id);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createSocialUsageRepository(supabase);
      const res = await repo.upsertUsageLog(userId, {
        limitId: limit.id,
        platform: limit.platform,
        appName: limit.displayName,
        logDate: selectedDate,
        durationMinutes: Math.max(0, Math.min(1440, nextMinutes)),
        source: 'manual',
      });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      await refreshAll(selectedDate);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleQuickLog(e: React.FormEvent) {
    e.preventDefault();
    if (!quickAppName.trim()) return;
    setBusyKey('quick');
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createSocialUsageRepository(supabase);
      const res = await repo.upsertUsageLog(userId, {
        platform: quickPlatform,
        appName: quickAppName.trim(),
        logDate: selectedDate,
        durationMinutes: Math.max(0, Number(quickMinutes) || 0),
        source: 'manual',
      });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setQuickAppName('');
      await refreshAll(selectedDate);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSaveLimit(
    values: SaveUsageLimitInput,
    limitId?: string
  ) {
    const supabase = createBrowserSupabaseClient();
    const repo = createSocialUsageRepository(supabase);
    const res = limitId
      ? await repo.updateLimit(userId, limitId, values)
      : await repo.createLimit(userId, values);

    if (!res.ok) {
      return {
        ok: false,
        error: res.error.message,
        fieldErrors: res.error.fieldErrors,
      };
    }
    await refreshAll(selectedDate);
    return { ok: true };
  }

  async function handleDeleteLimit(limit: AppUsageLimit) {
    if (!window.confirm(`Remove daily limit for "${limit.displayName}"?`)) {
      return;
    }
    const supabase = createBrowserSupabaseClient();
    const repo = createSocialUsageRepository(supabase);
    const res = await repo.deleteLimit(userId, limit.id);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    await refreshAll(selectedDate);
  }

  async function handleDeleteLog(logId: string) {
    const supabase = createBrowserSupabaseClient();
    const repo = createSocialUsageRepository(supabase);
    const res = await repo.deleteUsageLog(userId, logId);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    await refreshAll(selectedDate);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Digital Wellbeing
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Set daily social media budgets and track screen time discipline.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingLimit(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>Add App Limit</span>
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Logged Social Time
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {overview.totalUsedMinutes} min
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            {formatDisplayDate(selectedDate, todayStr)}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Daily Budget
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {overview.totalBudgetMinutes} min
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            Across {overview.limitSummaries.length} tracked apps
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Budget Status
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              overview.remainingBudgetMinutes < 0
                ? 'text-danger'
                : 'text-success'
            }`}
          >
            {overview.remainingBudgetMinutes >= 0
              ? `${overview.remainingBudgetMinutes}m left`
              : `${Math.abs(overview.remainingBudgetMinutes)}m over`}
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            {overview.limitsExceededCount} app limit(s) exceeded
          </p>
        </Card>
      </div>

      {/* Date Navigation */}
      <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
        <button
          type="button"
          disabled={loadingDate}
          onClick={() => handleDateChange(addDays(selectedDate, -1))}
          className="rounded-md p-1.5 text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
          aria-label="Previous day"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={loadingDate || selectedDate === todayStr}
          onClick={() => handleDateChange(todayStr)}
          className="px-3 py-1 text-xs font-medium text-foreground"
        >
          {formatDisplayDate(selectedDate, todayStr)}
        </button>
        <button
          type="button"
          disabled={loadingDate || selectedDate >= todayStr}
          onClick={() => handleDateChange(addDays(selectedDate, 1))}
          className="rounded-md p-1.5 text-foreground-secondary hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
          aria-label="Next day"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}

      {/* Tracked App Limits */}
      <Card>
        <CardHeader
          title="Tracked App Limits"
          description="Log minutes directly against each app's daily cap."
        />
        {overview.limitSummaries.length === 0 ? (
          <p className="text-sm text-foreground-secondary">
            No daily app limits configured yet. Click &ldquo;Add App Limit&rdquo;
            to set caps for Instagram, TikTok, YouTube, or X.
          </p>
        ) : (
          <div className="space-y-4">
            {overview.limitSummaries.map(
              ({ limit, usedMinutes, percentUsed, status }) => {
                const platformMeta = SOCIAL_PLATFORMS.find(
                  (p) => p.value === limit.platform
                );
                const barColor =
                  status === 'over'
                    ? 'bg-danger'
                    : status === 'near'
                      ? 'bg-warning'
                      : 'bg-success';

                return (
                  <div
                    key={limit.id}
                    className="rounded-xl border border-border p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{
                            backgroundColor: platformMeta?.color ?? '#6366F1',
                          }}
                        />
                        <span className="text-sm font-semibold text-foreground">
                          {limit.displayName}
                        </span>
                        {status === 'over' ? (
                          <span className="inline-flex items-center gap-1 rounded bg-danger-subtle px-2 py-0.5 text-[11px] font-medium text-danger">
                            <ShieldAlert className="h-3 w-3" />
                            Over limit
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1">
                        <span className="mr-2 font-mono text-xs font-semibold tabular-nums text-foreground">
                          {usedMinutes} / {limit.dailyLimitMinutes}m
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLimit(limit);
                            setModalOpen(true);
                          }}
                          className="rounded-md p-1 text-muted hover:bg-surface-muted hover:text-foreground"
                          aria-label={`Edit ${limit.displayName}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLimit(limit)}
                          className="rounded-md p-1 text-muted hover:bg-danger-subtle hover:text-danger"
                          aria-label={`Delete ${limit.displayName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${Math.min(100, percentUsed)}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {[5, 15, 30].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          disabled={busyKey === limit.id}
                          onClick={() =>
                            handleAdjustLimitLog(limit, usedMinutes + delta)
                          }
                          className="rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-50"
                        >
                          +{delta}m
                        </button>
                      ))}
                      {usedMinutes > 0 ? (
                        <button
                          type="button"
                          disabled={busyKey === limit.id}
                          onClick={() => handleAdjustLimitLog(limit, 0)}
                          className="rounded-md border border-border px-2.5 py-1 text-xs text-muted hover:text-foreground"
                        >
                          Reset
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </Card>

      {/* Log Unlisted App + 7-Day Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader
            title="Log Other App Usage"
            description="Record screen time for any app not in your tracked limits."
          />
          <form onSubmit={handleQuickLog} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <select
                value={quickPlatform}
                onChange={(e) =>
                  setQuickPlatform(e.target.value as SocialPlatform)
                }
                aria-label="Platform"
                className="h-10 rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              >
                {SOCIAL_PLATFORMS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                max={1440}
                value={quickMinutes}
                onChange={(e) => setQuickMinutes(e.target.value)}
                placeholder="Minutes"
                className="h-10 rounded-lg border border-border bg-surface px-3 font-mono text-sm text-foreground"
                required
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={quickAppName}
                onChange={(e) => setQuickAppName(e.target.value)}
                placeholder="App name (e.g. YouTube Shorts)"
                className="h-10 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted"
                required
              />
              <Button type="submit" loading={busyKey === 'quick'}>
                Log
              </Button>
            </div>
          </form>

          {overview.untrackedLogs.length > 0 ? (
            <div className="mt-4 divide-y divide-border border-t border-border pt-3">
              {overview.untrackedLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <span className="font-medium text-foreground">
                    {log.appName}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs tabular-nums text-foreground-secondary">
                      {log.durationMinutes}m
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteLog(log.id)}
                      className="text-muted hover:text-danger"
                      aria-label={`Delete ${log.appName} log`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader
            title="7-Day Social Screen Time"
            description="Total logged social minutes per day."
          />
          <div className="flex h-36 items-end gap-2 pt-2">
            {weekDailyTotals.map((day) => {
              const heightPct = Math.max(
                4,
                Math.round((day.minutes / maxWeekMinutes) * 100)
              );
              return (
                <div
                  key={day.date}
                  className="flex flex-1 flex-col items-center gap-1.5"
                >
                  <span className="font-mono text-[10px] tabular-nums text-muted">
                    {day.minutes}m
                  </span>
                  <div className="flex h-24 w-full items-end rounded-md bg-surface-muted/60 p-0.5">
                    <div
                      className="w-full rounded-sm bg-warning transition-all"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] tabular-nums text-muted">
                    {day.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Alert tone="info">
        Automatic OS-level telemetry (`android_usage_stats`, `ios_screen_time`,
        and `browser_extension` sources) is supported in the database schema for
        future custom native builds; manual logging and daily budget enforcement
        are active now across Web &amp; Mobile.
      </Alert>

      <UsageLimitModal
        open={modalOpen}
        editing={editingLimit}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveLimit}
      />
    </div>
  );
}
