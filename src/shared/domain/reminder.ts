import type { Database, ReminderTargetType } from '../types/database';
import { DAY_LABELS } from '../utils/date';
import { formatRoutineTime } from './routine';

export interface Reminder {
  id: string;
  userId: string;
  targetType: ReminderTargetType;
  targetId: string | null;
  title: string;
  body: string | null;
  reminderTime: string;
  daysOfWeek: number[];
  isEnabled: boolean;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export const REMINDER_TARGET_TYPES: Array<{
  value: ReminderTargetType;
  label: string;
}> = [
  { value: 'general', label: 'General' },
  { value: 'habit', label: 'Habit' },
  { value: 'routine', label: 'Routine' },
  { value: 'task', label: 'Task' },
];

type ReminderRow = Database['public']['Tables']['reminders']['Row'];

export function mapRowToReminder(row: ReminderRow): Reminder {
  return {
    id: row.id,
    userId: row.user_id,
    targetType: row.target_type,
    targetId: row.target_id,
    title: row.title,
    body: row.body,
    reminderTime: row.reminder_time,
    daysOfWeek: row.days_of_week,
    isEnabled: row.is_enabled,
    timezone: row.timezone,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function formatReminderTime(reminderTime: string): string {
  return formatRoutineTime(reminderTime) ?? reminderTime.slice(0, 5);
}

export function formatReminderDays(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return 'Every day';
  if (sorted.length === 5 && sorted.join(',') === '1,2,3,4,5') {
    return 'Weekdays';
  }
  if (sorted.length === 2 && sorted.join(',') === '0,6') {
    return 'Weekends';
  }
  return sorted.map((d) => DAY_LABELS[d] ?? '').join(', ');
}
