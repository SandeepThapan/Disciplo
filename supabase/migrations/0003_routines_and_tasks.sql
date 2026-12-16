-- ============================================================================
-- Migration: 0003_routines_and_tasks
-- Description: Creates public.routines, public.routine_steps,
--              public.routine_step_logs, and public.tasks with strict RLS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.routines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  time_of_day text NOT NULL DEFAULT 'morning',
  start_time time,
  scheduled_days smallint[] NOT NULL DEFAULT ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[],
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT routines_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 100),
  CONSTRAINT routines_description_length CHECK (description IS NULL OR char_length(description) <= 500),
  CONSTRAINT routines_time_of_day_valid CHECK (
    time_of_day IN ('morning', 'afternoon', 'evening', 'anytime')
  ),
  CONSTRAINT routines_scheduled_days_valid CHECK (
    scheduled_days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]
    AND cardinality(scheduled_days) >= 1
  )
);

CREATE INDEX IF NOT EXISTS routines_user_active_idx
  ON public.routines (user_id, is_active, sort_order, created_at);

DROP TRIGGER IF EXISTS set_routines_updated_at ON public.routines;
CREATE TRIGGER set_routines_updated_at
  BEFORE UPDATE ON public.routines
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Routine Steps (ordered checklist items inside a routine)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.routine_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  routine_id uuid NOT NULL REFERENCES public.routines(id) ON DELETE CASCADE,
  habit_id uuid REFERENCES public.habits(id) ON DELETE SET NULL,
  title text NOT NULL,
  estimated_minutes integer NOT NULL DEFAULT 5,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT routine_steps_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  CONSTRAINT routine_steps_minutes_range CHECK (estimated_minutes BETWEEN 1 AND 240)
);

CREATE INDEX IF NOT EXISTS routine_steps_routine_order_idx
  ON public.routine_steps (routine_id, sort_order, created_at);

-- ============================================================================
-- Routine Step Logs (daily completion per step)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.routine_step_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  routine_id uuid NOT NULL REFERENCES public.routines(id) ON DELETE CASCADE,
  routine_step_id uuid NOT NULL REFERENCES public.routine_steps(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT routine_step_logs_step_date_uniq UNIQUE (routine_step_id, log_date)
);

CREATE INDEX IF NOT EXISTS routine_step_logs_user_date_idx
  ON public.routine_step_logs (user_id, log_date DESC);

-- ============================================================================
-- Daily Tasks
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  routine_id uuid REFERENCES public.routines(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  due_date date,
  priority text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'pending',
  estimated_pomodoros smallint NOT NULL DEFAULT 1,
  completed_at timestamptz,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT tasks_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  CONSTRAINT tasks_description_length CHECK (description IS NULL OR char_length(description) <= 1000),
  CONSTRAINT tasks_priority_valid CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  CONSTRAINT tasks_status_valid CHECK (status IN ('pending', 'in_progress', 'completed', 'canceled')),
  CONSTRAINT tasks_pomodoros_range CHECK (estimated_pomodoros BETWEEN 1 AND 20)
);

CREATE INDEX IF NOT EXISTS tasks_user_status_due_idx
  ON public.tasks (user_id, status, due_date, sort_order);

DROP TRIGGER IF EXISTS set_tasks_updated_at ON public.tasks;
CREATE TRIGGER set_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routine_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routine_step_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- Routines
DROP POLICY IF EXISTS "Users can view their own routines" ON public.routines;
CREATE POLICY "Users can view their own routines"
  ON public.routines FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can create their own routines" ON public.routines;
CREATE POLICY "Users can create their own routines"
  ON public.routines FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update their own routines" ON public.routines;
CREATE POLICY "Users can update their own routines"
  ON public.routines FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete their own routines" ON public.routines;
CREATE POLICY "Users can delete their own routines"
  ON public.routines FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Routine Steps (validates parent routine and optional linked habit ownership)
DROP POLICY IF EXISTS "Users can view their own routine steps" ON public.routine_steps;
CREATE POLICY "Users can view their own routine steps"
  ON public.routine_steps FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can create their own routine steps" ON public.routine_steps;
CREATE POLICY "Users can create their own routine steps"
  ON public.routine_steps FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.routines r
      WHERE r.id = routine_id AND r.user_id = (SELECT auth.uid())
    )
    AND (
      habit_id IS NULL OR EXISTS (
        SELECT 1 FROM public.habits h
        WHERE h.id = habit_id AND h.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Users can update their own routine steps" ON public.routine_steps;
CREATE POLICY "Users can update their own routine steps"
  ON public.routine_steps FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.routines r
      WHERE r.id = routine_id AND r.user_id = (SELECT auth.uid())
    )
    AND (
      habit_id IS NULL OR EXISTS (
        SELECT 1 FROM public.habits h
        WHERE h.id = habit_id AND h.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Users can delete their own routine steps" ON public.routine_steps;
CREATE POLICY "Users can delete their own routine steps"
  ON public.routine_steps FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Routine Step Logs
DROP POLICY IF EXISTS "Users can view their own routine step logs" ON public.routine_step_logs;
CREATE POLICY "Users can view their own routine step logs"
  ON public.routine_step_logs FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert their own routine step logs" ON public.routine_step_logs;
CREATE POLICY "Users can insert their own routine step logs"
  ON public.routine_step_logs FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.routine_steps s
      WHERE s.id = routine_step_id
        AND s.routine_id = routine_id
        AND s.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can delete their own routine step logs" ON public.routine_step_logs;
CREATE POLICY "Users can delete their own routine step logs"
  ON public.routine_step_logs FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Tasks (validates optional linked routine ownership)
DROP POLICY IF EXISTS "Users can view their own tasks" ON public.tasks;
CREATE POLICY "Users can view their own tasks"
  ON public.tasks FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can create their own tasks" ON public.tasks;
CREATE POLICY "Users can create their own tasks"
  ON public.tasks FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      routine_id IS NULL OR EXISTS (
        SELECT 1 FROM public.routines r
        WHERE r.id = routine_id AND r.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Users can update their own tasks" ON public.tasks;
CREATE POLICY "Users can update their own tasks"
  ON public.tasks FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      routine_id IS NULL OR EXISTS (
        SELECT 1 FROM public.routines r
        WHERE r.id = routine_id AND r.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Users can delete their own tasks" ON public.tasks;
CREATE POLICY "Users can delete their own tasks"
  ON public.tasks FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);
