'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createActivityRepository, createNoteRepository } from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export function QuickAdd({
  userId,
  todayStr,
}: {
  userId: string;
  todayStr: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<'activity' | 'note'>('activity');
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const res =
        mode === 'activity'
          ? await createActivityRepository(supabase).saveActivity(userId, {
              title: text,
              activityDate: todayStr,
            })
          : await createNoteRepository(supabase).saveNote(userId, {
              body: text,
            });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setText('');
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="space-y-3">
      <div className="segmented">
        {(['activity', 'note'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={`rounded-lg px-4 text-[13px] font-medium capitalize transition-colors ${
              mode === value
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-foreground-secondary hover:text-foreground'
            }`}
          >
            {value}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={mode === 'activity' ? 160 : 10000}
          aria-label={mode === 'activity' ? 'What did you do?' : 'Note'}
          placeholder={
            mode === 'activity' ? 'What did you just do?' : 'Write a quick note'
          }
          required
          className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        <Button type="submit" size="lg" loading={saving}>
          Add
        </Button>
      </form>
      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}
    </Card>
  );
}
