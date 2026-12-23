import type { ActivityCategory, Database } from '../types/database';

export interface Activity {
  id: string;
  title: string;
  category: ActivityCategory;
  activityDate: string;
  startTime: string | null; // HH:MM
  durationMinutes: number | null;
  details: string | null;
  createdAt: string;
}

export const ACTIVITY_CATEGORIES: Array<{
  value: ActivityCategory;
  label: string;
}> = [
  { value: 'work', label: 'Work' },
  { value: 'study', label: 'Study' },
  { value: 'health', label: 'Health' },
  { value: 'home', label: 'Home' },
  { value: 'social', label: 'Social' },
  { value: 'rest', label: 'Rest' },
  { value: 'other', label: 'Other' },
];

export function mapRowToActivity(
  row: Database['public']['Tables']['daily_activities']['Row']
): Activity {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    activityDate: row.activity_date,
    startTime: row.start_time?.slice(0, 5) ?? null,
    durationMinutes: row.duration_minutes,
    details: row.details,
    createdAt: row.created_at,
  };
}

/** Timed entries first in clock order, then untimed ones as they were added. */
export function sortActivities(activities: Activity[]): Activity[] {
  return [...activities].sort(
    (a, b) =>
      (a.startTime ?? '99').localeCompare(b.startTime ?? '99') ||
      a.createdAt.localeCompare(b.createdAt)
  );
}

export function sumActivityMinutes(activities: Activity[]): number {
  return activities.reduce((sum, a) => sum + (a.durationMinutes ?? 0), 0);
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
