-- ============================================================================
-- Migration: 0008_admin_roles_and_audit
-- Description: Adds role ('user' | 'admin') to public.profiles with a strict
--              anti-escalation trigger, plus server-only admin_audit_logs.
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_valid;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_valid CHECK (role IN ('user', 'admin'));

-- Prevent regular authenticated clients from self-escalating their role via REST/RPC
CREATE OR REPLACE FUNCTION public.prevent_self_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    -- Only service_role (server-side admin client) or direct DB admin (SQL Editor) may change roles
    IF COALESCE(auth.role(), '') <> 'service_role'
       AND current_user NOT IN ('postgres', 'supabase_admin') THEN
      RAISE EXCEPTION 'Insufficient privileges to modify profile role';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profiles_role_change ON public.profiles;
CREATE TRIGGER guard_profiles_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_self_role_escalation();

-- ============================================================================
-- Admin Audit Logs (server-only access via service_role; zero client policies)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action text NOT NULL,
  target_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT admin_audit_logs_action_length CHECK (char_length(btrim(action)) BETWEEN 2 AND 80)
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_idx
  ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Note: No RLS policies are granted on admin_audit_logs for anon or authenticated roles.
-- Only the server-side SUPABASE_SECRET_KEY / service_role client can read or write audit logs.
--
-- To promote your first admin user in Supabase SQL Editor:
--   UPDATE public.profiles p
--   SET role = 'admin'
--   FROM auth.users u
--   WHERE p.id = u.id AND u.email = 'your-admin-email@example.com';
