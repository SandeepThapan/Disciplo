-- ============================================================================
-- Migration: 0004_focus_sessions
-- Description: Creates public.focus_sessions for timestamp-accurate Pomodoro
--              and deep work session tracking with single-active-session guard
--              and strict Row Level Security.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.focus_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  habit_id uuid REFERENCES public.habits(id) ON DELETE SET NULL,
  mode text NOT NULL DEFAULT 'pomodoro',
  planned_duration_sec integer NOT NULL,
  actual_duration_sec integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'running',
  session_date date NOT NULL,
  started_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  ended_at timestamptz,
  note text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT focus_sessions_mode_valid CHECK (
    mode IN ('pomodoro', 'deep_work', 'short_break', 'long_break')
  ),
  CONSTRAINT focus_sessions_status_valid CHECK (
    status IN ('running', 'completed', 'abandoned')
  ),
  CONSTRAINT focus_sessions_planned_range CHECK (
    planned_duration_sec BETWEEN 60 AND 14400
  ),
  CONSTRAINT focus_sessions_actual_nonnegative CHECK (
    actual_duration_sec >= 0
  ),
  CONSTRAINT focus_sessions_note_length CHECK (
    note IS NULL OR char_length(note) <= 500
  )
);

-- Prevent overlapping active timers for the same user across devices
CREATE UNIQUE INDEX IF NOT EXISTS focus_sessions_one_running_per_user_uidx
  ON public.focus_sessions (user_id)
  WHERE status = 'running';

CREATE INDEX IF NOT EXISTS focus_sessions_user_date_idx
  ON public.focus_sessions (user_id, session_date DESC, started_at DESC);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own focus sessions" ON public.focus_sessions;
CREATE POLICY "Users can view their own focus sessions"
  ON public.focus_sessions FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can create their own focus sessions" ON public.focus_sessions;
CREATE POLICY "Users can create their own focus sessions"
  ON public.focus_sessions FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      task_id IS NULL OR EXISTS (
        SELECT 1 FROM public.tasks t
        WHERE t.id = task_id AND t.user_id = (SELECT auth.uid())
      )
    )
    AND (
      habit_id IS NULL OR EXISTS (
        SELECT 1 FROM public.habits h
        WHERE h.id = habit_id AND h.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Users can update their own focus sessions" ON public.focus_sessions;
CREATE POLICY "Users can update their own focus sessions"
  ON public.focus_sessions FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      task_id IS NULL OR EXISTS (
        SELECT 1 FROM public.tasks t
        WHERE t.id = task_id AND t.user_id = (SELECT auth.uid())
      )
    )
    AND (
      habit_id IS NULL OR EXISTS (
        SELECT 1 FROM public.habits h
        WHERE h.id = habit_id AND h.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Users can delete their own focus sessions" ON public.focus_sessions;
CREATE POLICY "Users can delete their own focus sessions"
  ON public.focus_sessions FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);
