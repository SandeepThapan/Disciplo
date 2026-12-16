-- ============================================================================
-- Migration: 0009_expense_splitting
-- Description: Splitwise-style group and direct expense management with
--              integer minor-unit precision, split breakdown, settlements,
--              email-based member linking, and strict RLS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.expense_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'general',
  currency text NOT NULL DEFAULT 'INR',
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT expense_groups_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  CONSTRAINT expense_groups_desc_length CHECK (description IS NULL OR char_length(description) <= 300),
  CONSTRAINT expense_groups_category_valid CHECK (
    category IN ('trip', 'home', 'couple', 'friends', 'work', 'general')
  ),
  CONSTRAINT expense_groups_currency_valid CHECK (currency ~ '^[A-Z]{3}$')
);

CREATE INDEX IF NOT EXISTS expense_groups_creator_idx
  ON public.expense_groups (created_by, is_archived, created_at DESC);

DROP TRIGGER IF EXISTS set_expense_groups_updated_at ON public.expense_groups;
CREATE TRIGGER set_expense_groups_updated_at
  BEFORE UPDATE ON public.expense_groups
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Group Members (supports both registered Disciplo users & off-app friends)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.expense_group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.expense_groups(id) ON DELETE CASCADE,
  added_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  linked_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  display_name text NOT NULL,
  email text,
  is_self boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT expense_group_members_name_length CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 80)
);

CREATE UNIQUE INDEX IF NOT EXISTS expense_group_members_group_name_uidx
  ON public.expense_group_members (group_id, lower(display_name));

CREATE INDEX IF NOT EXISTS expense_group_members_linked_user_idx
  ON public.expense_group_members (linked_user_id)
  WHERE linked_user_id IS NOT NULL;

-- Automatically resolve linked_user_id when email matches an existing auth user
CREATE OR REPLACE FUNCTION public.link_expense_member_by_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  IF NEW.email IS NOT NULL AND btrim(NEW.email) <> '' THEN
    NEW.email := lower(btrim(NEW.email));
    IF NEW.linked_user_id IS NULL THEN
      SELECT u.id INTO v_user_id
      FROM auth.users u
      WHERE lower(u.email) = NEW.email
      LIMIT 1;
      NEW.linked_user_id := v_user_id;
    END IF;
  ELSE
    NEW.email := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_expense_member_before_write ON public.expense_group_members;
CREATE TRIGGER on_expense_member_before_write
  BEFORE INSERT OR UPDATE ON public.expense_group_members
  FOR EACH ROW
  EXECUTE FUNCTION public.link_expense_member_by_email();

-- Security-definer membership helper to avoid recursive RLS lookups
CREATE OR REPLACE FUNCTION public.is_expense_group_member(
  p_group_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.expense_groups g
    WHERE g.id = p_group_id AND g.created_by = p_user_id
  ) OR EXISTS (
    SELECT 1 FROM public.expense_group_members m
    WHERE m.group_id = p_group_id AND m.linked_user_id = p_user_id
  );
$$;

-- ============================================================================
-- Expenses (group_id IS NULL for direct/normal splits, NOT NULL for groups)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  group_id uuid REFERENCES public.expense_groups(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  currency text NOT NULL DEFAULT 'INR',
  amount_cents integer NOT NULL,
  split_type text NOT NULL DEFAULT 'equal',
  paid_by_member_id uuid REFERENCES public.expense_group_members(id) ON DELETE SET NULL,
  paid_by_name text NOT NULL,
  expense_date date NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT expenses_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  CONSTRAINT expenses_category_valid CHECK (
    category IN ('food', 'travel', 'rent', 'utilities', 'shopping', 'entertainment', 'health', 'general')
  ),
  CONSTRAINT expenses_currency_valid CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT expenses_amount_positive CHECK (amount_cents > 0),
  CONSTRAINT expenses_split_type_valid CHECK (split_type IN ('equal', 'exact', 'percentage')),
  CONSTRAINT expenses_paid_by_name_length CHECK (char_length(btrim(paid_by_name)) BETWEEN 1 AND 80),
  CONSTRAINT expenses_notes_length CHECK (notes IS NULL OR char_length(notes) <= 500)
);

CREATE INDEX IF NOT EXISTS expenses_creator_date_idx
  ON public.expenses (created_by, expense_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS expenses_group_date_idx
  ON public.expenses (group_id, expense_date DESC)
  WHERE group_id IS NOT NULL;

DROP TRIGGER IF EXISTS set_expenses_updated_at ON public.expenses;
CREATE TRIGGER set_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Expense Splits (participant shares per expense)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.expense_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_id uuid REFERENCES public.expense_group_members(id) ON DELETE SET NULL,
  participant_name text NOT NULL,
  share_cents integer NOT NULL,
  percentage numeric(5, 2),

  CONSTRAINT expense_splits_name_length CHECK (char_length(btrim(participant_name)) BETWEEN 1 AND 80),
  CONSTRAINT expense_splits_share_nonnegative CHECK (share_cents >= 0),
  CONSTRAINT expense_splits_pct_range CHECK (percentage IS NULL OR (percentage >= 0 AND percentage <= 100))
);

CREATE INDEX IF NOT EXISTS expense_splits_expense_idx
  ON public.expense_splits (expense_id);

