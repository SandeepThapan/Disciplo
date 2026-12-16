import { addDays } from '../utils/date';
import type { HabitCategory } from '../types/database';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export interface DailyAnalyticsPoint {
  date: string;
  habitsScheduled: number;
  habitsCompleted: number;
  routineStepsScheduled: number;
  routineStepsCompleted: number;
  tasksCompleted: number;
  focusMinutes: number;
  disciplineScore: number;
}

export interface HabitAnalyticsBreakdown {
  habitId: string;
  title: string;
  category: HabitCategory;
  color: string;
  scheduledCount: number;
  completedCount: number;
  completionRate: number;
  currentStreak: number;
  longestStreak: number;
}

export interface CategoryBreakdown {
  category: HabitCategory;
  completedCount: number;
}

export interface AnalyticsSummary {
  totalHabitsScheduled: number;
  totalHabitsCompleted: number;
  habitCompletionRate: number;
  totalRoutineStepsScheduled: number;
  totalRoutineStepsCompleted: number;
  totalTasksCompleted: number;
  totalFocusMinutes: number;
  averageDisciplineScore: number;
  focusGoalMinutes: number;
}

export interface PeriodAnalyticsReport {
  startDate: string;
  endDate: string;
  summary: AnalyticsSummary;
  dailySeries: DailyAnalyticsPoint[];
  habitBreakdown: HabitAnalyticsBreakdown[];
  categoryBreakdown: CategoryBreakdown[];
}

export function getPeriodDateRange(
  period: ReportPeriod,
  anchorDate: string
): { startDate: string; endDate: string } {
  if (period === 'daily') {
    return { startDate: anchorDate, endDate: anchorDate };
  }
  if (period === 'weekly') {
    return { startDate: addDays(anchorDate, -6), endDate: anchorDate };
  }
  return { startDate: addDays(anchorDate, -29), endDate: anchorDate };
}

export function stepPeriodAnchor(
  period: ReportPeriod,
  anchorDate: string,
  direction: -1 | 1
): string {
  const delta = period === 'daily' ? 1 : period === 'weekly' ? 7 : 30;
  return addDays(anchorDate, delta * direction);
}

export function buildReportCsv(report: PeriodAnalyticsReport): string {
  const headers = [
    'date',
    'habits_scheduled',
    'habits_completed',
    'routine_steps_scheduled',
    'routine_steps_completed',
    'tasks_completed',
    'focus_minutes',
    'discipline_score',
  ];

  const rows = report.dailySeries.map((day) => [
    day.date,
    day.habitsScheduled,
    day.habitsCompleted,
    day.routineStepsScheduled,
    day.routineStepsCompleted,
    day.tasksCompleted,
    day.focusMinutes,
    day.disciplineScore,
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
