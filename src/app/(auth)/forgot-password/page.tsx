'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { createAuthRepository } from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const authRepo = createAuthRepository(supabase);
      const redirectTo = `${window.location.origin}/auth/callback?next=/settings`;
      const result = await authRepo.resetPassword({ email }, redirectTo);

      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }

      setSuccessMessage(
        'If an account exists for that email, a reset link has been sent.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to send reset email.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Reset password
        </h1>
        <p className="mt-1 text-sm text-foreground-secondary">
          Enter your email and we&apos;ll send you a recovery link.
        </p>
      </div>

      {errorMessage ? (
        <Alert tone="error" className="mb-5">
          {errorMessage}
        </Alert>
      ) : null}

      {successMessage ? (
        <Alert tone="success" className="mb-5">
          {successMessage}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Button type="submit" loading={loading} className="w-full">
          Send Reset Link
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-foreground-secondary">
        Remembered your password?{' '}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Back to sign in
        </Link>
      </p>
    </Card>
  );
}
