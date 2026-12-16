-- ============================================================================
-- Migration: 0007_social_usage_tracking
-- Description: Creates public.app_usage_limits and public.app_usage_logs for
--              social media usage limits, daily logging, and future native
--              Screen Time / UsageStats / browser extension ingestion.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.app_usage_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'other',
  display_name text NOT NULL,
  daily_limit_minutes integer NOT NULL DEFAULT 30,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT app_usage_limits_platform_valid CHECK (
    platform IN ('instagram', 'tiktok', 'youtube', 'x', 'reddit', 'facebook', 'snapchat', 'other')
  ),
  CONSTRAINT app_usage_limits_name_length CHECK (
    char_length(btrim(display_name)) BETWEEN 1 AND 60
  ),
  CONSTRAINT app_usage_limits_minutes_range CHECK (
    daily_limit_minutes BETWEEN 5 AND 600
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS app_usage_limits_user_name_uidx
  ON public.app_usage_limits (user_id, lower(display_name));

DROP TRIGGER IF EXISTS set_app_usage_limits_updated_at ON public.app_usage_limits;
CREATE TRIGGER set_app_usage_limits_updated_at
  BEFORE UPDATE ON public.app_usage_limits
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Daily App Usage Logs
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.app_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  limit_id uuid REFERENCES public.app_usage_limits(id) ON DELETE SET NULL,
  platform text NOT NULL DEFAULT 'other',
  app_name text NOT NULL,
  log_date date NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT 'manual',
  note text,
  logged_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT app_usage_logs_platform_valid CHECK (
    platform IN ('instagram', 'tiktok', 'youtube', 'x', 'reddit', 'facebook', 'snapchat', 'other')
  ),
  CONSTRAINT app_usage_logs_name_length CHECK (
    char_length(btrim(app_name)) BETWEEN 1 AND 60
  ),
  CONSTRAINT app_usage_logs_minutes_range CHECK (
    duration_minutes BETWEEN 0 AND 1440
  ),
  CONSTRAINT app_usage_logs_source_valid CHECK (
    source IN ('manual', 'android_usage_stats', 'ios_screen_time', 'browser_extension')
  ),
  CONSTRAINT app_usage_logs_note_length CHECK (
    note IS NULL OR char_length(note) <= 300
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS app_usage_logs_user_app_date_uidx
  ON public.app_usage_logs (user_id, lower(app_name), log_date);

CREATE INDEX IF NOT EXISTS app_usage_logs_user_date_idx
  ON public.app_usage_logs (user_id, log_date DESC);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.app_usage_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_usage_logs ENABLE ROW LEVEL SECURITY;

-- Usage Limits Policies
DROP POLICY IF EXISTS "Users can view their own usage limits" ON public.app_usage_limits;
CREATE POLICY "Users can view their own usage limits"
  ON public.app_usage_limits FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can create their own usage limits" ON public.app_usage_limits;
CREATE POLICY "Users can create their own usage limits"
  ON public.app_usage_limits FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update their own usage limits" ON public.app_usage_limits;
CREATE POLICY "Users can update their own usage limits"
  ON public.app_usage_limits FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete their own usage limits" ON public.app_usage_limits;
CREATE POLICY "Users can delete their own usage limits"
  ON public.app_usage_limits FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Usage Logs Policies (validates optional limit_id ownership)
DROP POLICY IF EXISTS "Users can view their own usage logs" ON public.app_usage_logs;
CREATE POLICY "Users can view their own usage logs"
  ON public.app_usage_logs FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can create their own usage logs" ON public.app_usage_logs;
CREATE POLICY "Users can create their own usage logs"
  ON public.app_usage_logs FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      limit_id IS NULL OR EXISTS (
        SELECT 1 FROM public.app_usage_limits l
        WHERE l.id = limit_id AND l.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Users can update their own usage logs" ON public.app_usage_logs;
CREATE POLICY "Users can update their own usage logs"
  ON public.app_usage_logs FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      limit_id IS NULL OR EXISTS (
        SELECT 1 FROM public.app_usage_limits l
        WHERE l.id = limit_id AND l.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Users can delete their own usage logs" ON public.app_usage_logs;
CREATE POLICY "Users can delete their own usage logs"
  ON public.app_usage_logs FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);
