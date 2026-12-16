-- ============================================================================
-- Migration: 0010_expense_friend_requests
-- Description: Friend requests & group invitations for multi-user expense
--              splitting, with automatic email linking and accept/decline RPCs.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.expense_friend_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_name text NOT NULL DEFAULT 'Member',
  sender_email text,
  recipient_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_email text NOT NULL,
  recipient_name text,
  group_id uuid REFERENCES public.expense_groups(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT expense_friend_requests_status_valid CHECK (
    status IN ('pending', 'accepted', 'declined')
  ),
  CONSTRAINT expense_friend_requests_email_valid CHECK (
    char_length(btrim(recipient_email)) BETWEEN 3 AND 254
  )
);

CREATE INDEX IF NOT EXISTS expense_friend_requests_sender_idx
  ON public.expense_friend_requests (sender_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS expense_friend_requests_recipient_idx
  ON public.expense_friend_requests (recipient_id, status, created_at DESC)
  WHERE recipient_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS expense_friend_requests_recipient_email_idx
  ON public.expense_friend_requests (lower(recipient_email), status);

-- Prevent duplicate pending requests between the same sender & email (per group or general)
CREATE UNIQUE INDEX IF NOT EXISTS expense_friend_requests_pending_uidx
  ON public.expense_friend_requests (
    sender_id,
    lower(recipient_email),
    COALESCE(group_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  WHERE status = 'pending';

DROP TRIGGER IF EXISTS set_expense_friend_requests_updated_at ON public.expense_friend_requests;
CREATE TRIGGER set_expense_friend_requests_updated_at
  BEFORE UPDATE ON public.expense_friend_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Populate sender metadata & auto-resolve recipient_id by email
CREATE OR REPLACE FUNCTION public.prepare_expense_friend_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sender_email text;
  v_sender_name text;
  v_recipient_id uuid;
  v_recipient_name text;
BEGIN
  NEW.recipient_email := lower(btrim(NEW.recipient_email));

  IF TG_OP = 'INSERT' THEN
    SELECT u.email INTO v_sender_email
    FROM auth.users u
    WHERE u.id = NEW.sender_id
    LIMIT 1;

    SELECT COALESCE(NULLIF(btrim(p.full_name), ''), NULLIF(btrim(p.username), ''), 'Member')
    INTO v_sender_name
    FROM public.profiles p
    WHERE p.id = NEW.sender_id
    LIMIT 1;

    NEW.sender_email := lower(btrim(v_sender_email));
    NEW.sender_name := COALESCE(v_sender_name, 'Member');

    IF NEW.sender_email IS NOT NULL AND NEW.sender_email = NEW.recipient_email THEN
      RAISE EXCEPTION 'You cannot send a friend request to yourself.';
    END IF;
  END IF;

  IF NEW.recipient_id IS NULL THEN
    SELECT u.id INTO v_recipient_id
    FROM auth.users u
    WHERE lower(u.email) = NEW.recipient_email
    LIMIT 1;

    NEW.recipient_id := v_recipient_id;
  END IF;

  IF NEW.recipient_id IS NOT NULL AND (NEW.recipient_name IS NULL OR btrim(NEW.recipient_name) = '') THEN
    SELECT COALESCE(NULLIF(btrim(p.full_name), ''), NULLIF(btrim(p.username), ''))
    INTO v_recipient_name
    FROM public.profiles p
    WHERE p.id = NEW.recipient_id
    LIMIT 1;

    IF v_recipient_name IS NOT NULL THEN
      NEW.recipient_name := v_recipient_name;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_expense_friend_request_before_write ON public.expense_friend_requests;
CREATE TRIGGER on_expense_friend_request_before_write
  BEFORE INSERT OR UPDATE ON public.expense_friend_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_expense_friend_request();

-- When a new profile is created, link any pending friend requests or group members matching their email
CREATE OR REPLACE FUNCTION public.link_pending_invites_for_new_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
BEGIN
  SELECT lower(btrim(u.email)) INTO v_email
  FROM auth.users u
  WHERE u.id = NEW.id
  LIMIT 1;

  IF v_email IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.expense_friend_requests
  SET recipient_id = NEW.id,
      recipient_name = COALESCE(
        NULLIF(btrim(recipient_name), ''),
        NULLIF(btrim(NEW.full_name), ''),
        NULLIF(btrim(NEW.username), '')
      )
  WHERE lower(recipient_email) = v_email
    AND recipient_id IS NULL;

  UPDATE public.expense_group_members
  SET linked_user_id = NEW.id
  WHERE lower(email) = v_email
    AND linked_user_id IS NULL;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_created_link_invites ON public.profiles;
CREATE TRIGGER on_profile_created_link_invites
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.link_pending_invites_for_new_profile();

-- Accept a friend request (and automatically join the invited group if group_id is set)
CREATE OR REPLACE FUNCTION public.accept_expense_friend_request(p_request_id uuid)
RETURNS public.expense_friend_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_req public.expense_friend_requests;
  v_display_name text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT lower(btrim(u.email)) INTO v_email
  FROM auth.users u
  WHERE u.id = v_uid
  LIMIT 1;

  SELECT * INTO v_req
  FROM public.expense_friend_requests
  WHERE id = p_request_id
    AND (recipient_id = v_uid OR lower(recipient_email) = v_email)
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Friend request not found.';
  END IF;

  SELECT COALESCE(
    NULLIF(btrim(p.full_name), ''),
    NULLIF(btrim(p.username), ''),
    split_part(v_email, '@', 1),
    'Friend'
  )
  INTO v_display_name
  FROM public.profiles p
  WHERE p.id = v_uid
  LIMIT 1;

  UPDATE public.expense_friend_requests
  SET status = 'accepted',
      recipient_id = v_uid,
      recipient_name = COALESCE(NULLIF(btrim(recipient_name), ''), v_display_name)
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  -- If the request included a group invite, add/link the recipient into that group
  IF v_req.group_id IS NOT NULL THEN
    UPDATE public.expense_group_members
    SET linked_user_id = v_uid
    WHERE group_id = v_req.group_id
      AND (linked_user_id = v_uid OR lower(email) = v_email);

    IF NOT FOUND THEN
      INSERT INTO public.expense_group_members (
        group_id,
        added_by,
        linked_user_id,
        display_name,
        email,
        is_self
      )
      VALUES (
        v_req.group_id,
        v_req.sender_id,
        v_uid,
        COALESCE(v_display_name, 'Friend'),
        v_email,
        false
      )
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  RETURN v_req;
END;
$$;

-- Decline a friend request
CREATE OR REPLACE FUNCTION public.decline_expense_friend_request(p_request_id uuid)
RETURNS public.expense_friend_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_req public.expense_friend_requests;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT lower(btrim(u.email)) INTO v_email
  FROM auth.users u
  WHERE u.id = v_uid
  LIMIT 1;

  UPDATE public.expense_friend_requests
  SET status = 'declined',
      recipient_id = v_uid
  WHERE id = p_request_id
    AND (recipient_id = v_uid OR lower(recipient_email) = v_email)
  RETURNING * INTO v_req;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Friend request not found.';
  END IF;

  RETURN v_req;
END;
$$;

-- ============================================================================
-- Row Level Security
-- ============================================================================
ALTER TABLE public.expense_friend_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own friend requests" ON public.expense_friend_requests;
CREATE POLICY "Users can view own friend requests"
  ON public.expense_friend_requests FOR SELECT
  USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
    OR lower(recipient_email) = lower(COALESCE(auth.jwt()->>'email', ''))
  );

DROP POLICY IF EXISTS "Users can send friend requests" ON public.expense_friend_requests;
CREATE POLICY "Users can send friend requests"
  ON public.expense_friend_requests FOR INSERT
  WITH CHECK (sender_id = auth.uid());

DROP POLICY IF EXISTS "Recipients can respond to friend requests" ON public.expense_friend_requests;
CREATE POLICY "Recipients can respond to friend requests"
  ON public.expense_friend_requests FOR UPDATE
  USING (
    recipient_id = auth.uid()
    OR lower(recipient_email) = lower(COALESCE(auth.jwt()->>'email', ''))
  )
  WITH CHECK (
    recipient_id = auth.uid()
    OR lower(recipient_email) = lower(COALESCE(auth.jwt()->>'email', ''))
  );

DROP POLICY IF EXISTS "Senders can cancel pending friend requests" ON public.expense_friend_requests;
CREATE POLICY "Senders can cancel pending friend requests"
  ON public.expense_friend_requests FOR DELETE
  USING (sender_id = auth.uid());
