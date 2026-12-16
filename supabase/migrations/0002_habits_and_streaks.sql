-- ============================================================================
-- Migration: 0002_habits_and_streaks
-- Description: Creates public.habits, public.habit_logs, and public.habit_streaks
--              with atomic PostgreSQL streak recalculation and strict RLS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.habits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'general',
  color text NOT NULL DEFAULT '#4F46E5',
  icon text NOT NULL DEFAULT 'flame',
  habit_type text NOT NULL DEFAULT 'boolean',
  target_value numeric(10, 2) NOT NULL DEFAULT 1,
  unit text,
  frequency_type text NOT NULL DEFAULT 'daily',
  scheduled_days smallint[] NOT NULL DEFAULT ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[],
  weekly_target_count smallint NOT NULL DEFAULT 7,
  sort_order integer NOT NULL DEFAULT 0,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT habits_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 100),
  CONSTRAINT habits_description_length CHECK (description IS NULL OR char_length(description) <= 500),
  CONSTRAINT habits_category_valid CHECK (
    category IN ('health', 'fitness', 'mindset', 'learning', 'work', 'general')
  ),
  CONSTRAINT habits_color_hex CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  CONSTRAINT habits_type_valid CHECK (habit_type IN ('boolean', 'quantitative')),
  CONSTRAINT habits_target_positive CHECK (target_value > 0),
  CONSTRAINT habits_frequency_valid CHECK (
    frequency_type IN ('daily', 'specific_days', 'weekly_target')
  ),
  CONSTRAINT habits_scheduled_days_valid CHECK (
    scheduled_days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]
    AND cardinality(scheduled_days) >= 1
  ),
  CONSTRAINT habits_weekly_target_range CHECK (weekly_target_count BETWEEN 1 AND 7)
);

CREATE INDEX IF NOT EXISTS habits_user_active_order_idx
  ON public.habits (user_id, is_archived, sort_order, created_at);

DROP TRIGGER IF EXISTS set_habits_updated_at ON public.habits;
CREATE TRIGGER set_habits_updated_at
  BEFORE UPDATE ON public.habits
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Habit Logs (one row per habit per logical calendar date)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.habit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  habit_id uuid NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  completed_value numeric(10, 2) NOT NULL DEFAULT 0,
  is_completed boolean NOT NULL DEFAULT false,
  note text,
  logged_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT habit_logs_value_nonnegative CHECK (completed_value >= 0),
  CONSTRAINT habit_logs_note_length CHECK (note IS NULL OR char_length(note) <= 500),
  CONSTRAINT habit_logs_habit_date_uniq UNIQUE (habit_id, log_date)
);

CREATE INDEX IF NOT EXISTS habit_logs_user_date_idx
  ON public.habit_logs (user_id, log_date DESC);

CREATE INDEX IF NOT EXISTS habit_logs_habit_completed_date_idx
  ON public.habit_logs (habit_id, log_date DESC)
  WHERE is_completed = true;

