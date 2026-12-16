-- ============================================================================
-- Migration: 0006_analytics_rpcs
-- Description: Adds SECURITY INVOKER RPC public.get_period_analytics to
--              aggregate Daily, Weekly, and Monthly productivity reports
--              without N+1 queries while honoring all RLS policies.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_period_analytics(
  p_start_date date,
  p_end_date date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_focus_goal integer := 120;
  v_daily_series jsonb;
  v_habit_breakdown jsonb;
  v_category_breakdown jsonb;
  v_summary jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_end_date < p_start_date THEN
    RAISE EXCEPTION 'End date must be on or after start date';
  END IF;

  IF (p_end_date - p_start_date) > 366 THEN
    RAISE EXCEPTION 'Date range cannot exceed 366 days';
  END IF;

  SELECT COALESCE(p.daily_focus_goal_minutes, 120)
  INTO v_focus_goal
  FROM public.profiles p
  WHERE p.id = v_user_id;

  v_focus_goal := GREATEST(15, COALESCE(v_focus_goal, 120));

  WITH dates AS (
    SELECT generate_series(p_start_date, p_end_date, interval '1 day')::date AS d
  ),
  active_habits AS (
    SELECT h.*
    FROM public.habits h
    WHERE h.user_id = v_user_id
      AND h.is_archived = false
  ),
  habit_day_stats AS (
    SELECT
      dt.d,
      COUNT(ah.id) FILTER (
        WHERE ah.created_at::date <= dt.d
          AND (
            ah.frequency_type IN ('daily', 'weekly_target')
            OR (EXTRACT(DOW FROM dt.d)::smallint = ANY(ah.scheduled_days))
          )
      )::integer AS habits_scheduled,
      COUNT(hl.id) FILTER (WHERE hl.is_completed = true)::integer AS habits_completed
    FROM dates dt
    LEFT JOIN active_habits ah ON ah.created_at::date <= dt.d
    LEFT JOIN public.habit_logs hl
      ON hl.habit_id = ah.id
      AND hl.log_date = dt.d
      AND hl.user_id = v_user_id
    GROUP BY dt.d
  ),
  active_routines AS (
    SELECT r.id, r.scheduled_days, r.created_at
    FROM public.routines r
    WHERE r.user_id = v_user_id
      AND r.is_active = true
  ),
  routine_day_stats AS (
    SELECT
      dt.d,
      COUNT(rs.id) FILTER (
        WHERE ar.created_at::date <= dt.d
          AND (EXTRACT(DOW FROM dt.d)::smallint = ANY(ar.scheduled_days))
      )::integer AS steps_scheduled,
      COUNT(rsl.id)::integer AS steps_completed
    FROM dates dt
    LEFT JOIN active_routines ar ON ar.created_at::date <= dt.d
    LEFT JOIN public.routine_steps rs ON rs.routine_id = ar.id
    LEFT JOIN public.routine_step_logs rsl
      ON rsl.routine_step_id = rs.id
      AND rsl.log_date = dt.d
      AND rsl.user_id = v_user_id
    GROUP BY dt.d
  ),
  task_day_stats AS (
    SELECT
      dt.d,
      COUNT(t.id) FILTER (
        WHERE t.status = 'completed'
          AND t.completed_at IS NOT NULL
          AND t.completed_at::date = dt.d
      )::integer AS tasks_completed
    FROM dates dt
    LEFT JOIN public.tasks t ON t.user_id = v_user_id
    GROUP BY dt.d
  ),
  focus_day_stats AS (
    SELECT
      dt.d,
      COALESCE(
        ROUND(
          SUM(fs.actual_duration_sec) FILTER (
            WHERE fs.status = 'completed'
              AND fs.mode IN ('pomodoro', 'deep_work')
          ) / 60.0
        ),
        0
      )::integer AS focus_minutes
    FROM dates dt
    LEFT JOIN public.focus_sessions fs
      ON fs.user_id = v_user_id
      AND fs.session_date = dt.d
    GROUP BY dt.d
  ),
  combined_days AS (
    SELECT
      dt.d AS date,
      hds.habits_scheduled,
      hds.habits_completed,
      rds.steps_scheduled AS routine_steps_scheduled,
      rds.steps_completed AS routine_steps_completed,
      tds.tasks_completed,
      fds.focus_minutes,
      (
        CASE
          WHEN (
            (CASE WHEN hds.habits_scheduled > 0 THEN 50 ELSE 0 END) +
            (CASE WHEN rds.steps_scheduled > 0 THEN 25 ELSE 0 END) +
            25
          ) = 0 THEN 0
          ELSE LEAST(
            100,
            ROUND(
              (
                (CASE WHEN hds.habits_scheduled > 0
                  THEN LEAST(1.0, hds.habits_completed::numeric / hds.habits_scheduled) * 50
                  ELSE 0 END) +
                (CASE WHEN rds.steps_scheduled > 0
                  THEN LEAST(1.0, rds.steps_completed::numeric / rds.steps_scheduled) * 25
                  ELSE 0 END) +
                (LEAST(1.0, fds.focus_minutes::numeric / v_focus_goal) * 25)
              ) * 100.0 /
              NULLIF(
                (CASE WHEN hds.habits_scheduled > 0 THEN 50 ELSE 0 END) +
                (CASE WHEN rds.steps_scheduled > 0 THEN 25 ELSE 0 END) +
                25,
                0
              )
            )
          )
        END
      )::integer AS discipline_score
    FROM dates dt
    JOIN habit_day_stats hds ON hds.d = dt.d
    JOIN routine_day_stats rds ON rds.d = dt.d
    JOIN task_day_stats tds ON tds.d = dt.d
    JOIN focus_day_stats fds ON fds.d = dt.d
    ORDER BY dt.d ASC
  )
  SELECT
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'date', cd.date,
          'habits_scheduled', cd.habits_scheduled,
          'habits_completed', cd.habits_completed,
          'routine_steps_scheduled', cd.routine_steps_scheduled,
          'routine_steps_completed', cd.routine_steps_completed,
          'tasks_completed', cd.tasks_completed,
          'focus_minutes', cd.focus_minutes,
          'discipline_score', cd.discipline_score
        )
        ORDER BY cd.date ASC
      ),
      '[]'::jsonb
    ),
    jsonb_build_object(
      'total_habits_scheduled', COALESCE(SUM(cd.habits_scheduled), 0),
      'total_habits_completed', COALESCE(SUM(cd.habits_completed), 0),
      'habit_completion_rate',
        CASE
          WHEN COALESCE(SUM(cd.habits_scheduled), 0) = 0 THEN 0
          ELSE ROUND(
            (SUM(cd.habits_completed)::numeric / SUM(cd.habits_scheduled)) * 100
          )::integer
        END,
      'total_routine_steps_scheduled', COALESCE(SUM(cd.routine_steps_scheduled), 0),
      'total_routine_steps_completed', COALESCE(SUM(cd.routine_steps_completed), 0),
      'total_tasks_completed', COALESCE(SUM(cd.tasks_completed), 0),
      'total_focus_minutes', COALESCE(SUM(cd.focus_minutes), 0),
      'average_discipline_score', COALESCE(ROUND(AVG(cd.discipline_score)), 0)::integer,
      'focus_goal_minutes', v_focus_goal
    )
  INTO v_daily_series, v_summary
  FROM combined_days cd;

  -- Per-habit breakdown for the period
  WITH dates AS (
    SELECT generate_series(p_start_date, p_end_date, interval '1 day')::date AS d
  ),
  per_habit AS (
    SELECT
      h.id AS habit_id,
      h.title,
      h.category,
      h.color,
      COUNT(dt.d) FILTER (
        WHERE h.created_at::date <= dt.d
          AND (
            h.frequency_type IN ('daily', 'weekly_target')
            OR (EXTRACT(DOW FROM dt.d)::smallint = ANY(h.scheduled_days))
          )
      )::integer AS scheduled_count,
      COUNT(hl.id) FILTER (WHERE hl.is_completed = true)::integer AS completed_count,
      COALESCE(hs.current_streak, 0)::integer AS current_streak,
      COALESCE(hs.longest_streak, 0)::integer AS longest_streak
    FROM public.habits h
    LEFT JOIN public.habit_streaks hs ON hs.habit_id = h.id
    CROSS JOIN dates dt
    LEFT JOIN public.habit_logs hl
      ON hl.habit_id = h.id
      AND hl.log_date = dt.d
      AND hl.user_id = v_user_id
    WHERE h.user_id = v_user_id
      AND h.is_archived = false
    GROUP BY h.id, h.title, h.category, h.color, hs.current_streak, hs.longest_streak
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'habit_id', ph.habit_id,
        'title', ph.title,
        'category', ph.category,
        'color', ph.color,
        'scheduled_count', ph.scheduled_count,
        'completed_count', ph.completed_count,
        'completion_rate',
          CASE
            WHEN ph.scheduled_count = 0 THEN 0
            ELSE LEAST(100, ROUND((ph.completed_count::numeric / ph.scheduled_count) * 100))::integer
          END,
        'current_streak', ph.current_streak,
        'longest_streak', ph.longest_streak
      )
      ORDER BY
        CASE WHEN ph.scheduled_count = 0 THEN 0 ELSE ph.completed_count::numeric / ph.scheduled_count END DESC,
        ph.current_streak DESC
    ),
    '[]'::jsonb
  )
  INTO v_habit_breakdown
  FROM per_habit ph;

  -- Category breakdown of completed habit check-ins
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'category', cat.category,
        'completed_count', cat.completed_count
      )
      ORDER BY cat.completed_count DESC
    ),
    '[]'::jsonb
  )
  INTO v_category_breakdown
  FROM (
    SELECT
      h.category,
      COUNT(hl.id)::integer AS completed_count
    FROM public.habit_logs hl
    JOIN public.habits h ON h.id = hl.habit_id
    WHERE hl.user_id = v_user_id
      AND hl.is_completed = true
      AND hl.log_date BETWEEN p_start_date AND p_end_date
    GROUP BY h.category
  ) cat;

  RETURN jsonb_build_object(
    'start_date', p_start_date,
    'end_date', p_end_date,
    'summary', v_summary,
    'daily_series', v_daily_series,
    'habit_breakdown', v_habit_breakdown,
    'category_breakdown', v_category_breakdown
  );
END;
$$;