-- ============================================================================
-- Expense Settlements ("Settle Up" payments)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.expense_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  group_id uuid REFERENCES public.expense_groups(id) ON DELETE CASCADE,
  from_name text NOT NULL,
  to_name text NOT NULL,
  from_member_id uuid REFERENCES public.expense_group_members(id) ON DELETE SET NULL,
  to_member_id uuid REFERENCES public.expense_group_members(id) ON DELETE SET NULL,
  amount_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'INR',
  settled_date date NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT expense_settlements_names_distinct CHECK (lower(btrim(from_name)) <> lower(btrim(to_name))),
  CONSTRAINT expense_settlements_amount_positive CHECK (amount_cents > 0),
  CONSTRAINT expense_settlements_currency_valid CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT expense_settlements_note_length CHECK (note IS NULL OR char_length(note) <= 300)
);

CREATE INDEX IF NOT EXISTS expense_settlements_group_idx
  ON public.expense_settlements (group_id, settled_date DESC);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.expense_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_settlements ENABLE ROW LEVEL SECURITY;

-- Expense Groups
DROP POLICY IF EXISTS "Members can view expense groups" ON public.expense_groups;
CREATE POLICY "Members can view expense groups"
  ON public.expense_groups FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = created_by
    OR public.is_expense_group_member(id, (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Users can create expense groups" ON public.expense_groups;
CREATE POLICY "Users can create expense groups"
  ON public.expense_groups FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = created_by);

DROP POLICY IF EXISTS "Creators can update expense groups" ON public.expense_groups;
CREATE POLICY "Creators can update expense groups"
  ON public.expense_groups FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = created_by)
  WITH CHECK ((SELECT auth.uid()) = created_by);

DROP POLICY IF EXISTS "Creators can delete expense groups" ON public.expense_groups;
CREATE POLICY "Creators can delete expense groups"
  ON public.expense_groups FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = created_by);

-- Group Members
DROP POLICY IF EXISTS "Members can view group members" ON public.expense_group_members;
CREATE POLICY "Members can view group members"
  ON public.expense_group_members FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = added_by
    OR (SELECT auth.uid()) = linked_user_id
    OR public.is_expense_group_member(group_id, (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Group members can add members" ON public.expense_group_members;
CREATE POLICY "Group members can add members"
  ON public.expense_group_members FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = added_by
    AND public.is_expense_group_member(group_id, (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Group creators or adders can remove members" ON public.expense_group_members;
CREATE POLICY "Group creators or adders can remove members"
  ON public.expense_group_members FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) = added_by
    OR EXISTS (
      SELECT 1 FROM public.expense_groups g
      WHERE g.id = group_id AND g.created_by = (SELECT auth.uid())
    )
  );

-- Expenses
DROP POLICY IF EXISTS "Users and group members can view expenses" ON public.expenses;
CREATE POLICY "Users and group members can view expenses"
  ON public.expenses FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = created_by
    OR (group_id IS NOT NULL AND public.is_expense_group_member(group_id, (SELECT auth.uid())))
  );

DROP POLICY IF EXISTS "Users and group members can create expenses" ON public.expenses;
CREATE POLICY "Users and group members can create expenses"
  ON public.expenses FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = created_by
    AND (
      group_id IS NULL
      OR public.is_expense_group_member(group_id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Creators can update expenses" ON public.expenses;
CREATE POLICY "Creators can update expenses"
  ON public.expenses FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = created_by)
  WITH CHECK (
    (SELECT auth.uid()) = created_by
    AND (
      group_id IS NULL
      OR public.is_expense_group_member(group_id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Creators can delete expenses" ON public.expenses;
CREATE POLICY "Creators can delete expenses"
  ON public.expenses FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = created_by);

-- Expense Splits
DROP POLICY IF EXISTS "View splits of visible expenses" ON public.expense_splits;
CREATE POLICY "View splits of visible expenses"
  ON public.expense_splits FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id
        AND (
          e.created_by = (SELECT auth.uid())
          OR (e.group_id IS NOT NULL AND public.is_expense_group_member(e.group_id, (SELECT auth.uid())))
        )
    )
  );

DROP POLICY IF EXISTS "Insert splits for own expenses" ON public.expense_splits;
CREATE POLICY "Insert splits for own expenses"
  ON public.expense_splits FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id AND e.created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Delete splits for own expenses" ON public.expense_splits;
CREATE POLICY "Delete splits for own expenses"
  ON public.expense_splits FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id AND e.created_by = (SELECT auth.uid())
    )
  );

-- Expense Settlements
DROP POLICY IF EXISTS "View settlements in own or member groups" ON public.expense_settlements;
CREATE POLICY "View settlements in own or member groups"
  ON public.expense_settlements FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = created_by
    OR (group_id IS NOT NULL AND public.is_expense_group_member(group_id, (SELECT auth.uid())))
  );

DROP POLICY IF EXISTS "Create settlements in own or member groups" ON public.expense_settlements;
CREATE POLICY "Create settlements in own or member groups"
  ON public.expense_settlements FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = created_by
    AND (
      group_id IS NULL
      OR public.is_expense_group_member(group_id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Delete own settlements" ON public.expense_settlements;
CREATE POLICY "Delete own settlements"
  ON public.expense_settlements FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = created_by);