-- ============================================================================
-- Habit Streaks (materialized & atomically maintained by triggers)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.habit_streaks (
  habit_id uuid PRIMARY KEY REFERENCES public.habits(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_streak integer NOT NULL DEFAULT 0,
  longest_streak integer NOT NULL DEFAULT 0,
  last_completed_date date,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT habit_streaks_nonnegative CHECK (
    current_streak >= 0 AND longest_streak >= 0
  )
);

CREATE INDEX IF NOT EXISTS habit_streaks_user_idx
  ON public.habit_streaks (user_id);

-- Provision an initial streak row whenever a habit is created
CREATE OR REPLACE FUNCTION public.handle_new_habit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.habit_streaks (habit_id, user_id, current_streak, longest_streak, last_completed_date)
  VALUES (NEW.id, NEW.user_id, 0, 0, NULL)
  ON CONFLICT (habit_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_habit_created ON public.habits;
CREATE TRIGGER on_habit_created
  AFTER INSERT ON public.habits
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_habit();

-- Atomically recalculate current_streak, longest_streak, and last_completed_date
-- Respects user's profile timezone, day_start_hour, and habit scheduled_days.
CREATE OR REPLACE FUNCTION public.recalculate_habit_streak(p_habit_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_frequency_type text;
  v_scheduled_days smallint[];
  v_weekly_target smallint;
  v_created_date date;
  v_timezone text;
  v_day_start_hour smallint;
  v_today date;
  v_last_completed date;
  v_min_date date;
  v_max_date date;
  v_cursor date;
  v_dow smallint;
  v_is_done boolean;
  v_run integer := 0;
  v_longest integer := 0;
  v_current integer := 0;
  v_completed_dates date[];
  v_week_start date;
  v_week_count integer;
  v_current_week_start date;
  v_week_cursor date;
BEGIN
  SELECT
    h.user_id,
    h.frequency_type,
    h.scheduled_days,
    h.weekly_target_count,
    COALESCE(p.timezone, 'UTC'),
    COALESCE(p.day_start_hour, 0)
  INTO
    v_user_id,
    v_frequency_type,
    v_scheduled_days,
    v_weekly_target,
    v_timezone,
    v_day_start_hour
  FROM public.habits h
  JOIN public.profiles p ON p.id = h.user_id
  WHERE h.id = p_habit_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Logical "today" in the user's configured timezone and day_start_hour
  BEGIN
    v_today := ((now() AT TIME ZONE v_timezone) - make_interval(hours => v_day_start_hour))::date;
  EXCEPTION WHEN OTHERS THEN
    v_today := ((now() AT TIME ZONE 'UTC') - make_interval(hours => v_day_start_hour))::date;
  END;

  SELECT
    ARRAY_AGG(hl.log_date ORDER BY hl.log_date ASC),
    MAX(hl.log_date),
    MIN(hl.log_date)
  INTO v_completed_dates, v_last_completed, v_min_date
  FROM public.habit_logs hl
  WHERE hl.habit_id = p_habit_id
    AND hl.is_completed = true;

  IF v_completed_dates IS NULL OR array_length(v_completed_dates, 1) IS NULL THEN
    INSERT INTO public.habit_streaks (habit_id, user_id, current_streak, longest_streak, last_completed_date, updated_at)
    VALUES (p_habit_id, v_user_id, 0, 0, NULL, timezone('utc', now()))
    ON CONFLICT (habit_id) DO UPDATE
      SET current_streak = 0,
          longest_streak = 0,
          last_completed_date = NULL,
          updated_at = timezone('utc', now());
    RETURN;
  END IF;

  IF v_frequency_type = 'weekly_target' THEN
    -- Streak measured in consecutive ISO weeks (Mon..Sun) meeting weekly_target_count
    v_current_week_start := date_trunc('week', v_today::timestamp)::date;
    v_week_cursor := date_trunc('week', v_min_date::timestamp)::date;
    v_max_date := GREATEST(v_current_week_start, date_trunc('week', v_last_completed::timestamp)::date);

    v_run := 0;
    v_longest := 0;
    WHILE v_week_cursor <= v_max_date LOOP
      SELECT COUNT(*) INTO v_week_count
      FROM unnest(v_completed_dates) AS d
      WHERE d >= v_week_cursor AND d < (v_week_cursor + 7);

      IF v_week_count >= v_weekly_target THEN
        v_run := v_run + 1;
        IF v_run > v_longest THEN
          v_longest := v_run;
        END IF;
      ELSE
        -- Do not break current streak yet if we are evaluating the in-progress current week
        IF v_week_cursor < v_current_week_start THEN
          v_run := 0;
        END IF;
      END IF;
      v_week_cursor := v_week_cursor + 7;
    END LOOP;

    -- Compute active weekly streak backwards from current week
    v_current := 0;
    v_week_cursor := v_current_week_start;
    SELECT COUNT(*) INTO v_week_count
    FROM unnest(v_completed_dates) AS d
    WHERE d >= v_week_cursor AND d < (v_week_cursor + 7);

    IF v_week_count >= v_weekly_target THEN
      v_current := 1;
      v_week_cursor := v_week_cursor - 7;
    ELSE
      v_week_cursor := v_week_cursor - 7;
    END IF;

    WHILE v_week_cursor >= date_trunc('week', v_min_date::timestamp)::date LOOP
      SELECT COUNT(*) INTO v_week_count
      FROM unnest(v_completed_dates) AS d
      WHERE d >= v_week_cursor AND d < (v_week_cursor + 7);

      IF v_week_count >= v_weekly_target THEN
        v_current := v_current + 1;
        v_week_cursor := v_week_cursor - 7;
      ELSE
        EXIT;
      END IF;
    END LOOP;
  ELSE
    -- Daily or specific_days: scan consecutive scheduled dates
    v_max_date := GREATEST(v_today, v_last_completed);
    v_cursor := v_min_date;
    v_run := 0;
    v_longest := 0;

    WHILE v_cursor <= v_max_date LOOP
      v_dow := EXTRACT(DOW FROM v_cursor)::smallint;
      v_is_done := (v_cursor = ANY(v_completed_dates));

      IF v_is_done THEN
        v_run := v_run + 1;
        IF v_run > v_longest THEN
          v_longest := v_run;
        END IF;
      ELSIF v_frequency_type = 'daily' OR (v_dow = ANY(v_scheduled_days)) THEN
        -- Only break if strictly before today (allow today to still be completed)
        IF v_cursor < v_today THEN
          v_run := 0;
        END IF;
      END IF;

      v_cursor := v_cursor + 1;
    END LOOP;

    -- Walk backwards from today for current_streak
    v_current := 0;
    v_cursor := v_today;

    -- Handle today: if completed, include it; if not completed yet, step to yesterday without breaking
    IF v_today = ANY(v_completed_dates) THEN
      v_current := 1;
    END IF;
    v_cursor := v_today - 1;

    WHILE v_cursor >= v_min_date LOOP
      v_dow := EXTRACT(DOW FROM v_cursor)::smallint;
      v_is_done := (v_cursor = ANY(v_completed_dates));

      IF v_is_done THEN
        v_current := v_current + 1;
      ELSIF v_frequency_type = 'daily' OR (v_dow = ANY(v_scheduled_days)) THEN
        EXIT;
      END IF;

      v_cursor := v_cursor - 1;
    END LOOP;
  END IF;

  INSERT INTO public.habit_streaks (
    habit_id,
    user_id,
    current_streak,
    longest_streak,
    last_completed_date,
    updated_at
  )
  VALUES (
    p_habit_id,
    v_user_id,
    v_current,
    GREATEST(v_longest, v_current),
    v_last_completed,
    timezone('utc', now())
  )
  ON CONFLICT (habit_id) DO UPDATE
    SET current_streak = EXCLUDED.current_streak,
        longest_streak = EXCLUDED.longest_streak,
        last_completed_date = EXCLUDED.last_completed_date,
        updated_at = timezone('utc', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_recalculate_habit_streak()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_habit_streak(OLD.habit_id);
    RETURN OLD;
  ELSE
    PERFORM public.recalculate_habit_streak(NEW.habit_id);
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS on_habit_log_changed ON public.habit_logs;
CREATE TRIGGER on_habit_log_changed
  AFTER INSERT OR UPDATE OR DELETE ON public.habit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_recalculate_habit_streak();

CREATE OR REPLACE FUNCTION public.trigger_recalculate_habit_streak_on_habit_edit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.frequency_type IS DISTINCT FROM OLD.frequency_type
     OR NEW.scheduled_days IS DISTINCT FROM OLD.scheduled_days
     OR NEW.weekly_target_count IS DISTINCT FROM OLD.weekly_target_count THEN
    PERFORM public.recalculate_habit_streak(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_habit_schedule_changed ON public.habits;
CREATE TRIGGER on_habit_schedule_changed
  AFTER UPDATE ON public.habits
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_recalculate_habit_streak_on_habit_edit();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_streaks ENABLE ROW LEVEL SECURITY;

-- Habits policies
DROP POLICY IF EXISTS "Users can view their own habits" ON public.habits;
CREATE POLICY "Users can view their own habits"
  ON public.habits FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can create their own habits" ON public.habits;
CREATE POLICY "Users can create their own habits"
  ON public.habits FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update their own habits" ON public.habits;
CREATE POLICY "Users can update their own habits"
  ON public.habits FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete their own habits" ON public.habits;
CREATE POLICY "Users can delete their own habits"
  ON public.habits FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Habit logs policies (also validates parent habit ownership)
DROP POLICY IF EXISTS "Users can view their own habit logs" ON public.habit_logs;
CREATE POLICY "Users can view their own habit logs"
  ON public.habit_logs FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert their own habit logs" ON public.habit_logs;
CREATE POLICY "Users can insert their own habit logs"
  ON public.habit_logs FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.habits h
      WHERE h.id = habit_id AND h.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can update their own habit logs" ON public.habit_logs;
CREATE POLICY "Users can update their own habit logs"
  ON public.habit_logs FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.habits h
      WHERE h.id = habit_id AND h.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can delete their own habit logs" ON public.habit_logs;
CREATE POLICY "Users can delete their own habit logs"
  ON public.habit_logs FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Habit streaks policies (read-only for authenticated users; triggers maintain values)
DROP POLICY IF EXISTS "Users can view their own habit streaks" ON public.habit_streaks;
CREATE POLICY "Users can view their own habit streaks"
  ON public.habit_streaks FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
