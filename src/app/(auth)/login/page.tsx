'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Sparkles } from 'lucide-react';
import { createAuthRepository } from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

export default function LoginPage() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<'password' | 'magic'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('error') === 'auth_callback_failed') {
      setErrorMessage(
        'That sign-in link is invalid or has expired. Please try again.'
      );
    }
  }, []);

  function getSafeNextPath() {
    const params = new URLSearchParams(window.location.search);
    const nextPath = params.get('next');
    return nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')
      ? nextPath
      : '/dashboard';
  }

  async function handleGoogleSso() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setSsoLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const nextPath = encodeURIComponent(getSafeNextPath());
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${nextPath}`,
        },
      });
      if (error) {
        setErrorMessage(error.message);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to start Google sign-in.'
      );
    } finally {
      setSsoLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});
    setLoading(true);

    try {
      const supabase = createBrowserSupabaseClient();

      if (authMode === 'magic') {
        const nextPath = encodeURIComponent(getSafeNextPath());
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${nextPath}`,
          },
        });
        if (error) {
          setErrorMessage(error.message);
          return;
        }
        setSuccessMessage(
          'Magic sign-in link sent! Check your email inbox to sign in.'
        );
        return;
      }

      const authRepo = createAuthRepository(supabase);
      const result = await authRepo.signIn({ email, password });

      if (!result.ok) {
        setErrorMessage(result.error.message);
        if (result.error.fieldErrors) {
          setFieldErrors(result.error.fieldErrors);
        }
        return;
      }

      router.push(getSafeNextPath());
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to sign in right now.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-5 sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Welcome back
        </h1>
        <p className="mt-1 text-sm text-foreground-secondary">
          Sign in to your activity, notes, expenses and chats.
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

      <Button
        type="button"
        variant="secondary"
        loading={ssoLoading}
        onClick={handleGoogleSso}
        className="w-full"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
          />
        </svg>
        <span>Continue with Google</span>
      </Button>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs font-medium text-foreground-secondary">
          or with email
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-surface-muted p-1">
        <button
          type="button"
          onClick={() => {
            setAuthMode('password');
            setErrorMessage(null);
            setSuccessMessage(null);
          }}
          className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
            authMode === 'password'
              ? 'bg-surface text-foreground shadow-sm'
              : 'text-foreground-secondary hover:text-foreground'
          }`}
        >
          Password
        </button>
        <button
          type="button"
          onClick={() => {
            setAuthMode('magic');
            setErrorMessage(null);
            setSuccessMessage(null);
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition-colors ${
            authMode === 'magic'
              ? 'bg-surface text-foreground shadow-sm'
              : 'text-foreground-secondary hover:text-foreground'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          <span>Email Link</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email?.[0]}
          required
        />

        {authMode === 'password' ? (
          <>
            <Input
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password?.[0]}
              required
            />

            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-accent hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          </>
        ) : null}

        <Button type="submit" loading={loading} className="w-full">
          {authMode === 'magic' ? (
            <>
              <Mail className="h-4 w-4" />
              <span>Send Magic Login Link</span>
            </>
          ) : (
            'Sign In'
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-foreground-secondary">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="font-medium text-accent hover:underline">
          Create one
        </Link>
      </p>
    </Card>
  );
}
