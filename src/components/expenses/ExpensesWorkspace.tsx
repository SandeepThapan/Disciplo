'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Mail,
  Plus,
  Receipt,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  computeCurrencyLedgers,
  createExpenseRepository,
  deriveAcceptedFriends,
  formatCurrency,
  type CreateExpenseGroupInput,
  type CreateExpenseInput,
  type CreateSettlementInput,
  type ExpenseFriendRequest,
  type ExpenseGroupWithMembers,
  type ExpenseSettlement,
  type ExpenseWithSplits,
  type FriendContact,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ExpenseFormModal } from './ExpenseFormModal';
import { GroupFormModal } from './GroupFormModal';
import { SettleUpModal, type SettlePrefill } from './SettleUpModal';

type ScopeMode = { type: 'all' } | { type: 'direct' } | { type: 'group'; groupId: string };

export function ExpensesWorkspace({
  userId,
  selfName,
  todayStr,
  initialGroups,
  initialExpenses,
  initialSettlements,
  initialFriendRequests = [],
}: {
  userId: string;
  selfName: string;
  todayStr: string;
  initialGroups: ExpenseGroupWithMembers[];
  initialExpenses: ExpenseWithSplits[];
  initialSettlements: ExpenseSettlement[];
  initialFriendRequests?: ExpenseFriendRequest[];
}) {
  const [groups, setGroups] = useState<ExpenseGroupWithMembers[]>(initialGroups);
  const [expenses, setExpenses] = useState<ExpenseWithSplits[]>(initialExpenses);
  const [settlements, setSettlements] =
    useState<ExpenseSettlement[]>(initialSettlements);
  const [friendRequests, setFriendRequests] = useState<ExpenseFriendRequest[]>(
    initialFriendRequests
  );
  const [scope, setScope] = useState<ScopeMode>({ type: 'all' });

  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [friendSuccessMessage, setFriendSuccessMessage] = useState<
    string | null
  >(null);

  const [friendsPanelOpen, setFriendsPanelOpen] = useState(() =>
    initialFriendRequests.some(
      (r) => r.status === 'pending' && r.senderId !== userId
    )
  );
  const [friendEmail, setFriendEmail] = useState('');
  const [friendName, setFriendName] = useState('');
  const [inviteGroupId, setInviteGroupId] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [settleOpen, setSettleOpen] = useState(false);
  const [settlePrefill, setSettlePrefill] = useState<SettlePrefill | null>(null);

  const activeGroup = useMemo(() => {
    if (scope.type !== 'group') return null;
    return groups.find((g) => g.group.id === scope.groupId) ?? null;
  }, [groups, scope]);

  const scopedExpenses = useMemo(() => {
    if (scope.type === 'direct') {
      return expenses.filter((e) => e.expense.groupId === null);
    }
    if (scope.type === 'group') {
      return expenses.filter((e) => e.expense.groupId === scope.groupId);
    }
    return expenses;
  }, [expenses, scope]);

  const scopedSettlements = useMemo(() => {
    if (scope.type === 'direct') {
      return settlements.filter((s) => s.groupId === null);
    }
    if (scope.type === 'group') {
      return settlements.filter((s) => s.groupId === scope.groupId);
    }
    return settlements;
  }, [settlements, scope]);

  const selfAliases = useMemo(() => {
    const names = [selfName, 'You'];
    for (const g of groups) {
      for (const m of g.members) {
        if (m.isSelf || m.linkedUserId === userId) {
          names.push(m.displayName);
        }
      }
    }
    return names;
  }, [groups, selfName, userId]);

  const ledgers = useMemo(
    () => computeCurrencyLedgers(scopedExpenses, scopedSettlements, selfAliases),
    [scopedExpenses, scopedSettlements, selfAliases]
  );

  const primaryLedger = ledgers[0] ?? {
    currency: activeGroup?.group.currency ?? 'INR',
    totalSpentCents: 0,
    balances: [],
    simplifiedDebts: [],
    youOwedCents: 0,
    youOweCents: 0,
    yourNetCents: 0,
  };

  async function refreshAll() {
    const supabase = createBrowserSupabaseClient();
    const repo = createExpenseRepository(supabase);
    const [groupsRes, ledgerRes, friendsRes] = await Promise.all([
      repo.listGroups(userId),
      repo.listLedger(),
      repo.listFriendRequests(),
    ]);
    if (groupsRes.ok) setGroups(groupsRes.data);
    if (ledgerRes.ok) {
      setExpenses(ledgerRes.data.expenses);
      setSettlements(ledgerRes.data.settlements);
    }
    if (friendsRes.ok) {
      setFriendRequests(friendsRes.data);
    }
  }

  const acceptedFriends = useMemo(
    () => deriveAcceptedFriends(friendRequests, userId),
    [friendRequests, userId]
  );

  const incomingRequests = useMemo(
    () =>
      friendRequests.filter(
        (r) => r.status === 'pending' && r.senderId !== userId
      ),
    [friendRequests, userId]
  );

  const outgoingRequests = useMemo(
    () => friendRequests.filter((r) => r.senderId === userId),
    [friendRequests, userId]
  );

  async function handleSendFriendRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!friendEmail.trim()) return;
    setSendingRequest(true);
    setErrorMessage(null);
    setFriendSuccessMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createExpenseRepository(supabase);
      const res = await repo.sendFriendRequest(userId, {
        recipientEmail: friendEmail.trim(),
        recipientName: friendName.trim() || null,
        groupId: inviteGroupId || null,
      });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setFriendEmail('');
      setFriendName('');
      setInviteGroupId('');
      setFriendSuccessMessage('Friend request sent!');
      await refreshAll();
    } finally {
      setSendingRequest(false);
    }
  }

  async function handleRespondRequest(
    requestId: string,
    action: 'accept' | 'decline'
  ) {
    setBusyRequestId(requestId);
    setErrorMessage(null);
    setFriendSuccessMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createExpenseRepository(supabase);
      const res =
        action === 'accept'
          ? await repo.acceptFriendRequest(requestId)
          : await repo.declineFriendRequest(requestId);
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setFriendSuccessMessage(
        action === 'accept'
          ? 'Friend request accepted!'
          : 'Friend request declined.'
      );
      await refreshAll();
    } finally {
      setBusyRequestId(null);
    }
  }

  async function handleCancelRequest(requestId: string) {
    setBusyRequestId(requestId);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createExpenseRepository(supabase);
      const res = await repo.cancelFriendRequest(userId, requestId);
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      await refreshAll();
    } finally {
      setBusyRequestId(null);
    }
  }

  async function handleQuickAddFriendToGroup(friend: FriendContact) {
    if (!activeGroup) return;
    setAddingMember(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createExpenseRepository(supabase);
      const res = await repo.addGroupMember(userId, activeGroup.group.id, {
        displayName: friend.displayName,
        email: friend.email,
      });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      await refreshAll();
    } finally {
      setAddingMember(false);
    }
  }

  async function handleCreateGroup(values: CreateExpenseGroupInput) {
    const supabase = createBrowserSupabaseClient();
    const repo = createExpenseRepository(supabase);
    const res = await repo.createGroup(userId, values);
    if (!res.ok) return { ok: false, error: res.error.message };
    await refreshAll();
    setScope({ type: 'group', groupId: res.data.id });
    return { ok: true };
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!activeGroup || !newMemberName.trim()) return;
    setAddingMember(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createExpenseRepository(supabase);
      const res = await repo.addGroupMember(userId, activeGroup.group.id, {
        displayName: newMemberName.trim(),
        email: newMemberEmail.trim() || null,
      });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setNewMemberName('');
      setNewMemberEmail('');
      await refreshAll();
    } finally {
      setAddingMember(false);
    }
  }

  async function handleDeleteGroup() {
    if (!activeGroup) return;
    if (
      !window.confirm(
        `Delete group "${activeGroup.group.name}" and all its expenses?`
      )
    ) {
      return;
    }
    const supabase = createBrowserSupabaseClient();
    const repo = createExpenseRepository(supabase);
    const res = await repo.deleteGroup(userId, activeGroup.group.id);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    setScope({ type: 'all' });
    await refreshAll();
  }

  async function handleCreateExpense(values: CreateExpenseInput) {
    const supabase = createBrowserSupabaseClient();
    const repo = createExpenseRepository(supabase);
    const res = await repo.createExpense(userId, values);
    if (!res.ok) return { ok: false, error: res.error.message };
    await refreshAll();
    return { ok: true };
  }

  async function handleDeleteExpense(expenseId: string) {
    if (!window.confirm('Delete this expense?')) return;
    const supabase = createBrowserSupabaseClient();
    const repo = createExpenseRepository(supabase);
    const res = await repo.deleteExpense(userId, expenseId);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    await refreshAll();
  }

  async function handleCreateSettlement(values: CreateSettlementInput) {
    const supabase = createBrowserSupabaseClient();
    const repo = createExpenseRepository(supabase);
    const res = await repo.createSettlement(userId, values);
    if (!res.ok) return { ok: false, error: res.error.message };
    await refreshAll();
    return { ok: true };
  }

  async function handleDeleteSettlement(settlementId: string) {
    const supabase = createBrowserSupabaseClient();
    const repo = createExpenseRepository(supabase);
    const res = await repo.deleteSettlement(userId, settlementId);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    await refreshAll();
  }

  const groupNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of groups) map.set(g.group.id, g.group.name);
    return map;
  }, [groups]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Expenses &amp; Splitwise
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Manage group expenses, direct friend splits, simplified balances,
            and settlements.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => setFriendsPanelOpen((prev) => !prev)}
          >
            <UserPlus className="h-4 w-4" />
            <span>Friends ({acceptedFriends.length})</span>
            {incomingRequests.length > 0 ? (
              <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-foreground">
                {incomingRequests.length}
              </span>
            ) : null}
          </Button>
          <Button
            variant="secondary"
            onClick={() => setGroupModalOpen(true)}
          >
            <Users className="h-4 w-4" />
            <span>New Group</span>
          </Button>
          <Button onClick={() => setExpenseModalOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Add Expense</span>
          </Button>
        </div>
      </div>

      {/* Scope Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setScope({ type: 'all' })}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            scope.type === 'all'
              ? 'border-accent bg-accent-subtle text-accent'
              : 'border-border bg-surface text-foreground-secondary hover:text-foreground'
          }`}
        >
          All Overview
        </button>
        <button
          type="button"
          onClick={() => setScope({ type: 'direct' })}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            scope.type === 'direct'
              ? 'border-accent bg-accent-subtle text-accent'
              : 'border-border bg-surface text-foreground-secondary hover:text-foreground'
          }`}
        >
          Direct / Normal Splits
        </button>
        {groups.map(({ group, members }) => {
          const active =
            scope.type === 'group' && scope.groupId === group.id;
          return (
            <button
              key={group.id}
              type="button"
              onClick={() => setScope({ type: 'group', groupId: group.id })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-accent bg-accent-subtle text-accent'
                  : 'border-border bg-surface text-foreground-secondary hover:text-foreground'
              }`}
            >
              {group.name} ({members.length})
            </button>
          );
        })}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Total Spent ({primaryLedger.currency})
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {formatCurrency(
              primaryLedger.totalSpentCents,
              primaryLedger.currency
            )}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            You Are Owed
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-success">
            {formatCurrency(
              primaryLedger.youOwedCents,
              primaryLedger.currency
            )}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            You Owe
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-danger">
            {formatCurrency(
              primaryLedger.youOweCents,
              primaryLedger.currency
            )}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Your Net Balance
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              primaryLedger.yourNetCents >= 0 ? 'text-success' : 'text-danger'
            }`}
          >
            {primaryLedger.yourNetCents >= 0 ? '+' : ''}
            {formatCurrency(
              primaryLedger.yourNetCents,
              primaryLedger.currency
            )}
          </p>
        </Card>
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}
      {friendSuccessMessage ? (
        <Alert tone="success">{friendSuccessMessage}</Alert>
      ) : null}

      {/* Friends & Friend Requests Panel */}
      {friendsPanelOpen ? (
        <Card className="space-y-5">
          <CardHeader
            title="Friends & Group Invites"
            description="Send a request to a friend by email. Once accepted, add them to any expense group."
            action={
              <button
                type="button"
                onClick={() => setFriendsPanelOpen(false)}
                className="rounded-lg p-1.5 text-foreground-secondary hover:bg-surface-muted"
                aria-label="Close friends panel"
              >
                <X className="h-4 w-4" />
              </button>
            }
          />

          {/* Send Request Form */}
          <form
            onSubmit={handleSendFriendRequest}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
          >
            <input
              type="email"
              value={friendEmail}
              onChange={(e) => setFriendEmail(e.target.value)}
              placeholder="Friend's Disciplo email"
              className="h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted sm:col-span-4"
              required
            />
            <input
              type="text"
              value={friendName}
              onChange={(e) => setFriendName(e.target.value)}
              placeholder="Nickname (optional)"
              className="h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted sm:col-span-3"
            />
            <select
              value={inviteGroupId}
              onChange={(e) => setInviteGroupId(e.target.value)}
              className="h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground sm:col-span-3"
            >
              <option value="">Friend only (no group)</option>
              {groups.map(({ group }) => (
                <option key={group.id} value={group.id}>
                  Invite to: {group.name}
                </option>
              ))}
            </select>
            <Button
              type="submit"
              loading={sendingRequest}
              className="sm:col-span-2"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </Button>
          </form>

          {/* Incoming Requests */}
          {incomingRequests.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                Incoming Requests ({incomingRequests.length})
              </p>
              <div className="space-y-2">
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-accent/25 bg-accent-subtle/40 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {req.senderName}{' '}
                        {req.senderEmail ? (
                          <span className="text-xs font-normal text-foreground-secondary">
                            ({req.senderEmail})
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-foreground-secondary">
                        {req.groupId && groupNameMap.get(req.groupId)
                          ? `Invited you to join group "${groupNameMap.get(req.groupId)}"`
                          : 'Wants to connect & split expenses'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        loading={busyRequestId === req.id}
                        onClick={() => handleRespondRequest(req.id, 'accept')}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Accept</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyRequestId === req.id}
                        onClick={() => handleRespondRequest(req.id, 'decline')}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Decline</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Accepted Friends */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Accepted Friends ({acceptedFriends.length})
            </p>
            {acceptedFriends.length === 0 ? (
              <p className="text-xs text-foreground-secondary">
                No connected friends yet. Send a request above using your
                friend&apos;s email.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {acceptedFriends.map((friend) => (
                  <span
                    key={friend.email}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-muted/70 px-3 py-1.5 text-xs font-medium text-foreground"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    <span>{friend.displayName}</span>
                    <span className="text-[11px] text-muted">
                      · {friend.email}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Outgoing Requests */}
          {outgoingRequests.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Sent Requests ({outgoingRequests.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {outgoingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs"
                  >
                    <Mail className="h-3.5 w-3.5 text-muted" />
                    <span className="font-medium text-foreground">
                      {req.recipientName || req.recipientEmail}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        req.status === 'accepted'
                          ? 'bg-success-subtle text-success'
                          : req.status === 'declined'
                            ? 'bg-danger-subtle text-danger'
                            : 'bg-warning-subtle text-warning'
                      }`}
                    >
                      {req.status}
                    </span>
                    {req.status === 'pending' ? (
                      <button
                        type="button"
                        disabled={busyRequestId === req.id}
                        onClick={() => handleCancelRequest(req.id)}
                        className="text-muted hover:text-danger"
                        aria-label="Cancel request"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* Selected Group Members Management */}
      {activeGroup ? (
        <Card>
          <CardHeader
            title={`${activeGroup.group.name} · Members (${activeGroup.members.length})`}
            description={
              activeGroup.group.description ||
              `Currency: ${activeGroup.group.currency}`
            }
            action={
              activeGroup.group.createdBy === userId ? (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={handleDeleteGroup}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Group</span>
                </Button>
              ) : null
            }
          />
          <div className="flex flex-wrap gap-2 mb-4">
            {activeGroup.members.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
              >
                {m.displayName}
                {m.isSelf ? ' (You)' : ''}
                {m.email ? (
                  <span className="text-[11px] text-muted">· {m.email}</span>
                ) : null}
              </span>
            ))}
          </div>
          <form
            onSubmit={handleAddMember}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="text"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder="Add member name..."
              className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted"
              required
            />
            <input
              type="email"
              value={newMemberEmail}
              onChange={(e) => setNewMemberEmail(e.target.value)}
              placeholder="Friend email (optional)"
              className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted"
            />
            <Button type="submit" size="sm" loading={addingMember}>
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add Member</span>
            </Button>
          </form>

          {acceptedFriends.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
              <span className="mr-1 text-[11px] font-medium text-muted">
                Add connected friend:
              </span>
              {acceptedFriends.map((friend) => {
                const inGroup = activeGroup.members.some(
                  (m) =>
                    m.email?.toLowerCase() === friend.email.toLowerCase() ||
                    (friend.userId && m.linkedUserId === friend.userId)
                );
                return (
                  <button
                    key={friend.email}
                    type="button"
                    disabled={inGroup || addingMember}
                    onClick={() => handleQuickAddFriendToGroup(friend)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      inGroup
                        ? 'border-border bg-surface-muted text-muted opacity-60'
                        : 'border-accent/25 bg-accent-subtle text-accent hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <Plus className="h-3 w-3" />
                    <span>
                      {friend.displayName}
                      {inGroup ? ' (In group)' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Balances & Simplified Debts */}
        <Card className="lg:col-span-5">
          <CardHeader
            title="Who Owes Whom"
            description="Minimal settlement plan across all splits."
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSettlePrefill({
                    groupId:
                      scope.type === 'group' ? scope.groupId : null,
                    fromName: '',
                    toName: selfName,
                    amountCents: 0,
                    currency: primaryLedger.currency,
                  });
                  setSettleOpen(true);
                }}
              >
                Settle Up
              </Button>
            }
          />

          {ledgers.every((l) => l.simplifiedDebts.length === 0) ? (
            <div className="flex items-center gap-2 text-sm text-success">
              <CheckCircle2 className="h-4 w-4" />
              <span>All balances are settled up!</span>
            </div>
          ) : (
            <div className="space-y-3">
              {ledgers.flatMap((ledger) =>
                ledger.simplifiedDebts.map((debt, idx) => (
                  <div
                    key={`${ledger.currency}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                        <span className="truncate">{debt.from}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                        <span className="truncate">{debt.to}</span>
                      </p>
                      <p className="font-mono text-xs font-semibold tabular-nums text-warning">
                        {formatCurrency(debt.amountCents, debt.currency)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSettlePrefill({
                          groupId:
                            scope.type === 'group' ? scope.groupId : null,
                          fromName: debt.from,
                          toName: debt.to,
                          amountCents: debt.amountCents,
                          currency: debt.currency,
                        });
                        setSettleOpen(true);
                      }}
                    >
                      Settle
                    </Button>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>

        {/* Expenses & Settlements Feed */}
        <Card className="lg:col-span-7">
          <CardHeader
            title={`Expenses (${scopedExpenses.length})`}
            description="Itemized splits and recorded settlements."
          />

          {scopedExpenses.length === 0 && scopedSettlements.length === 0 ? (
            <div className="py-10 text-center">
              <Receipt className="mx-auto h-6 w-6 text-muted" />
              <p className="mt-2 text-sm font-medium text-foreground">
                No expenses recorded here yet.
              </p>
              <p className="mt-1 text-xs text-foreground-secondary">
                Click &ldquo;Add Expense&rdquo; to split a bill equally, by
                exact amount, or by percentage.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {scopedExpenses.map(({ expense, splits }) => {
                const groupName = expense.groupId
                  ? groupNameMap.get(expense.groupId)
                  : null;

                return (
                  <div
                    key={expense.id}
                    className="rounded-xl border border-border p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-foreground">
                            {expense.title}
                          </h3>
                          <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] capitalize text-foreground-secondary">
                            {expense.category}
                          </span>
                          {groupName ? (
                            <span className="rounded-md bg-accent-subtle px-2 py-0.5 text-[11px] font-medium text-accent">
                              {groupName}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-foreground-secondary">
                          <strong className="font-medium text-foreground">
                            {expense.paidByName}
                          </strong>{' '}
                          paid{' '}
                          <span className="font-mono font-semibold tabular-nums text-foreground">
                            {formatCurrency(
                              expense.amountCents,
                              expense.currency
                            )}
                          </span>{' '}
                          &middot; {expense.expenseDate} ({expense.splitType})
                        </p>
                      </div>

                      {expense.createdBy === userId ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(expense.id)}
                          className="rounded-md p-1 text-muted hover:bg-danger-subtle hover:text-danger"
                          aria-label={`Delete ${expense.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {splits.map((s) => (
                        <span
                          key={s.id}
                          className="rounded-md border border-border bg-surface-muted/60 px-2 py-0.5 font-mono text-[11px] tabular-nums text-foreground-secondary"
                        >
                          {s.participantName}:{' '}
                          {formatCurrency(s.shareCents, expense.currency)}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}

              {scopedSettlements.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-success-subtle/30 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Settlement: {s.fromName} paid {s.toName}{' '}
                      <span className="font-mono font-semibold tabular-nums text-success">
                        {formatCurrency(s.amountCents, s.currency)}
                      </span>
                    </p>
                    <p className="text-xs text-foreground-secondary">
                      {s.settledDate}
                      {s.note ? ` · ${s.note}` : ''}
                    </p>
                  </div>
                  {s.createdBy === userId ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteSettlement(s.id)}
                      className="rounded-md p-1 text-muted hover:text-danger"
                      aria-label="Delete settlement"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <GroupFormModal
        open={groupModalOpen}
        selfName={selfName}
        acceptedFriends={acceptedFriends}
        onClose={() => setGroupModalOpen(false)}
        onSubmit={handleCreateGroup}
      />

      <ExpenseFormModal
        open={expenseModalOpen}
        todayStr={todayStr}
        selfName={selfName}
        groups={groups}
        defaultGroupId={scope.type === 'group' ? scope.groupId : null}
        onClose={() => setExpenseModalOpen(false)}
        onSubmit={handleCreateExpense}
      />

      <SettleUpModal
        open={settleOpen}
        todayStr={todayStr}
        prefill={settlePrefill}
        onClose={() => setSettleOpen(false)}
        onSubmit={handleCreateSettlement}
      />
    </div>
  );
}
