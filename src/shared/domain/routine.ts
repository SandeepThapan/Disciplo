import type { Database, RoutineTimeOfDay } from '../types/database';
import { getDayOfWeek } from '../utils/date';

export interface Routine {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  timeOfDay: RoutineTimeOfDay;
  startTime: string | null;
  scheduledDays: number[];
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface RoutineStep {
  id: string;
  userId: string;
  routineId: string;
  habitId: string | null;
  title: string;
  estimatedMinutes: number;
  sortOrder: number;
  createdAt: string;
}

export interface RoutineStepLog {
  id: string;
  userId: string;
  routineId: string;
  routineStepId: string;
  logDate: string;
  completedAt: string;
}

export interface RoutineStepWithStatus {
  step: RoutineStep;
  completed: boolean;
}

export interface RoutineWithSteps {
  routine: Routine;
  steps: RoutineStepWithStatus[];
  completedCount: number;
  totalMinutes: number;
  isScheduledForDate: boolean;
}

export const ROUTINE_TIME_OF_DAY_OPTIONS: Array<{
  value: RoutineTimeOfDay;
  label: string;
}> = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
  { value: 'anytime', label: 'Anytime' },
];

type RoutineRow = Database['public']['Tables']['routines']['Row'];
type RoutineStepRow = Database['public']['Tables']['routine_steps']['Row'];
type RoutineStepLogRow = Database['public']['Tables']['routine_step_logs']['Row'];

export function mapRowToRoutine(row: RoutineRow): Routine {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    timeOfDay: row.time_of_day,
    startTime: row.start_time,
    scheduledDays: row.scheduled_days,
    isActive: row.is_active,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRowToRoutineStep(row: RoutineStepRow): RoutineStep {
  return {
    id: row.id,
    userId: row.user_id,
    routineId: row.routine_id,
    habitId: row.habit_id,
    title: row.title,
    estimatedMinutes: row.estimated_minutes,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

export function mapRowToRoutineStepLog(row: RoutineStepLogRow): RoutineStepLog {
  return {
    id: row.id,
    userId: row.user_id,
    routineId: row.routine_id,
    routineStepId: row.routine_step_id,
    logDate: row.log_date,
    completedAt: row.completed_at,
  };
}

export function isRoutineScheduledOnDate(
  routine: Pick<Routine, 'scheduledDays'>,
  dateStr: string
): boolean {
  const dow = getDayOfWeek(dateStr);
  return routine.scheduledDays.includes(dow);
}

export function formatRoutineTime(startTime: string | null): string | null {
  if (!startTime) return null;
  const parts = startTime.split(':');
  const hour = Number(parts[0] ?? 0);
  const minute = Number(parts[1] ?? 0);
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}
