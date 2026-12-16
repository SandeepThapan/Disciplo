-- ============================================================================
-- Migration: 0011_private_chat
-- Description: Private 1-on-1 friend chat with email search, chat requests,
--              manual complete deletion, and automatic 24-hour DB expiration.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.private_chat_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requester_name text NOT NULL DEFAULT 'Member',
  requester_email text,
  recipient_name text NOT NULL DEFAULT 'Member',
  recipient_email text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT private_chat_threads_not_self CHECK (requester_id <> recipient_id),
  CONSTRAINT private_chat_threads_status_valid CHECK (
    status IN ('pending', 'accepted', 'declined')
  )
);

-- At most one thread between any pair of users
CREATE UNIQUE INDEX IF NOT EXISTS private_chat_threads_pair_uidx
  ON public.private_chat_threads (
    LEAST(requester_id, recipient_id),
    GREATEST(requester_id, recipient_id)
  );

CREATE INDEX IF NOT EXISTS private_chat_threads_requester_idx
  ON public.private_chat_threads (requester_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS private_chat_threads_recipient_idx
  ON public.private_chat_threads (recipient_id, updated_at DESC);

DROP TRIGGER IF EXISTS set_private_chat_threads_updated_at ON public.private_chat_threads;
CREATE TRIGGER set_private_chat_threads_updated_at
  BEFORE UPDATE ON public.private_chat_threads
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Private Chat Messages (24-hour auto-expiration in DB)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.private_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.private_chat_threads(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  expires_at timestamptz NOT NULL DEFAULT (timezone('utc', now()) + interval '24 hours'),

  CONSTRAINT private_chat_messages_body_valid CHECK (
    char_length(btrim(body)) BETWEEN 1 AND 2000
  )
);

CREATE INDEX IF NOT EXISTS private_chat_messages_thread_idx
  ON public.private_chat_messages (thread_id, created_at ASC);

CREATE INDEX IF NOT EXISTS private_chat_messages_expires_idx
  ON public.private_chat_messages (expires_at);

-- Populate requester/recipient names & emails on insert
CREATE OR REPLACE FUNCTION public.prepare_private_chat_thread()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req_email text;
  v_req_name text;
  v_rec_email text;
  v_rec_name text;
BEGIN
  SELECT lower(btrim(u.email)) INTO v_req_email
  FROM auth.users u WHERE u.id = NEW.requester_id LIMIT 1;

  SELECT COALESCE(NULLIF(btrim(p.full_name), ''), NULLIF(btrim(p.username), ''), split_part(v_req_email, '@', 1), 'Member')
  INTO v_req_name
  FROM public.profiles p WHERE p.id = NEW.requester_id LIMIT 1;

  SELECT lower(btrim(u.email)) INTO v_rec_email
  FROM auth.users u WHERE u.id = NEW.recipient_id LIMIT 1;

  SELECT COALESCE(NULLIF(btrim(p.full_name), ''), NULLIF(btrim(p.username), ''), split_part(v_rec_email, '@', 1), 'Member')
  INTO v_rec_name
  FROM public.profiles p WHERE p.id = NEW.recipient_id LIMIT 1;

  NEW.requester_email := v_req_email;
  NEW.requester_name := COALESCE(v_req_name, 'Member');
  NEW.recipient_email := v_rec_email;
  NEW.recipient_name := COALESCE(v_rec_name, 'Member');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_private_chat_thread_before_insert ON public.private_chat_threads;
CREATE TRIGGER on_private_chat_thread_before_insert
  BEFORE INSERT ON public.private_chat_threads
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_private_chat_thread();

-- Automatically purge expired messages (> 24 hours) whenever a new message is sent
CREATE OR REPLACE FUNCTION public.on_private_chat_message_after_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.private_chat_messages
  WHERE expires_at <= timezone('utc', now());

  UPDATE public.private_chat_threads
  SET updated_at = timezone('utc', now())
  WHERE id = NEW.thread_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_private_chat_message_after_insert ON public.private_chat_messages;
CREATE TRIGGER trg_private_chat_message_after_insert
  AFTER INSERT ON public.private_chat_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.on_private_chat_message_after_insert();

-- ============================================================================
-- RPCs: Exact Email Search, Request Response, 24h Purge & Complete Chat Wipe
-- ============================================================================
CREATE OR REPLACE FUNCTION public.search_user_by_email(p_email text)
RETURNS TABLE (
  user_id uuid,
  email text,
  display_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean text := lower(btrim(p_email));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF v_clean = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    u.id AS user_id,
    lower(btrim(u.email))::text AS email,
    COALESCE(
      NULLIF(btrim(p.full_name), ''),
      NULLIF(btrim(p.username), ''),
      split_part(u.email, '@', 1),
      'Member'
    )::text AS display_name
  FROM auth.users u
  JOIN public.profiles p ON p.id = u.id
  WHERE lower(btrim(u.email)) = v_clean
    AND u.id <> v_uid
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_private_chat_request(
  p_thread_id uuid,
  p_accept boolean
)
RETURNS public.private_chat_threads
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_thread public.private_chat_threads;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  UPDATE public.private_chat_threads
  SET status = CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END
  WHERE id = p_thread_id
    AND recipient_id = v_uid
  RETURNING * INTO v_thread;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Chat request not found.';
  END IF;

  RETURN v_thread;
END;
$$;

CREATE OR REPLACE FUNCTION public.purge_expired_private_chats()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer := 0;
BEGIN
  DELETE FROM public.private_chat_messages
  WHERE expires_at <= timezone('utc', now());

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

CREATE OR REPLACE FUNCTION public.clear_private_chat_messages(p_thread_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_deleted integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.private_chat_threads t
    WHERE t.id = p_thread_id
      AND (t.requester_id = v_uid OR t.recipient_id = v_uid)
  ) THEN
    RAISE EXCEPTION 'Chat thread not found.';
  END IF;

  DELETE FROM public.private_chat_messages
  WHERE thread_id = p_thread_id;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

-- ============================================================================
-- Row Level Security
-- ============================================================================
ALTER TABLE public.private_chat_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view own chat threads" ON public.private_chat_threads;
CREATE POLICY "Participants can view own chat threads"
  ON public.private_chat_threads FOR SELECT
  USING (requester_id = auth.uid() OR recipient_id = auth.uid());

DROP POLICY IF EXISTS "Users can create chat requests" ON public.private_chat_threads;
CREATE POLICY "Users can create chat requests"
  ON public.private_chat_threads FOR INSERT
  WITH CHECK (requester_id = auth.uid() AND requester_id <> recipient_id);

DROP POLICY IF EXISTS "Recipients can update chat request status" ON public.private_chat_threads;
CREATE POLICY "Recipients can update chat request status"
  ON public.private_chat_threads FOR UPDATE
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

DROP POLICY IF EXISTS "Participants can delete own chat threads" ON public.private_chat_threads;
CREATE POLICY "Participants can delete own chat threads"
  ON public.private_chat_threads FOR DELETE
  USING (requester_id = auth.uid() OR recipient_id = auth.uid());

DROP POLICY IF EXISTS "Participants can read active chat messages" ON public.private_chat_messages;
CREATE POLICY "Participants can read active chat messages"
  ON public.private_chat_messages FOR SELECT
  USING (
    expires_at > timezone('utc', now())
    AND EXISTS (
      SELECT 1 FROM public.private_chat_threads t
      WHERE t.id = thread_id
        AND t.status = 'accepted'
        AND (t.requester_id = auth.uid() OR t.recipient_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Participants can send chat messages" ON public.private_chat_messages;
CREATE POLICY "Participants can send chat messages"
  ON public.private_chat_messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.private_chat_threads t
      WHERE t.id = thread_id
        AND t.status = 'accepted'
        AND (t.requester_id = auth.uid() OR t.recipient_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Participants can delete chat messages" ON public.private_chat_messages;
CREATE POLICY "Participants can delete chat messages"
  ON public.private_chat_messages FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.private_chat_threads t
      WHERE t.id = thread_id
        AND (t.requester_id = auth.uid() OR t.recipient_id = auth.uid())
    )
  );

-- Enable Supabase Realtime for live private chat
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.private_chat_messages;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.private_chat_threads;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
