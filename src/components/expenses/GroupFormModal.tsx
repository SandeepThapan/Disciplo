'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  EXPENSE_GROUP_CATEGORIES,
  SUPPORTED_CURRENCIES,
  type CreateExpenseGroupInput,
  type ExpenseGroupCategory,
  type FriendContact,
  type GroupMemberInput,
} from '@consist/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export function GroupFormModal({
  open,
  selfName,
  acceptedFriends = [],
  onClose,
  onSubmit,
}: {
  open: boolean;
  selfName: string;
  acceptedFriends?: FriendContact[];
  onClose: () => void;
  onSubmit: (values: CreateExpenseGroupInput) => Promise<{
    ok: boolean;
    error?: string;
  }>;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ExpenseGroupCategory>('trip');
  const [currency, setCurrency] = useState('INR');
  const [members, setMembers] = useState<GroupMemberInput[]>([
    { displayName: '', email: null },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setDescription('');
    setCategory('trip');
    setCurrency('INR');
    setMembers([{ displayName: '', email: null }]);
    setErrorMessage(null);
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const cleanedMembers = members
        .filter((m) => m.displayName.trim().length > 0)
        .map((m) => ({
          displayName: m.displayName.trim(),
          email: m.email?.trim() || null,
        }));

      const res = await onSubmit({
        name: name.trim(),
        description: description.trim() || null,
        category,
        currency,
        selfName,
        members: cleanedMembers,
      });

      if (!res.ok) {
        setErrorMessage(res.error ?? 'Could not create group.');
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
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl animate-scale-in"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Create Expense Group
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
          <Input
            label="Group Name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Goa Trip, Flat 402, Office Lunch..."
            required
          />

          <Input
            label="Description (optional)"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Shared trip expenses"
          />

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="group-cat"
                className="block text-sm font-medium text-foreground"
              >
                Category
              </label>
              <select
                id="group-cat"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ExpenseGroupCategory)
                }
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              >
                {EXPENSE_GROUP_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="group-cur"
                className="block text-sm font-medium text-foreground"
              >
                Currency
              </label>
              <select
                id="group-cur"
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
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Members (You: {selfName})
                </p>
                <p className="text-xs text-foreground-secondary">
                  Add email to auto-sync with registered Disciplo friends.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setMembers((prev) => [
                    ...prev,
                    { displayName: '', email: null },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </Button>
            </div>

            {acceptedFriends.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface-muted/40 p-2.5">
                <span className="text-[11px] font-medium text-muted mr-1">
                  Quick add friend:
                </span>
                {acceptedFriends.map((friend) => {
                  const alreadyAdded = members.some(
                    (m) =>
                      m.email?.trim().toLowerCase() ===
                      friend.email.toLowerCase()
                  );
                  return (
                    <button
                      key={friend.email}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => {
                        setMembers((prev) => {
                          const hasEmpty =
                            prev.length === 1 &&
                            !prev[0]?.displayName.trim() &&
                            !prev[0]?.email;
                          const nextEntry = {
                            displayName: friend.displayName,
                            email: friend.email,
                          };
                          return hasEmpty ? [nextEntry] : [...prev, nextEntry];
                        });
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                        alreadyAdded
                          ? 'border-border bg-surface-muted text-muted opacity-60'
                          : 'border-accent/25 bg-accent-subtle text-accent hover:bg-accent hover:text-accent-foreground'
                      }`}
                    >
                      <Plus className="h-3 w-3" />
                      <span>{friend.displayName}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="space-y-2">
              {members.map((m, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={m.displayName}
                    onChange={(e) =>
                      setMembers((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, displayName: e.target.value }
                            : item
                        )
                      )
                    }
                    placeholder="Friend name"
                    className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted"
                  />
                  <input
                    type="email"
                    value={m.email ?? ''}
                    onChange={(e) =>
                      setMembers((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, email: e.target.value || null }
                            : item
                        )
                      )
                    }
                    placeholder="Email (optional)"
                    className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMembers((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-md p-1.5 text-muted hover:text-danger"
                    aria-label="Remove member"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Group
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
