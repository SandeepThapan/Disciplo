import React from 'react';
import Link from 'next/link';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { Card } from '@/components/ui/Card';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  if (!error && isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) return <ResetPasswordForm email={user.email ?? ''} />;
  }

  return (
    <Card className="p-5 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        This reset link didn&apos;t work
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-foreground-secondary">
        It may have expired, been used already, or been opened in a different
        browser from the one you requested it in. Request a new link and open it
        in the same browser.
      </p>
      <Link
        href="/forgot-password"
        className="mt-6 flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
      >
        Get a new link
      </Link>
    </Card>
  );
}
