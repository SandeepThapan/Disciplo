import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import {
  formatCurrency,
  formatMinutes,
  parseDateString,
  sortActivities,
  sumActivityMinutes,
  type Activity,
  type CurrencyLedgerSummary,
  type ExpenseWithSplits,
  type Note,
  type PrivateChatThread,
} from '@consist/shared';
import { Card } from '@/components/ui/Card';
import { QuickAdd } from './QuickAdd';

const MAX_ROWS = 5;

function Section({
  title,
  meta,
  href,
  empty,
  children,
}: {
  title: string;
  meta?: string;
  href: string;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <Card className="overflow-hidden p-0">
      <Link
        href={href}
        className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5"
      >
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        <span className="flex items-center gap-1 text-[13px] tabular-nums text-foreground-secondary">
          {meta}
          <ChevronRight className="h-4 w-4" />
        </span>
      </Link>
      {children.length > 0 ? (
        <ul className="pb-2">{children}</ul>
      ) : (
        <p className="px-4 pb-5 pt-1 text-sm text-foreground-secondary sm:px-5">
          {empty}
        </p>
      )}
    </Card>
  );
}

function Row({
  href,
  text,
  aside,
}: {
  href: string;
  text: string;
  aside?: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-[2.75rem] items-center gap-3 px-4 py-2 transition-colors hover:bg-surface-muted/60 sm:px-5"
      >
        <span className="min-w-0 flex-1 truncate text-[15px] text-foreground">
          {text}
        </span>
        {aside ? (
          <span className="shrink-0 text-[13px] tabular-nums text-foreground-secondary">
            {aside}
          </span>
        ) : null}
      </Link>
    </li>
  );
}

function balanceLabel(ledger: CurrencyLedgerSummary | undefined) {
  if (!ledger) return undefined;
  if (ledger.yourNetCents === 0) return 'Settled up';
  const amount = formatCurrency(Math.abs(ledger.yourNetCents), ledger.currency);
  return ledger.yourNetCents > 0 ? `You are owed ${amount}` : `You owe ${amount}`;
}

export function TodayView({
  userId,
  firstName,
  todayStr,
  activities,
  notes,
  expenses,
  ledger,
  threads,
}: {
  userId: string;
  firstName: string;
  todayStr: string;
  activities: Activity[];
  notes: Note[];
  expenses: ExpenseWithSplits[];
  ledger: CurrencyLedgerSummary | undefined;
  threads: PrivateChatThread[];
}) {
  const minutes = sumActivityMinutes(activities);
  const requests = threads.filter(
    (t) => t.status === 'pending' && t.recipientId === userId
  ).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <p className="text-sm text-foreground-secondary">
          {new Intl.DateTimeFormat('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            timeZone: 'UTC',
          }).format(parseDateString(todayStr))}
        </p>
        <h1 className="mt-0.5 text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
          Hello, {firstName}
        </h1>
      </div>

      <QuickAdd userId={userId} todayStr={todayStr} />

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
        <Section
          title="Today's activity"
          href="/activity"
          meta={minutes > 0 ? formatMinutes(minutes) : undefined}
          empty="Nothing logged yet today."
        >
          {sortActivities(activities).map((a) => (
            <Row
              key={a.id}
              href="/activity"
              text={a.title}
              aside={[
                a.startTime,
                a.durationMinutes ? formatMinutes(a.durationMinutes) : null,
              ]
                .filter(Boolean)
                .join(', ')}
            />
          ))}
        </Section>
        <Section title="Notes" href="/notes" empty="No notes yet.">
          {notes.slice(0, MAX_ROWS).map((n) => (
            <Row key={n.id} href="/notes" text={n.title || n.body} />
          ))}
        </Section>
        <Section
          title="Expenses"
          href="/expenses"
          meta={balanceLabel(ledger)}
          empty="No expenses yet."
        >
          {expenses.slice(0, MAX_ROWS).map(({ expense }) => (
            <Row
              key={expense.id}
              href="/expenses"
              text={expense.title}
              aside={formatCurrency(expense.amountCents, expense.currency)}
            />
          ))}
        </Section>
        <Section
          title="Private chat"
          href="/chat"
          meta={
            requests > 0
              ? `${requests} new request${requests > 1 ? 's' : ''}`
              : undefined
          }
          empty="No chats yet. Find a friend by email to start one."
        >
          {threads.slice(0, MAX_ROWS).map((t) => (
            <Row
              key={t.id}
              href="/chat"
              text={t.requesterId === userId ? t.recipientName : t.requesterName}
              aside={t.status === 'accepted' ? undefined : t.status}
            />
          ))}
        </Section>
      </div>
    </div>
  );
}
