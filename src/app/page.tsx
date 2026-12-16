import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Flame,
  Receipt,
  Timer,
} from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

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
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5 text-base font-bold tracking-tight text-foreground">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-hover text-xs font-bold text-accent-foreground shadow-sm shadow-accent/25">
            D
          </span>
          <span>Disciplo</span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            href="/login"
            className="hidden rounded-xl border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted sm:inline-flex"
          >
            Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 pb-20 pt-8 text-center animate-fade-in-up">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-subtle px-4 py-1.5 text-xs font-semibold text-accent">
          <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
          Personal Discipline &amp; Productivity OS
        </div>

        <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-foreground sm:text-6xl">
          Build unbreakable{' '}
          <span className="bg-gradient-to-r from-accent to-success bg-clip-text text-transparent">
            daily consistency
          </span>
          .
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-foreground-secondary sm:text-lg">
          One clean workspace for habits, time-blocked routines, deep focus
          sessions, productivity reports, and shared Splitwise expenses.
        </p>

        <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/register"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-7 text-sm font-semibold text-accent-foreground shadow-md shadow-accent/25 transition-all duration-150 hover:bg-accent-hover active:scale-[0.98] sm:w-auto"
          >
            <span>Get Started Free</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/login"
            className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-border bg-surface px-7 text-sm font-semibold text-foreground shadow-sm transition-all duration-150 hover:border-border-strong hover:bg-surface-muted active:scale-[0.98] sm:w-auto"
          >
            Sign In
          </Link>
        </div>

        <div className="mt-14 grid w-full grid-cols-1 gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong">
            <div className="inline-flex rounded-xl bg-success-subtle p-2.5 text-success">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="mt-4 text-sm font-semibold text-foreground">
              Habits &amp; Streaks
            </p>
            <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
              Boolean &amp; measurable tracking with timezone-safe streak math.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong">
            <div className="inline-flex rounded-xl bg-warning-subtle p-2.5 text-warning">
              <Flame className="h-5 w-5" />
            </div>
            <p className="mt-4 text-sm font-semibold text-foreground">
              Routines &amp; Tasks
            </p>
            <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
              Morning and evening protocols with habit-linked checklists.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong">
            <div className="inline-flex rounded-xl bg-accent-subtle p-2.5 text-accent">
              <Timer className="h-5 w-5" />
            </div>
            <p className="mt-4 text-sm font-semibold text-foreground">
              Focus &amp; Reports
            </p>
            <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
              Drift-free Pomodoro timer with 12-week consistency heatmaps.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong">
            <div className="inline-flex rounded-xl bg-accent-subtle p-2.5 text-accent">
              <Receipt className="h-5 w-5" />
            </div>
            <p className="mt-4 text-sm font-semibold text-foreground">
              Splitwise &amp; Wellbeing
            </p>
            <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
              Group &amp; direct expense splits plus daily social app limits.
            </p>
          </div>
        </div>

        <div className="mt-10 flex items-center gap-2 text-xs text-muted">
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Installable Web App (PWA) synced via Supabase</span>
        </div>
      </main>
    </div>
  );
}
