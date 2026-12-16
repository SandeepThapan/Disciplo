import type { SupabaseClient } from '@supabase/supabase-js';
import {
  calculateEqualSplits,
  calculatePercentageSplits,
  mapRowToExpense,
  mapRowToExpenseGroup,
  mapRowToExpenseSplit,
  mapRowToFriendRequest,
  mapRowToGroupMember,
  mapRowToSettlement,
  type ExpenseFriendRequest,
  type ExpenseGroup,
  type ExpenseGroupMember,
  type ExpenseGroupWithMembers,
  type ExpenseSettlement,
  type ExpenseSplit,
  type ExpenseWithSplits,
} from '../domain/expenses';
import type { Database } from '../types/database';
import {
  AppError,
  err,
  mapSupabaseError,
  ok,
  zodToValidationError,
  type Result,
} from '../utils/result';
import {
  createExpenseGroupSchema,
  createExpenseSchema,
  createSettlementSchema,
  groupMemberInputSchema,
  sendFriendRequestSchema,
  type CreateExpenseGroupInput,
  type CreateExpenseInput,
  type CreateSettlementInput,
  type GroupMemberInput,
  type SendFriendRequestInput,
} from '../validation/expenses';

export function createExpenseRepository(supabase: SupabaseClient<Database>) {
  return {
    async listGroups(userId: string): Promise<Result<ExpenseGroupWithMembers[]>> {
      const [groupsRes, membersRes] = await Promise.all([
        supabase
          .from('expense_groups')
          .select('*')
          .eq('is_archived', false)
          .order('created_at', { ascending: false }),
        supabase
          .from('expense_group_members')
          .select('*')
          .order('is_self', { ascending: false })
          .order('created_at', { ascending: true }),
      ]);

      if (groupsRes.error) return err(mapSupabaseError(groupsRes.error));
      if (membersRes.error) return err(mapSupabaseError(membersRes.error));

      const membersByGroup = new Map<string, ExpenseGroupMember[]>();
      for (const row of membersRes.data) {
        const list = membersByGroup.get(row.group_id) ?? [];
        list.push(mapRowToGroupMember(row));
        membersByGroup.set(row.group_id, list);
      }

      // Note: RLS already restricts visible groups to creator or linked members;
      // userId is kept in signature for API consistency across repositories.
      void userId;

      return ok(
        groupsRes.data.map((row) => ({
          group: mapRowToExpenseGroup(row),
          members: membersByGroup.get(row.id) ?? [],
        }))
      );
    },

    async createGroup(
      userId: string,
      input: CreateExpenseGroupInput
    ): Promise<Result<ExpenseGroup>> {
      const parsed = createExpenseGroupSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid group input.'));
      }

      const { data: groupRow, error: groupErr } = await supabase
        .from('expense_groups')
        .insert({
          created_by: userId,
          name: parsed.data.name,
          description: parsed.data.description || null,
          category: parsed.data.category,
          currency: parsed.data.currency,
        })
        .select('*')
        .single();

      if (groupErr) return err(mapSupabaseError(groupErr));

      const seenNames = new Set<string>();
      const selfName = parsed.data.selfName.trim() || 'You';
      seenNames.add(selfName.toLowerCase());

      const memberInserts: Array<
        Database['public']['Tables']['expense_group_members']['Insert']
      > = [
        {
          group_id: groupRow.id,
          added_by: userId,
          linked_user_id: userId,
          display_name: selfName,
          is_self: true,
        },
      ];

      for (const m of parsed.data.members) {
        const cleanName = m.displayName.trim();
        if (!cleanName || seenNames.has(cleanName.toLowerCase())) continue;
        seenNames.add(cleanName.toLowerCase());
        memberInserts.push({
          group_id: groupRow.id,
          added_by: userId,
          display_name: cleanName,
          email: m.email || null,
          is_self: false,
        });
      }

      const { error: membersErr } = await supabase
        .from('expense_group_members')
        .insert(memberInserts);

      if (membersErr) {
        await supabase.from('expense_groups').delete().eq('id', groupRow.id);
        return err(mapSupabaseError(membersErr));
      }

      return ok(mapRowToExpenseGroup(groupRow));
    },

    async addGroupMember(
      userId: string,
      groupId: string,
      input: GroupMemberInput
    ): Promise<Result<ExpenseGroupMember>> {
      const parsed = groupMemberInputSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid member input.'));
      }

      const { data, error } = await supabase
        .from('expense_group_members')
        .insert({
          group_id: groupId,
          added_by: userId,
          display_name: parsed.data.displayName,
          email: parsed.data.email || null,
          is_self: false,
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToGroupMember(data));
    },

    async removeGroupMember(memberId: string): Promise<Result<void>> {
      const { error } = await supabase
        .from('expense_group_members')
        .delete()
        .eq('id', memberId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },

    async deleteGroup(userId: string, groupId: string): Promise<Result<void>> {
      const { error } = await supabase
        .from('expense_groups')
        .delete()
        .eq('id', groupId)
        .eq('created_by', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },

    async listLedger(options?: {
      groupId?: string | null;
      directOnly?: boolean;
    }): Promise<
      Result<{
        expenses: ExpenseWithSplits[];
        settlements: ExpenseSettlement[];
      }>
    > {
      let expensesQuery = supabase
        .from('expenses')
        .select('*')
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false });

      let settlementsQuery = supabase
        .from('expense_settlements')
        .select('*')
        .order('settled_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (options?.directOnly) {
        expensesQuery = expensesQuery.is('group_id', null);
        settlementsQuery = settlementsQuery.is('group_id', null);
      } else if (options?.groupId) {
        expensesQuery = expensesQuery.eq('group_id', options.groupId);
        settlementsQuery = settlementsQuery.eq('group_id', options.groupId);
      }

      const [expensesRes, settlementsRes] = await Promise.all([
        expensesQuery,
        settlementsQuery,
      ]);

      if (expensesRes.error) return err(mapSupabaseError(expensesRes.error));
      if (settlementsRes.error) {
        return err(mapSupabaseError(settlementsRes.error));
      }

      const expenseIds = expensesRes.data.map((e) => e.id);
      const splitsByExpense = new Map<string, ExpenseSplit[]>();

      if (expenseIds.length > 0) {
        const splitsRes = await supabase
          .from('expense_splits')
          .select('*')
          .in('expense_id', expenseIds);

        if (splitsRes.error) return err(mapSupabaseError(splitsRes.error));

        for (const row of splitsRes.data) {
          const list = splitsByExpense.get(row.expense_id) ?? [];
          list.push(mapRowToExpenseSplit(row));
          splitsByExpense.set(row.expense_id, list);
        }
      }

      return ok({
        expenses: expensesRes.data.map((row) => ({
          expense: mapRowToExpense(row),
          splits: splitsByExpense.get(row.id) ?? [],
        })),
        settlements: settlementsRes.data.map(mapRowToSettlement),
      });
    },

    async createExpense(
      userId: string,
      input: CreateExpenseInput
    ): Promise<Result<ExpenseWithSplits>> {
      const parsed = createExpenseSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid expense input.'));
      }

      let computedSplits;
      if (parsed.data.splitType === 'equal') {
        computedSplits = calculateEqualSplits(
          parsed.data.amountCents,
          parsed.data.participants
        );
      } else if (parsed.data.splitType === 'percentage') {
        computedSplits = calculatePercentageSplits(
          parsed.data.amountCents,
          parsed.data.participants.map((p) => ({
            memberId: p.memberId,
            participantName: p.participantName,
            percentage: p.percentage ?? 0,
          }))
        );
      } else {
        computedSplits = parsed.data.participants.map((p) => ({
          memberId: p.memberId ?? null,
          participantName: p.participantName.trim(),
          shareCents: p.shareCents ?? 0,
          percentage: null,
        }));
      }

      if (!computedSplits || computedSplits.length === 0) {
        return err(
          new AppError('VALIDATION_ERROR', 'Unable to compute expense splits.')
        );
      }

      const { data: expenseRow, error: expErr } = await supabase
        .from('expenses')
        .insert({
          created_by: userId,
          group_id: parsed.data.groupId || null,
          title: parsed.data.title,
          category: parsed.data.category,
          currency: parsed.data.currency,
          amount_cents: parsed.data.amountCents,
          split_type: parsed.data.splitType,
          paid_by_member_id: parsed.data.paidByMemberId || null,
          paid_by_name: parsed.data.paidByName,
          expense_date: parsed.data.expenseDate,
          notes: parsed.data.notes || null,
        })
        .select('*')
        .single();

      if (expErr) return err(mapSupabaseError(expErr));

      const { data: splitRows, error: splitErr } = await supabase
        .from('expense_splits')
        .insert(
          computedSplits.map((s) => ({
            expense_id: expenseRow.id,
            user_id: userId,
            member_id: s.memberId,
            participant_name: s.participantName,
            share_cents: s.shareCents,
            percentage: s.percentage,
          }))
        )
        .select('*');

      if (splitErr) {
        await supabase.from('expenses').delete().eq('id', expenseRow.id);
        return err(mapSupabaseError(splitErr));
      }

      return ok({
        expense: mapRowToExpense(expenseRow),
        splits: splitRows.map(mapRowToExpenseSplit),
      });
    },

    async deleteExpense(userId: string, expenseId: string): Promise<Result<void>> {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', expenseId)
        .eq('created_by', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },

    async createSettlement(
      userId: string,
      input: CreateSettlementInput
    ): Promise<Result<ExpenseSettlement>> {
      const parsed = createSettlementSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          zodToValidationError(parsed.error, 'Invalid settlement input.')
        );
      }

      const { data, error } = await supabase
        .from('expense_settlements')
        .insert({
          created_by: userId,
          group_id: parsed.data.groupId || null,
          from_name: parsed.data.fromName,
          to_name: parsed.data.toName,
          from_member_id: parsed.data.fromMemberId || null,
          to_member_id: parsed.data.toMemberId || null,
          amount_cents: parsed.data.amountCents,
          currency: parsed.data.currency,
          settled_date: parsed.data.settledDate,
          note: parsed.data.note || null,
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToSettlement(data));
    },

    async deleteSettlement(
      userId: string,
      settlementId: string
    ): Promise<Result<void>> {
      const { error } = await supabase
        .from('expense_settlements')
        .delete()
        .eq('id', settlementId)
        .eq('created_by', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },

    async listFriendRequests(): Promise<Result<ExpenseFriendRequest[]>> {
      const { data, error } = await supabase
        .from('expense_friend_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToFriendRequest));
    },

    async sendFriendRequest(
      userId: string,
      input: SendFriendRequestInput
    ): Promise<Result<ExpenseFriendRequest>> {
      const parsed = sendFriendRequestSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          zodToValidationError(parsed.error, 'Invalid friend request input.')
        );
      }

      const { data, error } = await supabase
        .from('expense_friend_requests')
        .insert({
          sender_id: userId,
          recipient_email: parsed.data.recipientEmail.toLowerCase(),
          recipient_name: parsed.data.recipientName?.trim() || null,
          group_id: parsed.data.groupId || null,
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToFriendRequest(data));
    },

    async acceptFriendRequest(
      requestId: string
    ): Promise<Result<ExpenseFriendRequest>> {
      const { data, error } = await supabase.rpc(
        'accept_expense_friend_request',
        { p_request_id: requestId }
      );

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToFriendRequest(data));
    },

    async declineFriendRequest(
      requestId: string
    ): Promise<Result<ExpenseFriendRequest>> {
      const { data, error } = await supabase.rpc(
        'decline_expense_friend_request',
        { p_request_id: requestId }
      );

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToFriendRequest(data));
    },

    async cancelFriendRequest(
      userId: string,
      requestId: string
    ): Promise<Result<void>> {
      const { error } = await supabase
        .from('expense_friend_requests')
        .delete()
        .eq('id', requestId)
        .eq('sender_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },
  };
}
