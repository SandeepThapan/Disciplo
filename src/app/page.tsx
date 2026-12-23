import { redirect } from 'next/navigation';
import Link from 'next/link';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { LogoMark } from '@/components/ui/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const FEATURES = [
  ['Activity', 'Log what you did, when, and for how long.'],
  ['Notes', 'Write things down, pin them and find them again.'],
  ['Expenses', 'Record spending, split costs and settle up.'],
  ['Private chat', 'Messages that delete themselves after 24 hours.'],
] as const;

const SAMPLE = [
  { time: '07:10', title: 'Morning walk', length: '35m' },
  { time: '09:30', title: 'Project work', length: '2h 15m' },
  { time: '13:00', title: 'Lunch with family', length: '50m' },
  { time: '21:15', title: 'Read a book', length: '30m' },
];

export default async function HomePage() {
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      redirect('/dashboard');
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5 sm:px-6">
        <div className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-foreground">
          <LogoMark />
          Disciplo
        </div>
        <ThemeToggle iconOnly />
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-20 pt-8 sm:px-6 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <h1 className="text-[2.75rem] font-bold leading-[1.05] tracking-tight text-foreground sm:text-6xl">
              Remember where your day went.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-foreground-secondary">
              Your activity, notes, expenses and private chats in one calm place.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-accent px-7 text-[15px] font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
              >
                Create account
              </Link>
              <Link
                href="/login"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-border-strong bg-surface px-7 text-[15px] font-semibold text-foreground transition-colors hover:bg-surface-muted"
              >
                Sign in
              </Link>
            </div>
          </div>

          <div
            role="img"
            aria-label="Example day in Disciplo with four activities, 4 hours 10 minutes in total"
            className="rounded-3xl border border-border bg-surface p-6 sm:p-7"
          >
            <p className="text-5xl font-bold leading-none tracking-tight tabular-nums text-foreground">
              4h 10m
            </p>
            <p className="mt-2 text-sm text-foreground-secondary">
              logged today
            </p>
            <ul className="mt-6 divide-y divide-border">
              {SAMPLE.map((item) => (
                <li key={item.title} className="flex items-center gap-4 py-3">
                  <span className="text-sm tabular-nums text-muted">
                    {item.time}
                  </span>
                  <span className="flex-1 text-[15px] font-medium text-foreground">
                    {item.title}
                  </span>
                  <span className="text-sm tabular-nums text-foreground-secondary">
                    {item.length}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <dl className="mt-16 grid gap-x-8 gap-y-6 border-t border-border pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([title, text]) => (
            <div key={title}>
              <dt className="text-[15px] font-semibold text-foreground">
                {title}
              </dt>
              <dd className="mt-1 text-sm leading-relaxed text-foreground-secondary">
                {text}
              </dd>
            </div>
          ))}
        </dl>
      </main>
    </div>
  );
}
