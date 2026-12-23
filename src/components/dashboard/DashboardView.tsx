import React from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Check,
  ChevronRight,
  Flame,
  MessageCircle,
  Receipt,
  Smartphone,
  Timer,
} from 'lucide-react';
import {
  formatRoutineTime,
  isTaskOverdue,
  parseDateString,
  sumFocusedMinutes,
  type FocusSession,
  type HabitWithStatus,
  type RoutineWithSteps,
  type Task,
} from '@consist/shared';
import { Card } from '@/components/ui/Card';

const MAX_ROWS = 6;

const SHORTCUTS = [
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/expenses', label: 'Expenses', icon: Receipt },
  { href: '/chat', label: 'Chat', icon: MessageCircle },
  { href: '/digital-wellbeing', label: 'Wellbeing', icon: Smartphone },
];

function percent(done: number, total: number): number {
  return total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
}

function Section({
  title,
  meta,
  href,
  empty,
  hiddenCount = 0,
  children,
}: {
  title: string;
  meta?: string;
  href: string;
  empty?: string;
  hiddenCount?: number;
  children?: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden p-0">
      <Link
        href={href}
        className="group flex items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5"
      >
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        <span className="flex items-center gap-1 text-[13px] tabular-nums text-foreground-secondary group-hover:text-foreground">
          {meta}
          <ChevronRight className="h-4 w-4" />
        </span>
      </Link>
      {empty ? (
        <p className="px-4 pb-5 pt-1 text-sm text-foreground-secondary sm:px-5">
          {empty}
        </p>
      ) : (
        <ul className="pb-2">{children}</ul>
      )}
      {hiddenCount > 0 ? (
        <Link
          href={href}
          className="block border-t border-border px-4 py-3 text-[13px] font-medium text-accent hover:bg-surface-muted/60 sm:px-5"
        >
          {hiddenCount} more
        </Link>
      ) : null}
    </Card>
  );
}

function Row({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-[3rem] items-center gap-3 px-4 py-2 transition-colors hover:bg-surface-muted/60 sm:px-5"
      >
        {children}
      </Link>
    </li>
  );
}

