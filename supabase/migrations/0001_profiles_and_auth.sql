-- ============================================================================
-- Migration: 0001_profiles_and_auth
-- Description: Creates public.profiles table, automatic profile provisioning
--              on auth.users signup, updated_at trigger, and strict RLS.
-- ============================================================================

-- Reusable trigger function to keep updated_at current
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- User profiles table (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text,
  full_name text,
  avatar_url text,
  timezone text NOT NULL DEFAULT 'UTC',
  day_start_hour smallint NOT NULL DEFAULT 0,
  daily_focus_goal_minutes integer NOT NULL DEFAULT 120,
  theme_preference text NOT NULL DEFAULT 'system',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT profiles_username_format CHECK (
    username IS NULL OR (char_length(username) BETWEEN 3 AND 30 AND username ~ '^[a-zA-Z0-9_]+$')
  ),
  CONSTRAINT profiles_full_name_length CHECK (
    full_name IS NULL OR char_length(full_name) BETWEEN 2 AND 80
  ),
  CONSTRAINT profiles_day_start_hour_range CHECK (
    day_start_hour BETWEEN 0 AND 12
  ),
  CONSTRAINT profiles_focus_goal_range CHECK (
    daily_focus_goal_minutes BETWEEN 15 AND 720
  ),
  CONSTRAINT profiles_theme_preference_valid CHECK (
    theme_preference IN ('system', 'light', 'dark')
  )
);

-- Case-insensitive unique username when set
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_uidx
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;

-- Keep updated_at synchronized on update
DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically provision a profile row whenever a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_timezone text;
BEGIN
  v_full_name := NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), '');
  v_timezone := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'timezone'), ''), 'UTC');

  INSERT INTO public.profiles (id, full_name, timezone)
  VALUES (NEW.id, v_full_name, v_timezone)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);
