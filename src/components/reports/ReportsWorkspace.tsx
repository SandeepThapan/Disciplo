'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
} from 'lucide-react';
import {
  buildReportCsv,
  createAnalyticsRepository,
  getPeriodDateRange,
  stepPeriodAnchor,
  type DailyAnalyticsPoint,
  type PeriodAnalyticsReport,
  type ReportPeriod,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function getHeatmapCellClass(score: number): string {
  if (score <= 0) return 'bg-surface-muted';
  if (score < 40) return 'bg-accent/25';
  if (score < 70) return 'bg-accent/55';
  if (score < 90) return 'bg-accent/80';
  return 'bg-accent';
}

export function ReportsWorkspace({
  todayStr,
  initialPeriod,
  initialReport,
  heatmapDays,
}: {
  todayStr: string;
  initialPeriod: ReportPeriod;
  initialReport: PeriodAnalyticsReport | null;
  heatmapDays: DailyAnalyticsPoint[];
}) {
  const [period, setPeriod] = useState<ReportPeriod>(initialPeriod);
  const [anchorDate, setAnchorDate] = useState(todayStr);
  const [report, setReport] = useState<PeriodAnalyticsReport | null>(
    initialReport
  );
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function fetchReport(nextPeriod: ReportPeriod, nextAnchor: string) {
    setLoading(true);
    setErrorMessage(null);
    try {
      const { startDate, endDate } = getPeriodDateRange(nextPeriod, nextAnchor);
      const supabase = createBrowserSupabaseClient();
      const repo = createAnalyticsRepository(supabase);
      const res = await repo.getPeriodAnalytics(startDate, endDate);
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setReport(res.data);
    } finally {
      setLoading(false);
    }
  }

  async function handlePeriodChange(nextPeriod: ReportPeriod) {
    setPeriod(nextPeriod);
    await fetchReport(nextPeriod, anchorDate);
  }

  async function handleStepAnchor(direction: -1 | 1) {
    const candidate = stepPeriodAnchor(period, anchorDate, direction);
    const nextAnchor = candidate > todayStr ? todayStr : candidate;
    if (nextAnchor === anchorDate && direction === 1) return;
    setAnchorDate(nextAnchor);
    await fetchReport(period, nextAnchor);
  }

  const maxCategoryCount = useMemo(() => {
    if (!report || report.categoryBreakdown.length === 0) return 1;
    return Math.max(
      1,
      ...report.categoryBreakdown.map((c) => c.completedCount)
    );
  }, [report]);

  const heatmapWeeks = useMemo(() => {
    const weeks: DailyAnalyticsPoint[][] = [];
    for (let i = 0; i < heatmapDays.length; i += 7) {
      weeks.push(heatmapDays.slice(i, i + 7));
    }
    return weeks;
  }, [heatmapDays]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Analytics &amp; Reports
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Daily, Weekly, and Monthly discipline rollups powered by your live
            activity.
          </p>
        </div>

        {report ? (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                downloadTextFile(
                  `disciplo-${period}-${report.startDate}-to-${report.endDate}.csv`,
                  buildReportCsv(report),
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                downloadTextFile(
                  `disciplo-${period}-${report.startDate}-to-${report.endDate}.json`,
                  JSON.stringify(report, null, 2),
                  'application/json'
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </Button>
          </div>
        ) : null}
      </div>

      {/* Period Selector & Date Anchor */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center rounded-lg border border-border bg-surface-muted p-0.5">
          {(
            [
              { key: 'daily', label: 'Daily' },
              { key: 'weekly', label: 'Weekly (7d)' },
              { key: 'monthly', label: 'Monthly (30d)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              disabled={loading}
              onClick={() => handlePeriodChange(tab.key)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                period === tab.key
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-foreground-secondary hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleStepAnchor(-1)}
            className="rounded-md p-1.5 text-foreground-secondary hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
            aria-label="Previous period"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={loading || anchorDate === todayStr}
            onClick={() => {
              setAnchorDate(todayStr);
              void fetchReport(period, todayStr);
            }}
            className="px-3 py-1 font-mono text-xs font-medium text-foreground"
          >
            {report ? `${report.startDate} → ${report.endDate}` : anchorDate}
          </button>
          <button
            type="button"
            disabled={loading || anchorDate >= todayStr}
            onClick={() => handleStepAnchor(1)}
            className="rounded-md p-1.5 text-foreground-secondary hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
            aria-label="Next period"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}

      {report ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Discipline Score
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-accent">
                {report.summary.averageDisciplineScore}
                <span className="text-base font-normal text-muted"> / 100</span>
              </p>
              <p className="mt-1 text-xs text-foreground-secondary">
                Weighted habits, routines &amp; focus
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Habit Completion
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
                {report.summary.habitCompletionRate}%
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-foreground-secondary">
                {report.summary.totalHabitsCompleted} /{' '}
                {report.summary.totalHabitsScheduled} check-ins
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Routine Steps
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
                {report.summary.totalRoutineStepsCompleted}
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-foreground-secondary">
                of {report.summary.totalRoutineStepsScheduled} scheduled steps
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Focus &amp; Tasks
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
                {report.summary.totalFocusMinutes}m
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-foreground-secondary">
                {report.summary.totalTasksCompleted} tasks completed
              </p>
            </Card>
          </div>

          {/* Daily Trend Bars */}
          <Card>
            <CardHeader
              title="Daily Discipline Trend"
              description="Daily discipline score (0–100) and focused minutes across the selected period."
            />
            {report.dailySeries.length === 0 ? (
              <p className="text-sm text-foreground-secondary">
                No activity recorded in this period.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex h-44 items-end gap-1.5 overflow-x-auto pb-2">
                  {report.dailySeries.map((day) => {
                    const heightPct = Math.max(4, day.disciplineScore);
                    return (
                      <div
                        key={day.date}
                        title={`${day.date}: Score ${day.disciplineScore}/100 · ${day.focusMinutes}m focus`}
                        className="flex min-w-[20px] flex-1 flex-col items-center gap-1.5"
                      >
                        <span className="font-mono text-[10px] tabular-nums text-muted">
                          {day.disciplineScore}
                        </span>
                        <div className="flex h-32 w-full items-end rounded-md bg-surface-muted/60 p-0.5">
                          <div
                            className="w-full rounded-sm bg-accent transition-all"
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
              </div>
            )}
          </Card>

          {/* 12-Week Consistency Heatmap */}
          <Card>
            <CardHeader
              title="12-Week Consistency Heatmap"
              description="Trailing 84 days of discipline scores."
            />
            {heatmapWeeks.length === 0 ? (
              <p className="text-sm text-foreground-secondary">
                Heatmap appears once your database analytics RPC is active.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <div className="inline-flex gap-1.5">
                  {heatmapWeeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-1.5">
                      {week.map((day) => (
                        <div
                          key={day.date}
                          title={`${day.date} · Score ${day.disciplineScore}/100 · ${day.habitsCompleted}/${day.habitsScheduled} habits · ${day.focusMinutes}m focus`}
                          className={`h-4 w-4 rounded-sm ${getHeatmapCellClass(day.disciplineScore)}`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-2 text-[11px] text-muted">
                  <span>Less</span>
                  <span className="h-3 w-3 rounded-sm bg-surface-muted" />
                  <span className="h-3 w-3 rounded-sm bg-accent/25" />
                  <span className="h-3 w-3 rounded-sm bg-accent/55" />
                  <span className="h-3 w-3 rounded-sm bg-accent/80" />
                  <span className="h-3 w-3 rounded-sm bg-accent" />
                  <span>More</span>
                </div>
              </div>
            )}
          </Card>

          {/* Habit Leaderboard & Category Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader
                title="Habit Performance"
                description="Completion rate and active streak by habit."
              />
              {report.habitBreakdown.length === 0 ? (
                <p className="text-sm text-foreground-secondary">
                  No active habits tracked in this period.
                </p>
              ) : (
                <div className="space-y-3">
                  {report.habitBreakdown.map((item) => (
                    <div key={item.habitId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate font-medium text-foreground">
                            {item.title}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 font-mono text-xs tabular-nums">
                          <span className="inline-flex items-center gap-1 text-warning">
                            <Flame className="h-3 w-3" />
                            {item.currentStreak}
                          </span>
                          <span className="text-foreground-secondary">
                            {item.completedCount}/{item.scheduledCount} (
                            {item.completionRate}%)
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${item.completionRate}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader
                title="Completions by Category"
                description="Where your discipline volume went."
              />
              {report.categoryBreakdown.length === 0 ? (
                <p className="text-sm text-foreground-secondary">
                  No completed habit check-ins in this period.
                </p>
              ) : (
                <div className="space-y-3">
                  {report.categoryBreakdown.map((cat) => {
                    const pct = Math.round(
                      (cat.completedCount / maxCategoryCount) * 100
                    );
                    return (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium capitalize text-foreground">
                            {cat.category}
                          </span>
                          <span className="font-mono tabular-nums text-foreground-secondary">
                            {cat.completedCount}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-success"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
