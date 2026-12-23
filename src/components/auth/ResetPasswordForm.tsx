'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createAuthRepository } from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

export function ResetPasswordForm({ email }: { email: string }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setLoading(true);
    try {
      const authRepo = createAuthRepository(createBrowserSupabaseClient());
      const result = await authRepo.updatePassword({ password, confirmPassword });
      if (!result.ok) {
        if (result.error.fieldErrors) setFieldErrors(result.error.fieldErrors);
        else setErrorMessage(result.error.message);
        return;
      }
      setDone(true);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to change your password.'
      );
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <Card className="p-5 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Password changed
        </h1>
        <p className="mt-2 text-sm text-foreground-secondary">
          Use your new password next time you sign in. Other devices have been
          signed out.
        </p>
        <Button
          className="mt-6 w-full"
          onClick={() => {
            router.push('/dashboard');
            router.refresh();
          }}
        >
          Continue to Disciplo
        </Button>
      </Card>
    );
  }

  return (
    <Card className="p-5 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        Choose a new password
      </h1>
      <p className="mb-6 mt-1 break-words text-sm text-foreground-secondary">
        For {email}
      </p>

      {errorMessage ? (
        <Alert tone="error" className="mb-5">
          {errorMessage}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password?.[0]}
          required
        />
        <Input
          label="Confirm new password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirmPassword?.[0]}
          required
        />
        <Button type="submit" loading={loading} className="w-full">
          Save new password
        </Button>
      </form>
    </Card>
  );
}
