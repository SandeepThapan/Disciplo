import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AnalyticsSummary,
  CategoryBreakdown,
  DailyAnalyticsPoint,
  HabitAnalyticsBreakdown,
  PeriodAnalyticsReport,
} from '../domain/analytics';
import type { Database, HabitCategory } from '../types/database';
import { AppError, err, mapSupabaseError, ok, type Result } from '../utils/result';

interface RawAnalyticsPayload {
  start_date: string;
  end_date: string;
  summary: {
    total_habits_scheduled: number;
    total_habits_completed: number;
    habit_completion_rate: number;
    total_routine_steps_scheduled: number;
    total_routine_steps_completed: number;
    total_tasks_completed: number;
    total_focus_minutes: number;
    average_discipline_score: number;
    focus_goal_minutes: number;
  };
  daily_series: Array<{
    date: string;
    habits_scheduled: number;
    habits_completed: number;
    routine_steps_scheduled: number;
    routine_steps_completed: number;
    tasks_completed: number;
    focus_minutes: number;
    discipline_score: number;
  }>;
  habit_breakdown: Array<{
    habit_id: string;
    title: string;
    category: HabitCategory;
    color: string;
    scheduled_count: number;
    completed_count: number;
    completion_rate: number;
    current_streak: number;
    longest_streak: number;
  }>;
  category_breakdown: Array<{
    category: HabitCategory;
    completed_count: number;
  }>;
}

function mapRawAnalytics(raw: RawAnalyticsPayload): PeriodAnalyticsReport {
  const summary: AnalyticsSummary = {
    totalHabitsScheduled: Number(raw.summary.total_habits_scheduled ?? 0),
    totalHabitsCompleted: Number(raw.summary.total_habits_completed ?? 0),
    habitCompletionRate: Number(raw.summary.habit_completion_rate ?? 0),
    totalRoutineStepsScheduled: Number(
      raw.summary.total_routine_steps_scheduled ?? 0
    ),
    totalRoutineStepsCompleted: Number(
      raw.summary.total_routine_steps_completed ?? 0
    ),
    totalTasksCompleted: Number(raw.summary.total_tasks_completed ?? 0),
    totalFocusMinutes: Number(raw.summary.total_focus_minutes ?? 0),
    averageDisciplineScore: Number(raw.summary.average_discipline_score ?? 0),
    focusGoalMinutes: Number(raw.summary.focus_goal_minutes ?? 120),
  };

  const dailySeries: DailyAnalyticsPoint[] = (raw.daily_series ?? []).map(
    (d) => ({
      date: d.date,
      habitsScheduled: Number(d.habits_scheduled ?? 0),
      habitsCompleted: Number(d.habits_completed ?? 0),
      routineStepsScheduled: Number(d.routine_steps_scheduled ?? 0),
      routineStepsCompleted: Number(d.routine_steps_completed ?? 0),
      tasksCompleted: Number(d.tasks_completed ?? 0),
      focusMinutes: Number(d.focus_minutes ?? 0),
      disciplineScore: Number(d.discipline_score ?? 0),
    })
  );

  const habitBreakdown: HabitAnalyticsBreakdown[] = (
    raw.habit_breakdown ?? []
  ).map((h) => ({
    habitId: h.habit_id,
    title: h.title,
    category: h.category,
    color: h.color,
    scheduledCount: Number(h.scheduled_count ?? 0),
    completedCount: Number(h.completed_count ?? 0),
    completionRate: Number(h.completion_rate ?? 0),
    currentStreak: Number(h.current_streak ?? 0),
    longestStreak: Number(h.longest_streak ?? 0),
  }));

  const categoryBreakdown: CategoryBreakdown[] = (
    raw.category_breakdown ?? []
  ).map((c) => ({
    category: c.category,
    completedCount: Number(c.completed_count ?? 0),
  }));

  return {
    startDate: raw.start_date,
    endDate: raw.end_date,
    summary,
    dailySeries,
    habitBreakdown,
    categoryBreakdown,
  };
}

export function createAnalyticsRepository(supabase: SupabaseClient<Database>) {
  return {
    async getPeriodAnalytics(
      startDate: string,
      endDate: string
    ): Promise<Result<PeriodAnalyticsReport>> {
      const { data, error } = await supabase.rpc('get_period_analytics', {
        p_start_date: startDate,
        p_end_date: endDate,
      });

      if (error) return err(mapSupabaseError(error));
      if (!data || typeof data !== 'object') {
        return err(
          new AppError('DATABASE_ERROR', 'Unexpected analytics response.')
        );
      }

      return ok(mapRawAnalytics(data as unknown as RawAnalyticsPayload));
    },
  };
}
