import type {
  Database,
  ExpenseCategory,
  ExpenseGroupCategory,
  ExpenseSplitType,
} from '../types/database';

export interface ExpenseGroup {
  id: string;
  createdBy: string;
  name: string;
  description: string | null;
  category: ExpenseGroupCategory;
  currency: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseGroupMember {
  id: string;
  groupId: string;
  addedBy: string;
  linkedUserId: string | null;
  displayName: string;
  email: string | null;
  isSelf: boolean;
  createdAt: string;
}

export interface ExpenseGroupWithMembers {
  group: ExpenseGroup;
  members: ExpenseGroupMember[];
}

export interface Expense {
  id: string;
  createdBy: string;
  groupId: string | null;
  title: string;
  category: ExpenseCategory;
  currency: string;
  amountCents: number;
  splitType: ExpenseSplitType;
  paidByMemberId: string | null;
  paidByName: string;
  expenseDate: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseSplit {
  id: string;
  expenseId: string;
  userId: string;
  memberId: string | null;
  participantName: string;
  shareCents: number;
  percentage: number | null;
}

export interface ExpenseWithSplits {
  expense: Expense;
  splits: ExpenseSplit[];
}

export interface ExpenseSettlement {
  id: string;
  createdBy: string;
  groupId: string | null;
  fromName: string;
  toName: string;
  fromMemberId: string | null;
  toMemberId: string | null;
  amountCents: number;
  currency: string;
  settledDate: string;
  note: string | null;
  createdAt: string;
}

export interface SimplifiedDebt {
  from: string;
  to: string;
  amountCents: number;
  currency: string;
}

export interface ParticipantBalance {
  name: string;
  netCents: number; // positive = is owed money; negative = owes money
}

export interface CurrencyLedgerSummary {
  currency: string;
  totalSpentCents: number;
  balances: ParticipantBalance[];
  simplifiedDebts: SimplifiedDebt[];
  youOwedCents: number;
  youOweCents: number;
  yourNetCents: number;
}

export const SUPPORTED_CURRENCIES = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'CAD',
  'AUD',
] as const;

export const EXPENSE_GROUP_CATEGORIES: Array<{
  value: ExpenseGroupCategory;
  label: string;
}> = [
  { value: 'trip', label: 'Trip' },
  { value: 'home', label: 'Home' },
  { value: 'friends', label: 'Friends' },
  { value: 'couple', label: 'Couple' },
  { value: 'work', label: 'Work' },
  { value: 'general', label: 'Other' },
];

export const EXPENSE_CATEGORIES: Array<{
  value: ExpenseCategory;
  label: string;
}> = [
  { value: 'food', label: 'Food & Dining' },
  { value: 'travel', label: 'Travel' },
  { value: 'rent', label: 'Rent' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'entertainment', label: 'Entertainment' },
  { value: 'health', label: 'Health' },
  { value: 'general', label: 'General' },
];

type GroupRow = Database['public']['Tables']['expense_groups']['Row'];
type MemberRow = Database['public']['Tables']['expense_group_members']['Row'];
type ExpenseRow = Database['public']['Tables']['expenses']['Row'];
type SplitRow = Database['public']['Tables']['expense_splits']['Row'];
type SettlementRow = Database['public']['Tables']['expense_settlements']['Row'];

export function mapRowToExpenseGroup(row: GroupRow): ExpenseGroup {
  return {
    id: row.id,
    createdBy: row.created_by,
    name: row.name,
    description: row.description,
    category: row.category,
    currency: row.currency,
    isArchived: row.is_archived,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRowToGroupMember(row: MemberRow): ExpenseGroupMember {
  return {
    id: row.id,
    groupId: row.group_id,
    addedBy: row.added_by,
    linkedUserId: row.linked_user_id,
    displayName: row.display_name,
    email: row.email,
    isSelf: row.is_self,
    createdAt: row.created_at,
  };
}

export function mapRowToExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    createdBy: row.created_by,
    groupId: row.group_id,
    title: row.title,
    category: row.category,
    currency: row.currency,
    amountCents: row.amount_cents,
    splitType: row.split_type,
    paidByMemberId: row.paid_by_member_id,
    paidByName: row.paid_by_name,
    expenseDate: row.expense_date,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRowToExpenseSplit(row: SplitRow): ExpenseSplit {
  return {
    id: row.id,
    expenseId: row.expense_id,
    userId: row.user_id,
    memberId: row.member_id,
    participantName: row.participant_name,
    shareCents: row.share_cents,
    percentage: row.percentage !== null ? Number(row.percentage) : null,
  };
}

export function mapRowToSettlement(row: SettlementRow): ExpenseSettlement {
  return {
    id: row.id,
    createdBy: row.created_by,
    groupId: row.group_id,
    fromName: row.from_name,
    toName: row.to_name,
    fromMemberId: row.from_member_id,
    toMemberId: row.to_member_id,
    amountCents: row.amount_cents,
    currency: row.currency,
    settledDate: row.settled_date,
    note: row.note,
    createdAt: row.created_at,
  };
}

export function formatCurrency(amountCents: number, currency = 'INR'): string {
  const value = amountCents / 100;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function toCents(amountMajor: number): number {
  return Math.round(amountMajor * 100);
}

export interface ComputedParticipantSplit {
  memberId: string | null;
  participantName: string;
  shareCents: number;
  percentage: number | null;
}

export function calculateEqualSplits(
  amountCents: number,
  participants: Array<{ memberId?: string | null; participantName: string }>
): ComputedParticipantSplit[] {
  if (participants.length === 0) return [];
  const base = Math.floor(amountCents / participants.length);
  const remainder = amountCents % participants.length;

  return participants.map((p, idx) => ({
    memberId: p.memberId ?? null,
    participantName: p.participantName.trim(),
    shareCents: base + (idx < remainder ? 1 : 0),
    percentage: null,
  }));
}

export function calculatePercentageSplits(
  amountCents: number,
  participants: Array<{
    memberId?: string | null;
    participantName: string;
    percentage: number;
  }>
): ComputedParticipantSplit[] | null {
  if (participants.length === 0) return null;
  const totalPct = participants.reduce((sum, p) => sum + p.percentage, 0);
  if (Math.abs(totalPct - 100) > 0.05) {
    return null;
  }

  const rawShares = participants.map((p) => {
    const exact = (amountCents * p.percentage) / 100;
    const floorVal = Math.floor(exact);
    return {
      memberId: p.memberId ?? null,
      participantName: p.participantName.trim(),
      percentage: p.percentage,
      floorVal,
      fraction: exact - floorVal,
    };
  });

  const allocated = rawShares.reduce((sum, item) => sum + item.floorVal, 0);
  let remaining = amountCents - allocated;

  const orderByRemainder = rawShares
    .map((item, idx) => ({ idx, fraction: item.fraction }))
    .sort((a, b) => b.fraction - a.fraction);

  for (const entry of orderByRemainder) {
    if (remaining <= 0) break;
    rawShares[entry.idx]!.floorVal += 1;
    remaining -= 1;
  }

  return rawShares.map((item) => ({
    memberId: item.memberId,
    participantName: item.participantName,
    shareCents: item.floorVal,
    percentage: item.percentage,
  }));
}

export function simplifyDebts(
  balances: ParticipantBalance[],
  currency: string
): SimplifiedDebt[] {
  const creditors = balances
    .filter((b) => b.netCents > 0)
    .map((b) => ({ name: b.name, amount: b.netCents }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = balances
    .filter((b) => b.netCents < 0)
    .map((b) => ({ name: b.name, amount: Math.abs(b.netCents) }))
    .sort((a, b) => b.amount - a.amount);

  const result: SimplifiedDebt[] = [];
  let cIdx = 0;
  let dIdx = 0;

  while (cIdx < creditors.length && dIdx < debtors.length) {
    const creditor = creditors[cIdx]!;
    const debtor = debtors[dIdx]!;
    const settleAmount = Math.min(creditor.amount, debtor.amount);

    if (settleAmount > 0) {
      result.push({
        from: debtor.name,
        to: creditor.name,
        amountCents: settleAmount,
        currency,
      });
    }

    creditor.amount -= settleAmount;
    debtor.amount -= settleAmount;

    if (creditor.amount === 0) cIdx += 1;
    if (debtor.amount === 0) dIdx += 1;
  }

  return result;
}

export function computeCurrencyLedgers(
  expenses: ExpenseWithSplits[],
  settlements: ExpenseSettlement[],
  selfDisplayNames: string[] = ['You']
): CurrencyLedgerSummary[] {
  const currencies = new Set<string>();
  for (const item of expenses) currencies.add(item.expense.currency);
  for (const s of settlements) currencies.add(s.currency);

  const normalizedSelf = new Set(
    selfDisplayNames.map((n) => n.trim().toLowerCase()).filter(Boolean)
  );
  normalizedSelf.add('you');

  const summaries: CurrencyLedgerSummary[] = [];

  for (const currency of currencies) {
    const balanceMap = new Map<string, { display: string; netCents: number }>();
    const addBalance = (name: string, delta: number) => {
      const key = name.trim().toLowerCase();
      const current = balanceMap.get(key) ?? {
        display: name.trim(),
        netCents: 0,
      };
      current.netCents += delta;
      balanceMap.set(key, current);
    };

    let totalSpentCents = 0;

    for (const { expense, splits } of expenses) {
      if (expense.currency !== currency) continue;
      totalSpentCents += expense.amountCents;
      addBalance(expense.paidByName, expense.amountCents);
      for (const split of splits) {
        addBalance(split.participantName, -split.shareCents);
      }
    }

    for (const settlement of settlements) {
      if (settlement.currency !== currency) continue;
      addBalance(settlement.fromName, settlement.amountCents);
      addBalance(settlement.toName, -settlement.amountCents);
    }

    const balances: ParticipantBalance[] = [...balanceMap.values()]
      .filter((entry) => entry.netCents !== 0)
      .map((entry) => ({ name: entry.display, netCents: entry.netCents }))
      .sort((a, b) => b.netCents - a.netCents);

    const simplifiedDebts = simplifyDebts(balances, currency);

    let yourNetCents = 0;
    for (const [key, val] of balanceMap.entries()) {
      if (normalizedSelf.has(key)) {
        yourNetCents += val.netCents;
      }
    }

    let youOwedCents = 0;
    let youOweCents = 0;
    for (const debt of simplifiedDebts) {
      if (normalizedSelf.has(debt.to.trim().toLowerCase())) {
        youOwedCents += debt.amountCents;
      }
      if (normalizedSelf.has(debt.from.trim().toLowerCase())) {
        youOweCents += debt.amountCents;
      }
    }

    summaries.push({
      currency,
      totalSpentCents,
      balances,
      simplifiedDebts,
      youOwedCents,
      youOweCents,
      yourNetCents,
    });
  }

  return summaries;
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';

export interface ExpenseFriendRequest {
  id: string;
  senderId: string;
  senderName: string;
  senderEmail: string | null;
  recipientId: string | null;
  recipientEmail: string;
  recipientName: string | null;
  groupId: string | null;
  status: FriendRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FriendContact {
  userId: string | null;
  displayName: string;
  email: string;
}

export function mapRowToFriendRequest(
  row: Database['public']['Tables']['expense_friend_requests']['Row']
): ExpenseFriendRequest {
  return {
    id: row.id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    senderEmail: row.sender_email,
    recipientId: row.recipient_id,
    recipientEmail: row.recipient_email,
    recipientName: row.recipient_name,
    groupId: row.group_id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function deriveAcceptedFriends(
  requests: ExpenseFriendRequest[],
  currentUserId: string
): FriendContact[] {
  const byEmail = new Map<string, FriendContact>();
  for (const req of requests) {
    if (req.status !== 'accepted') continue;
    const isSender = req.senderId === currentUserId;
    const email = isSender ? req.recipientEmail : req.senderEmail;
    if (!email) continue;
    const key = email.trim().toLowerCase();
    if (byEmail.has(key)) continue;

    const displayName = isSender
      ? req.recipientName?.trim() || email.split('@')[0] || 'Friend'
      : req.senderName?.trim() || email.split('@')[0] || 'Friend';

    byEmail.set(key, {
      userId: isSender ? req.recipientId : req.senderId,
      displayName,
      email: key,
    });
  }
  return [...byEmail.values()].sort((a, b) =>
    a.displayName.localeCompare(b.displayName)
  );
}
