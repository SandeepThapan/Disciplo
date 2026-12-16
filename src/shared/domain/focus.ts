import type {
  Database,
  FocusMode,
  FocusSessionStatus,
} from '../types/database';

export interface FocusSession {
  id: string;
  userId: string;
  taskId: string | null;
  habitId: string | null;
  mode: FocusMode;
  plannedDurationSec: number;
  actualDurationSec: number;
  status: FocusSessionStatus;
  sessionDate: string;
  startedAt: string;
  endedAt: string | null;
  note: string | null;
  createdAt: string;
}

export const FOCUS_MODES: Array<{
  value: FocusMode;
  label: string;
  defaultMinutes: number;
  isBreak: boolean;
}> = [
  { value: 'pomodoro', label: 'Pomodoro', defaultMinutes: 25, isBreak: false },
  { value: 'deep_work', label: 'Deep Work', defaultMinutes: 50, isBreak: false },
  { value: 'short_break', label: 'Short Break', defaultMinutes: 5, isBreak: true },
  { value: 'long_break', label: 'Long Break', defaultMinutes: 15, isBreak: true },
];

export const FOCUS_DURATION_PRESETS = [15, 25, 45, 50, 60, 90] as const;

type FocusSessionRow = Database['public']['Tables']['focus_sessions']['Row'];

export function mapRowToFocusSession(row: FocusSessionRow): FocusSession {
  return {
    id: row.id,
    userId: row.user_id,
    taskId: row.task_id,
    habitId: row.habit_id,
    mode: row.mode,
    plannedDurationSec: row.planned_duration_sec,
    actualDurationSec: row.actual_duration_sec,
    status: row.status,
    sessionDate: row.session_date,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    note: row.note,
    createdAt: row.created_at,
  };
}

export function computeElapsedSeconds(
  session: Pick<FocusSession, 'startedAt' | 'plannedDurationSec'>,
  nowMs: number = Date.now()
): number {
  const startedMs = new Date(session.startedAt).getTime();
  const elapsed = Math.max(0, Math.floor((nowMs - startedMs) / 1000));
  return Math.min(elapsed, session.plannedDurationSec);
}

export function computeRemainingSeconds(
  session: Pick<FocusSession, 'startedAt' | 'plannedDurationSec'>,
  nowMs: number = Date.now()
): number {
  const startedMs = new Date(session.startedAt).getTime();
  const elapsed = Math.max(0, Math.floor((nowMs - startedMs) / 1000));
  return Math.max(0, session.plannedDurationSec - elapsed);
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function sumFocusedMinutes(sessions: FocusSession[]): number {
  const totalSeconds = sessions
    .filter(
      (s) =>
        s.status === 'completed' &&
        (s.mode === 'pomodoro' || s.mode === 'deep_work')
    )
    .reduce((sum, s) => sum + s.actualDurationSec, 0);
  return Math.round(totalSeconds / 60);
}
