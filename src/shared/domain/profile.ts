import type { Database, ThemePreference, UserRole } from '../types/database';

export interface Profile {
  id: string;
  username: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  timezone: string;
  dayStartHour: number;
  dailyFocusGoalMinutes: number;
  themePreference: ThemePreference;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export function mapRowToProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    timezone: row.timezone,
    dayStartHour: row.day_start_hour,
    dailyFocusGoalMinutes: row.daily_focus_goal_minutes,
    themePreference: row.theme_preference,
    role: row.role ?? 'user',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
] as const;
