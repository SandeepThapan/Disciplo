-- ============================================================================
-- Migration: 0005_reminders
-- Description: Creates public.reminders for custom habit, routine, task, and
--              general discipline reminders with strict ownership RLS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL DEFAULT 'general',
  target_id uuid,
  title text NOT NULL,
  body text,
  reminder_time time NOT NULL,
  days_of_week smallint[] NOT NULL DEFAULT ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[],
  is_enabled boolean NOT NULL DEFAULT true,
  timezone text NOT NULL DEFAULT 'UTC',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT reminders_target_type_valid CHECK (
    target_type IN ('habit', 'routine', 'task', 'general')
  ),
  CONSTRAINT reminders_target_consistency CHECK (
    (target_type = 'general' AND target_id IS NULL)
    OR (target_type <> 'general' AND target_id IS NOT NULL)
  ),
  CONSTRAINT reminders_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 100),
  CONSTRAINT reminders_body_length CHECK (body IS NULL OR char_length(body) <= 300),
  CONSTRAINT reminders_days_valid CHECK (
    days_of_week <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]
    AND cardinality(days_of_week) >= 1
  )
);

CREATE INDEX IF NOT EXISTS reminders_user_enabled_time_idx
  ON public.reminders (user_id, is_enabled, reminder_time);

DROP TRIGGER IF EXISTS set_reminders_updated_at ON public.reminders;
CREATE TRIGGER set_reminders_updated_at
  BEFORE UPDATE ON public.reminders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own reminders" ON public.reminders;
CREATE POLICY "Users can view their own reminders"
  ON public.reminders FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can create their own reminders" ON public.reminders;
CREATE POLICY "Users can create their own reminders"
  ON public.reminders FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      target_type = 'general'
      OR (
        target_type = 'habit' AND EXISTS (
          SELECT 1 FROM public.habits h
          WHERE h.id = target_id AND h.user_id = (SELECT auth.uid())
        )
      )
      OR (
        target_type = 'routine' AND EXISTS (
          SELECT 1 FROM public.routines r
          WHERE r.id = target_id AND r.user_id = (SELECT auth.uid())
        )
      )
      OR (
        target_type = 'task' AND EXISTS (
          SELECT 1 FROM public.tasks t
          WHERE t.id = target_id AND t.user_id = (SELECT auth.uid())
        )
      )
    )
  );

DROP POLICY IF EXISTS "Users can update their own reminders" ON public.reminders;
CREATE POLICY "Users can update their own reminders"
  ON public.reminders FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      target_type = 'general'
      OR (
        target_type = 'habit' AND EXISTS (
          SELECT 1 FROM public.habits h
          WHERE h.id = target_id AND h.user_id = (SELECT auth.uid())
        )
      )
      OR (
        target_type = 'routine' AND EXISTS (
          SELECT 1 FROM public.routines r
          WHERE r.id = target_id AND r.user_id = (SELECT auth.uid())
        )
      )
      OR (
        target_type = 'task' AND EXISTS (
          SELECT 1 FROM public.tasks t
          WHERE t.id = target_id AND t.user_id = (SELECT auth.uid())
        )
      )
    )
  );

DROP POLICY IF EXISTS "Users can delete their own reminders" ON public.reminders;
CREATE POLICY "Users can delete their own reminders"
  ON public.reminders FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);
