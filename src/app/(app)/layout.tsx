import React from 'react';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { getCurrentUserAndProfile } from '@/lib/auth/session';
import { AppShell } from '@/components/layout/AppShell';

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md rounded-xl border border-border bg-surface p-6 text-center">
          <h1 className="text-lg font-semibold text-foreground">
            Supabase Configuration Required
          </h1>
          <p className="mt-2 text-sm text-foreground-secondary">
            Add <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
            and{' '}
            <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
            to <code className="font-mono text-xs">apps/web/.env.local</code> to
            enable authentication and database access.
          </p>
        </div>
      </div>
    );
  }

  const { user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    redirect('/login');
  }

  return (
    <AppShell userEmail={user.email ?? 'Member'} profile={profile}>
      {children}
    </AppShell>
  );
}