function StatusDot({ done, color }: { done: boolean; color?: string }) {
  return (
    <span
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
        done ? 'border-success bg-success text-surface' : 'border-border-strong'
      }`}
      style={!done && color ? { borderColor: color } : undefined}
    >
      {done ? <Check className="h-3 w-3 stroke-[3.5]" /> : null}
    </span>
  );
}

export function DashboardView({
  todayStr,
  firstName,
  habits,
  routines,
  tasks,
  focusSessions,
  focusGoal,
}: {
  todayStr: string;
  firstName: string;
  habits: HabitWithStatus[];
  routines: RoutineWithSteps[];
  tasks: Task[];
  focusSessions: FocusSession[];
  focusGoal: number;
}) {
  const isDone = (h: HabitWithStatus) => h.log?.isCompleted ?? false;
  const dueHabits = habits
    .filter((h) => h.isScheduledForDate)
    .sort((a, b) => Number(isDone(a)) - Number(isDone(b)));
  const habitsDone = dueHabits.filter(isDone).length;
  const topStreak = habits.reduce(
    (best, h) => (h.streak.currentStreak > best.streak ? { streak: h.streak.currentStreak, item: h } : best),
    { streak: 0, item: null as HabitWithStatus | null }
  );

  const dueRoutines = routines.filter((r) => r.isScheduledForDate);
  const stepsTotal = dueRoutines.reduce((sum, r) => sum + r.steps.length, 0);
  const stepsDone = dueRoutines.reduce((sum, r) => sum + r.completedCount, 0);

  const dueTasks = tasks
    .filter(
      (t) =>
        (t.status === 'pending' || t.status === 'in_progress') &&
        (t.dueDate === todayStr || isTaskOverdue(t, todayStr))
    )
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
  const overdueCount = dueTasks.filter((t) => isTaskOverdue(t, todayStr)).length;

  const focusMinutes = sumFocusedMinutes(focusSessions);

  const goals = [
    {
      label: 'Habits',
      href: '/habits',
      done: habitsDone,
      total: dueHabits.length,
      unit: '',
      bar: 'bg-accent',
    },
    {
      label: 'Routine steps',
      href: '/routines',
      done: stepsDone,
      total: stepsTotal,
      unit: '',
      bar: 'bg-success',
    },
    {
      label: 'Focus',
      href: '/focus',
      done: focusMinutes,
      total: focusGoal,
      unit: ' min',
      bar: 'bg-warning',
    },
  ];
  // Areas with nothing planned today don't drag the score down.
  const planned = goals.filter((g) => g.total > 0);
  const dayPct = planned.length
    ? Math.round(
        planned.reduce((sum, g) => sum + percent(g.done, g.total), 0) /
          planned.length
      )
    : 0;

  const dateLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parseDateString(todayStr));

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-foreground-secondary">{dateLabel}</p>
          <h1 className="mt-0.5 text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
            Good to see you, {firstName}
          </h1>
        </div>
        <Link
          href="/focus"
          className="hidden h-10 shrink-0 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover sm:inline-flex"
        >
          <Timer className="h-4 w-4" />
          Start focus
        </Link>
      </div>

      <Card className="p-5 sm:p-7">
        <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center md:gap-12">
          <div>
            <p className="text-6xl font-bold leading-none tracking-tighter tabular-nums text-foreground sm:text-7xl">
              {dayPct}
              <span className="text-3xl font-semibold tracking-normal text-muted">
                %
              </span>
            </p>
            <p className="mt-2 text-sm text-foreground-secondary">
              of today&apos;s plan done
            </p>
            {topStreak.item ? (
              <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-warning">
                <Flame className="h-4 w-4 shrink-0" />
                <span>
                  {topStreak.streak}
                  {topStreak.item.habit.frequencyType === 'weekly_target'
                    ? '-week'
                    : '-day'}{' '}
                  streak: {topStreak.item.habit.title}
                </span>
              </p>
            ) : null}
          </div>

          <div className="space-y-4">
            {goals.map((goal) => (
              <Link key={goal.label} href={goal.href} className="group block">
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium text-foreground group-hover:underline">
                    {goal.label}
                  </span>
                  <span className="tabular-nums text-foreground-secondary">
                    {goal.total > 0
                      ? `${goal.done} of ${goal.total}${goal.unit}`
                      : 'Nothing planned'}
                  </span>
                </span>
                <span className="mt-2 block h-2.5 overflow-hidden rounded-full bg-surface-muted">
                  <span
                    className={`block h-full rounded-full ${goal.bar}`}
                    style={{ width: `${percent(goal.done, goal.total)}%` }}
                  />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
        <Section
          title="Habits"
          href="/habits"
          meta={dueHabits.length ? `${dueHabits.length - habitsDone} left` : ''}
          empty={dueHabits.length ? undefined : 'No habits scheduled today.'}
          hiddenCount={dueHabits.length - MAX_ROWS}
        >
          {dueHabits.slice(0, MAX_ROWS).map((item) => {
            const { habit, streak, log } = item;
            const done = isDone(item);
            return (
              <Row key={habit.id} href="/habits">
                <StatusDot done={done} color={habit.color} />
                <span
                  className={`min-w-0 flex-1 truncate text-[15px] ${
                    done ? 'text-muted' : 'font-medium text-foreground'
                  }`}
                >
                  {habit.title}
                </span>
                {habit.habitType === 'quantitative' && !done ? (
                  <span className="shrink-0 text-[13px] tabular-nums text-foreground-secondary">
                    {log?.completedValue ?? 0}/{habit.targetValue} {habit.unit}
                  </span>
                ) : null}
                {streak.currentStreak > 0 ? (
                  <span className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-medium tabular-nums text-warning">
                    <Flame className="h-3.5 w-3.5" />
                    {streak.currentStreak}
                  </span>
                ) : null}
              </Row>
            );
          })}
        </Section>

        <div className="space-y-4 sm:space-y-6">
          <Section
            title="Tasks"
            href="/tasks"
            meta={
              overdueCount
                ? `${dueTasks.length} due, ${overdueCount} overdue`
                : dueTasks.length
                  ? `${dueTasks.length} due`
                  : ''
            }
            empty={dueTasks.length ? undefined : 'All clear for today.'}
            hiddenCount={dueTasks.length - MAX_ROWS}
          >
            {dueTasks.slice(0, MAX_ROWS).map((task) => {
              const overdue = isTaskOverdue(task, todayStr);
              const important =
                task.priority === 'urgent' || task.priority === 'high';
              return (
                <Row key={task.id} href="/tasks">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-foreground">
                    {task.title}
                  </span>
                  {overdue || important ? (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        overdue
                          ? 'bg-danger-subtle text-danger'
                          : 'bg-warning-subtle text-warning'
                      }`}
                    >
                      {overdue ? 'Overdue' : task.priority}
                    </span>
                  ) : null}
                </Row>
              );
            })}
          </Section>

          <Section
            title="Routines"
            href="/routines"
            empty={dueRoutines.length ? undefined : 'No routines scheduled today.'}
            hiddenCount={dueRoutines.length - MAX_ROWS}
          >
            {dueRoutines.slice(0, MAX_ROWS).map((item) => {
              const total = item.steps.length;
              const done = total > 0 && item.completedCount === total;
              const time = formatRoutineTime(item.routine.startTime);
              return (
                <Row key={item.routine.id} href="/routines">
                  <StatusDot done={done} />
                  <span
                    className={`min-w-0 flex-1 truncate text-[15px] ${
                      done ? 'text-muted' : 'font-medium text-foreground'
                    }`}
                  >
                    {item.routine.title}
                  </span>
                  <span className="shrink-0 text-[13px] tabular-nums text-foreground-secondary">
                    {time ? `${time}, ` : ''}
                    {item.completedCount}/{total} steps
                  </span>
                </Row>
              );
            })}
          </Section>
        </div>
      </div>

      <nav aria-label="More tools" className="grid grid-cols-4 gap-2 lg:hidden">
        {SHORTCUTS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-surface py-3 text-xs font-medium text-foreground-secondary active:bg-surface-muted"
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
