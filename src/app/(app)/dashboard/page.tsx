import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  CheckSquare,
  Flame,
  ListTodo,
  Receipt,
  Smartphone,
  Timer,
} from 'lucide-react';
import {
  createFocusRepository,
  createHabitRepository,
  createRoutineRepository,
  createTaskRepository,
  getLogicalToday,
  isTaskOverdue,
  sumFocusedMinutes,
} from '@consist/shared';
import { getCurrentUserAndProfile } from '@/lib/auth/session';
import { Card, CardHeader } from '@/components/ui/Card';
import { ProgressRing } from '@/components/ui/ProgressRing';

export default async function DashboardPage() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();

  const todayStr = getLogicalToday(
    profile?.timezone ?? 'UTC',
    profile?.dayStartHour ?? 0
  );

  const habitRepo = createHabitRepository(supabase);
  const routineRepo = createRoutineRepository(supabase);
  const taskRepo = createTaskRepository(supabase);
  const focusRepo = createFocusRepository(supabase);

  const [habitsResult, routinesResult, tasksResult, focusResult] = user
    ? await Promise.all([
        habitRepo.listHabitsWithStatus(user.id, todayStr),
        routineRepo.listRoutinesWithStatus(user.id, todayStr),
        taskRepo.listTasks(user.id),
        focusRepo.listSessionsForDate(user.id, todayStr),
      ])
    : [null, null, null, null];

  const habits = habitsResult?.ok ? habitsResult.data : [];
  const dueHabits = habits.filter((h) => h.isScheduledForDate);
  const completedHabits = dueHabits.filter((h) => h.log?.isCompleted);
  const topStreak = habits.reduce(
    (max, h) => Math.max(max, h.streak.currentStreak),
    0
  );

  const routines = routinesResult?.ok ? routinesResult.data : [];
  const scheduledRoutines = routines.filter((r) => r.isScheduledForDate);
  const routineStepsTotal = scheduledRoutines.reduce(
    (sum, r) => sum + r.steps.length,
    0
  );
  const routineStepsDone = scheduledRoutines.reduce(
    (sum, r) => sum + r.completedCount,
    0
  );

  const allTasks = tasksResult?.ok ? tasksResult.data : [];
  const todayTasks = allTasks.filter(
    (t) =>
      (t.status === 'pending' || t.status === 'in_progress') &&
      (t.dueDate === todayStr || isTaskOverdue(t, todayStr))
  );

  const focusSessionsToday = focusResult?.ok ? focusResult.data : [];
  const focusedMinutesToday = sumFocusedMinutes(focusSessionsToday);
  const focusGoal = profile?.dailyFocusGoalMinutes ?? 120;

  const habitPct =
    dueHabits.length > 0
      ? Math.round((completedHabits.length / dueHabits.length) * 100)
      : 0;
  const routinePct =
    routineStepsTotal > 0
      ? Math.round((routineStepsDone / routineStepsTotal) * 100)
      : 0;
  const focusPct = Math.min(
    100,
    Math.round((focusedMinutesToday / Math.max(1, focusGoal)) * 100)
  );
  const dailyReadinessPct = Math.round(
    (habitPct + routinePct + focusPct) / 3
  );

  const firstName =
    profile?.fullName?.split(' ')[0] || profile?.username || 'there';

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <Card className="relative overflow-hidden border-accent/20 bg-gradient-to-r from-surface via-surface to-accent-subtle/40">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <ProgressRing percentage={dailyReadinessPct} size={68} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                {todayStr} · Daily Command Center
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                Good to see you, {firstName}
              </h1>
              <p className="mt-1 text-sm text-foreground-secondary">
                {completedHabits.length}/{dueHabits.length} habits ·{' '}
                {routineStepsDone}/{routineStepsTotal} routine steps ·{' '}
                {focusedMinutesToday}m focused today.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/habits"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-accent-foreground shadow-sm shadow-accent/25 transition-all duration-150 hover:bg-accent-hover active:scale-[0.98]"
            >
              <span>Check In Habits</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/focus"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-foreground transition-all duration-150 hover:border-border-strong hover:bg-surface-muted active:scale-[0.98]"
            >
              <Timer className="h-4 w-4 text-accent" />
              <span>Start Focus</span>
            </Link>
          </div>
        </div>
      </Card>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card interactive className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Habits Today
            </p>
            <span className="rounded-lg bg-warning-subtle p-1.5 text-warning">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
            {completedHabits.length} / {dueHabits.length}
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-warning transition-all duration-500"
              style={{ width: `${habitPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-warning">
            Top active streak: {topStreak}
          </p>
        </Card>

        <Card interactive className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Routine Steps
            </p>
            <span className="rounded-lg bg-success-subtle p-1.5 text-success">
              <CheckSquare className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
            {routineStepsDone} / {routineStepsTotal}
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-success transition-all duration-500"
              style={{ width: `${routinePct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-foreground-secondary">
            Across {scheduledRoutines.length} scheduled routines
          </p>
        </Card>

        <Card interactive className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Tasks Due
            </p>
            <span className="rounded-lg bg-surface-muted p-1.5 text-foreground-secondary">
              <ListTodo className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
            {todayTasks.length}
          </p>
          <p className="mt-5 text-xs text-foreground-secondary">
            Pending &amp; overdue items
          </p>
        </Card>

        <Card interactive className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Focus Today
            </p>
            <span className="rounded-lg bg-accent-subtle p-1.5 text-accent">
              <Timer className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
            {focusedMinutesToday} / {focusGoal}m
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${focusPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-foreground-secondary">
            {focusSessionsToday.length} sessions logged today
          </p>
        </Card>
      </div>

      {/* Three-column Today Execution Snapshot */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Today's Habits"
            action={
              <Link
                href="/habits"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Open →
              </Link>
            }
          />
          {dueHabits.length === 0 ? (
            <p className="text-sm text-foreground-secondary">
              No habits scheduled today.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {dueHabits.slice(0, 5).map((item) => {
                const done = item.log?.isCompleted ?? false;
                return (
                  <div
                    key={item.habit.id}
                    className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          done ? 'text-success' : 'text-muted'
                        }`}
                      />
                      <span
                        className={`truncate text-sm ${
                          done
                            ? 'text-foreground-secondary line-through'
                            : 'font-medium text-foreground'
                        }`}
                      >
                        {item.habit.title}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-medium tabular-nums text-warning">
                      {item.streak.currentStreak}
                      {item.habit.frequencyType === 'weekly_target' ? 'w' : 'd'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Today's Routines"
            action={
              <Link
                href="/routines"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Open →
              </Link>
            }
          />
          {scheduledRoutines.length === 0 ? (
            <p className="text-sm text-foreground-secondary">
              No routines scheduled today.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {scheduledRoutines.slice(0, 5).map((item) => (
                <div
                  key={item.routine.id}
                  className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CheckSquare className="h-4 w-4 shrink-0 text-accent" />
                    <span className="truncate text-sm font-medium text-foreground">
                      {item.routine.title}
                    </span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-foreground-secondary">
                    {item.completedCount}/{item.steps.length}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Today's Tasks"
            action={
              <Link
                href="/tasks"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Open →
              </Link>
            }
          />
          {todayTasks.length === 0 ? (
            <p className="text-sm text-foreground-secondary">
              All clear for today.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {todayTasks.slice(0, 5).map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ListTodo className="h-4 w-4 shrink-0 text-muted" />
                    <span className="truncate text-sm font-medium text-foreground">
                      {task.title}
                    </span>
                  </div>
                  <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] capitalize text-foreground-secondary">
                    {task.priority}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Quick Launch Tools */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/focus"
          className="group flex items-start gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong"
        >
          <div className="rounded-xl bg-accent-subtle p-2.5 text-accent transition-transform group-hover:scale-105">
            <Timer className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">Focus Timer</p>
            <p className="mt-0.5 text-xs text-foreground-secondary">
              Pomodoro &amp; deep work
            </p>
          </div>
        </Link>

        <Link
          href="/reports"
          className="group flex items-start gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong"
        >
          <div className="rounded-xl bg-success-subtle p-2.5 text-success transition-transform group-hover:scale-105">
            <CalendarCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Reports &amp; Heatmap
            </p>
            <p className="mt-0.5 text-xs text-foreground-secondary">
              Daily, weekly &amp; monthly
            </p>
          </div>
        </Link>

        <Link
          href="/expenses"
          className="group flex items-start gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong"
        >
          <div className="rounded-xl bg-warning-subtle p-2.5 text-warning transition-transform group-hover:scale-105">
            <Receipt className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Expenses &amp; Splitwise
            </p>
            <p className="mt-0.5 text-xs text-foreground-secondary">
              Groups, splits &amp; settle up
            </p>
          </div>
        </Link>

        <Link
          href="/digital-wellbeing"
          className="group flex items-start gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong"
        >
          <div className="rounded-xl bg-accent-subtle p-2.5 text-accent transition-transform group-hover:scale-105">
            <Smartphone className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Digital Wellbeing
            </p>
            <p className="mt-0.5 text-xs text-foreground-secondary">
              Social app daily budgets
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
