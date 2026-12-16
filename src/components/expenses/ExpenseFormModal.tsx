'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  SUPPORTED_CURRENCIES,
  toCents,
  type CreateExpenseInput,
  type ExpenseCategory,
  type ExpenseGroupWithMembers,
  type ExpenseSplitType,
} from '@consist/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface DraftParticipant {
  key: string;
  memberId: string | null;
  name: string;
  included: boolean;
  exactMajor: string;
  percentage: string;
}

export function ExpenseFormModal({
  open,
  todayStr,
  selfName,
  groups,
  defaultGroupId,
  onClose,
  onSubmit,
}: {
  open: boolean;
  todayStr: string;
  selfName: string;
  groups: ExpenseGroupWithMembers[];
  defaultGroupId: string | null;
  onClose: () => void;
  onSubmit: (values: CreateExpenseInput) => Promise<{
    ok: boolean;
    error?: string;
  }>;
}) {
  const [groupId, setGroupId] = useState<string>(defaultGroupId ?? '');
  const [title, setTitle] = useState('');
  const [amountMajor, setAmountMajor] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [expenseDate, setExpenseDate] = useState(todayStr);
  const [splitType, setSplitType] = useState<ExpenseSplitType>('equal');
  const [paidByName, setPaidByName] = useState(selfName);
  const [notes, setNotes] = useState('');
  const [newFriendName, setNewFriendName] = useState('');

  const [participants, setParticipants] = useState<DraftParticipant[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.group.id === groupId) ?? null,
    [groups, groupId]
  );

  useEffect(() => {
    if (!open) return;
    const initialGroupId = defaultGroupId ?? '';
    setGroupId(initialGroupId);
    setTitle('');
    setAmountMajor('');
    setCategory('food');
    setExpenseDate(todayStr);
    setSplitType('equal');
    setNotes('');
    setNewFriendName('');
    setErrorMessage(null);

    const grp = groups.find((g) => g.group.id === initialGroupId);
    if (grp) {
      setCurrency(grp.group.currency);
      const selfMember = grp.members.find((m) => m.isSelf) ?? grp.members[0];
      setPaidByName(selfMember?.displayName ?? selfName);
      setParticipants(
        grp.members.map((m) => ({
          key: m.id,
          memberId: m.id,
          name: m.displayName,
          included: true,
          exactMajor: '',
          percentage: '',
        }))
      );
    } else {
      setCurrency('INR');
      setPaidByName(selfName);
      setParticipants([
        {
          key: 'self',
          memberId: null,
          name: selfName,
          included: true,
          exactMajor: '',
          percentage: '50',
        },
        {
          key: 'friend-1',
          memberId: null,
          name: 'Friend',
          included: true,
          exactMajor: '',
          percentage: '50',
        },
      ]);
    }
  }, [open, defaultGroupId, groups, selfName, todayStr]);

  function handleGroupSwitch(nextGroupId: string) {
    setGroupId(nextGroupId);
    const grp = groups.find((g) => g.group.id === nextGroupId);
    if (grp) {
      setCurrency(grp.group.currency);
      const selfMember = grp.members.find((m) => m.isSelf) ?? grp.members[0];
      setPaidByName(selfMember?.displayName ?? selfName);
      setParticipants(
        grp.members.map((m) => ({
          key: m.id,
          memberId: m.id,
          name: m.displayName,
          included: true,
          exactMajor: '',
          percentage: '',
        }))
      );
    } else {
      setPaidByName(selfName);
      setParticipants([
        {
          key: 'self',
          memberId: null,
          name: selfName,
          included: true,
          exactMajor: '',
          percentage: '50',
        },
      ]);
    }
  }

  function addDirectParticipant() {
    const clean = newFriendName.trim();
    if (!clean) return;
    if (
      participants.some(
        (p) => p.name.trim().toLowerCase() === clean.toLowerCase()
      )
    ) {
      return;
    }
    setParticipants((prev) => [
      ...prev,
      {
        key: `direct-${Date.now()}`,
        memberId: null,
        name: clean,
        included: true,
        exactMajor: '',
        percentage: '',
      },
    ]);
    setNewFriendName('');
  }

  if (!open) return null;

  const includedParticipants = participants.filter((p) => p.included);
  const amountCents = toCents(Number(amountMajor) || 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const paidMember = selectedGroup?.members.find(
        (m) => m.displayName.toLowerCase() === paidByName.trim().toLowerCase()
      );

      const res = await onSubmit({
        groupId: groupId || null,
        title: title.trim(),
        category,
        currency,
        amountCents,
        splitType,
        paidByMemberId: paidMember?.id ?? null,
        paidByName: paidByName.trim(),
        expenseDate,
        notes: notes.trim() || null,
        participants: includedParticipants.map((p) => ({
          memberId: p.memberId,
          participantName: p.name,
          shareCents:
            splitType === 'exact'
              ? toCents(Number(p.exactMajor) || 0)
              : undefined,
          percentage:
            splitType === 'percentage' ? Number(p.percentage) || 0 : undefined,
        })),
      });

      if (!res.ok) {
        setErrorMessage(res.error ?? 'Could not save expense.');
        return;
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl animate-scale-in"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Add Expense
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-foreground-secondary hover:bg-surface-muted"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMessage ? (
          <Alert tone="error" className="mb-4">
            {errorMessage}
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="exp-group"
              className="block text-sm font-medium text-foreground"
            >
              Group or Direct Split
            </label>
            <select
              id="exp-group"
              value={groupId}
              onChange={(e) => handleGroupSwitch(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
            >
              <option value="">Normal / Direct Split (No Group)</option>
              {groups.map((g) => (
                <option key={g.group.id} value={g.group.id}>
                  Group: {g.group.name} ({g.group.currency})
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Description"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Dinner, Cab, Groceries, Rent..."
            required
          />

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Input
              label="Amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amountMajor}
              onChange={(e) => setAmountMajor(e.target.value)}
              placeholder="1200.00"
              required
            />

            <div className="space-y-1.5">
              <label
                htmlFor="exp-cur"
                className="block text-sm font-medium text-foreground"
              >
                Currency
              </label>
              <select
                id="exp-cur"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 font-mono text-sm text-foreground"
              >
                {SUPPORTED_CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Date"
              name="expenseDate"
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="exp-cat"
                className="block text-sm font-medium text-foreground"
              >
                Category
              </label>
              <select
                id="exp-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="exp-payer"
                className="block text-sm font-medium text-foreground"
              >
                Paid By
              </label>
              <select
                id="exp-payer"
                value={paidByName}
                onChange={(e) => setPaidByName(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              >
                {participants.map((p) => (
                  <option key={p.key} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Direct Split Friend Adder */}
          {!groupId ? (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-foreground-secondary">
                Add participant to direct split
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newFriendName}
                  onChange={(e) => setNewFriendName(e.target.value)}
                  placeholder="Friend's name (e.g. Alex)"
                  className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={addDirectParticipant}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </Button>
              </div>
            </div>
          ) : null}

          {/* Split Type */}
          <div className="space-y-2 border-t border-border pt-4">
            <span className="block text-sm font-medium text-foreground">
              Split Method
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'equal', label: 'Equal' },
                  { value: 'exact', label: 'Exact Amounts' },
                  { value: 'percentage', label: 'Percentages' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSplitType(opt.value)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    splitType === opt.value
                      ? 'border-accent bg-accent-subtle text-accent'
                      : 'border-border bg-surface text-foreground-secondary hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="space-y-2 pt-2">
              {participants.map((p) => (
                <div
                  key={p.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
                >
                  <label className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={p.included}
                      onChange={(e) =>
                        setParticipants((prev) =>
                          prev.map((item) =>
                            item.key === p.key
                              ? { ...item, included: e.target.checked }
                              : item
                          )
                        )
                      }
                      className="h-4 w-4 rounded border-border text-accent"
                    />
                    <span>{p.name}</span>
                  </label>

                  <div className="flex items-center gap-2">
                    {splitType === 'exact' && p.included ? (
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={p.exactMajor}
                        onChange={(e) =>
                          setParticipants((prev) =>
                            prev.map((item) =>
                              item.key === p.key
                                ? { ...item, exactMajor: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="0.00"
                        className="h-8 w-24 rounded-md border border-border bg-surface px-2 text-right font-mono text-xs text-foreground"
                      />
                    ) : null}

                    {splitType === 'percentage' && p.included ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={p.percentage}
                          onChange={(e) =>
                            setParticipants((prev) =>
                              prev.map((item) =>
                                item.key === p.key
                                  ? { ...item, percentage: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="50"
                          className="h-8 w-20 rounded-md border border-border bg-surface px-2 text-right font-mono text-xs text-foreground"
                        />
                        <span className="text-xs text-muted">%</span>
                      </div>
                    ) : null}

                    {!groupId && participants.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setParticipants((prev) =>
                            prev.filter((item) => item.key !== p.key)
                          )
                        }
                        className="text-muted hover:text-danger"
                        aria-label={`Remove ${p.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Input
            label="Notes (optional)"
            name="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Receipt details..."
          />

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Expense
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
