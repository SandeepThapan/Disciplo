'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  SUPPORTED_CURRENCIES,
  toCents,
  type CreateSettlementInput,
} from '@consist/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export interface SettlePrefill {
  groupId: string | null;
  fromName: string;
  toName: string;
  amountCents: number;
  currency: string;
}

export function SettleUpModal({
  open,
  todayStr,
  prefill,
  onClose,
  onSubmit,
}: {
  open: boolean;
  todayStr: string;
  prefill: SettlePrefill | null;
  onClose: () => void;
  onSubmit: (values: CreateSettlementInput) => Promise<{
    ok: boolean;
    error?: string;
  }>;
}) {
  const [fromName, setFromName] = useState('');
  const [toName, setToName] = useState('');
  const [amountMajor, setAmountMajor] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [settledDate, setSettledDate] = useState(todayStr);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFromName(prefill?.fromName ?? '');
    setToName(prefill?.toName ?? '');
    setAmountMajor(
      prefill ? (prefill.amountCents / 100).toFixed(2) : ''
    );
    setCurrency(prefill?.currency ?? 'INR');
    setSettledDate(todayStr);
    setNote('');
  }, [open, prefill, todayStr]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await onSubmit({
        groupId: prefill?.groupId ?? null,
        fromName: fromName.trim(),
        toName: toName.trim(),
        amountCents: toCents(Number(amountMajor) || 0),
        currency,
        settledDate,
        note: note.trim() || null,
      });

      if (!res.ok) {
        setErrorMessage(res.error ?? 'Could not record settlement.');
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
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl animate-scale-in"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Record Settlement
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
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Paid By"
              name="fromName"
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              placeholder="Alex"
              required
            />
            <Input
              label="Paid To"
              name="toName"
              value={toName}
              onChange={(e) => setToName(e.target.value)}
              placeholder="You"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amountMajor}
              onChange={(e) => setAmountMajor(e.target.value)}
              required
            />
            <div className="space-y-1.5">
              <label
                htmlFor="settle-cur"
                className="block text-sm font-medium text-foreground"
              >
                Currency
              </label>
              <select
                id="settle-cur"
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

          <Input
            label="Settled Date"
            name="settledDate"
            type="date"
            value={settledDate}
            onChange={(e) => setSettledDate(e.target.value)}
            required
          />

          <Input
            label="Note (optional)"
            name="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="UPI / Cash / Bank transfer"
          />

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Settle Up
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
