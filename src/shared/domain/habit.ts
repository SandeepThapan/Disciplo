import type {
  Database,
  HabitCategory,
  HabitFrequencyType,
  HabitType,
} from '../types/database';
import { DAY_LABELS, getDayOfWeek } from '../utils/date';

export interface Habit {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  category: HabitCategory;
  color: string;
  icon: string;
  habitType: HabitType;
  targetValue: number;
  unit: string | null;
  frequencyType: HabitFrequencyType;
  scheduledDays: number[];
  weeklyTargetCount: number;
  sortOrder: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HabitLog {
  id: string;
  userId: string;
  habitId: string;
  logDate: string;
  completedValue: number;
  isCompleted: boolean;
  note: string | null;
  loggedAt: string;
}

export interface HabitStreak {
  habitId: string;
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastCompletedDate: string | null;
  updatedAt: string;
}

export interface HabitWithStatus {
  habit: Habit;
  log: HabitLog | null;
  streak: HabitStreak;
  isScheduledForDate: boolean;
}

export const HABIT_CATEGORIES: Array<{
  value: HabitCategory;
  label: string;
}> = [
  { value: 'health', label: 'Health' },
  { value: 'fitness', label: 'Fitness' },
  { value: 'mindset', label: 'Mindset' },
  { value: 'learning', label: 'Learning' },
  { value: 'work', label: 'Deep Work' },
  { value: 'general', label: 'General' },
];

export const HABIT_COLORS = [
  '#4F46E5', // Indigo
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EF4444', // Rose
  '#0EA5E9', // Sky
  '#8B5CF6', // Violet
] as const;

type HabitRow = Database['public']['Tables']['habits']['Row'];
type HabitLogRow = Database['public']['Tables']['habit_logs']['Row'];
type HabitStreakRow = Database['public']['Tables']['habit_streaks']['Row'];

export function mapRowToHabit(row: HabitRow): Habit {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    category: row.category,
    color: row.color,
    icon: row.icon,
    habitType: row.habit_type,
    targetValue: Number(row.target_value),
    unit: row.unit,
    frequencyType: row.frequency_type,
    scheduledDays: row.scheduled_days,
    weeklyTargetCount: row.weekly_target_count,
    sortOrder: row.sort_order,
    isArchived: row.is_archived,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRowToHabitLog(row: HabitLogRow): HabitLog {
  return {
    id: row.id,
    userId: row.user_id,
    habitId: row.habit_id,
    logDate: row.log_date,
    completedValue: Number(row.completed_value),
    isCompleted: row.is_completed,
    note: row.note,
    loggedAt: row.logged_at,
  };
}

export function mapRowToHabitStreak(row: HabitStreakRow): HabitStreak {
  return {
    habitId: row.habit_id,
    userId: row.user_id,
    currentStreak: row.current_streak,
    longestStreak: row.longest_streak,
    lastCompletedDate: row.last_completed_date,
    updatedAt: row.updated_at,
  };
}

export function isHabitScheduledOnDate(
  habit: Pick<Habit, 'frequencyType' | 'scheduledDays'>,
  dateStr: string
): boolean {
  if (habit.frequencyType === 'daily' || habit.frequencyType === 'weekly_target') {
    return true;
  }
  const dow = getDayOfWeek(dateStr);
  return habit.scheduledDays.includes(dow);
}

export function formatFrequencySummary(
  habit: Pick<Habit, 'frequencyType' | 'scheduledDays' | 'weeklyTargetCount'>
): string {
  if (habit.frequencyType === 'daily') {
    return 'Every day';
  }
  if (habit.frequencyType === 'weekly_target') {
    return `${habit.weeklyTargetCount}x / week`;
  }
  const sorted = [...habit.scheduledDays].sort((a, b) => a - b);
  if (sorted.length === 7) return 'Every day';
  return sorted.map((d) => DAY_LABELS[d] ?? '').join(', ');
}
