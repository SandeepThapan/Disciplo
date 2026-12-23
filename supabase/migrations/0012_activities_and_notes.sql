-- ============================================================================
-- Migration: 0012_activities_and_notes
-- Description: Creates public.daily_activities (what the user did, per day) and
--              public.notes (free-form personal notes), both private per user.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.daily_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'other',
  activity_date date NOT NULL,
  start_time time,
  duration_minutes integer,
  details text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT daily_activities_title_length CHECK (
    char_length(btrim(title)) BETWEEN 1 AND 160
  ),
  CONSTRAINT daily_activities_category_valid CHECK (
    category IN ('work', 'study', 'health', 'home', 'social', 'rest', 'other')
  ),
  CONSTRAINT daily_activities_duration_range CHECK (
    duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 1440
  ),
  CONSTRAINT daily_activities_details_length CHECK (
    details IS NULL OR char_length(details) <= 1000
  )
);

CREATE INDEX IF NOT EXISTS daily_activities_user_date_idx
  ON public.daily_activities (user_id, activity_date DESC);

DROP TRIGGER IF EXISTS set_daily_activities_updated_at ON public.daily_activities;
CREATE TRIGGER set_daily_activities_updated_at
  BEFORE UPDATE ON public.daily_activities
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT notes_title_length CHECK (char_length(title) <= 160),
  CONSTRAINT notes_body_length CHECK (char_length(body) <= 10000),
  CONSTRAINT notes_not_empty CHECK (
    char_length(btrim(title)) > 0 OR char_length(btrim(body)) > 0
  )
);

CREATE INDEX IF NOT EXISTS notes_user_updated_idx
  ON public.notes (user_id, is_pinned DESC, updated_at DESC);

DROP TRIGGER IF EXISTS set_notes_updated_at ON public.notes;
CREATE TRIGGER set_notes_updated_at
  BEFORE UPDATE ON public.notes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.daily_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_activities TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;

DROP POLICY IF EXISTS "Users manage their own activities" ON public.daily_activities;
CREATE POLICY "Users manage their own activities"
  ON public.daily_activities FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage their own notes" ON public.notes;
CREATE POLICY "Users manage their own notes"
  ON public.notes FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
