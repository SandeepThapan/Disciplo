import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const RESET_PATH = '/reset-password';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const next = searchParams.get('next') ?? '/dashboard';
  let destination = next.startsWith('/') ? next : '/dashboard';
  if (searchParams.get('type') === 'recovery') destination = RESET_PATH;

  if (isSupabaseConfigured() && (code || tokenHash)) {
    const supabase = await createServerSupabaseClient();

    if (tokenHash) {
      // Works on any device, unlike `code`, which is tied to the browser that
      // asked for the email.
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: destination === RESET_PATH ? 'recovery' : 'email',
      });
      if (!error) return NextResponse.redirect(`${origin}${destination}`);
    } else if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        // `next` is lost when Supabase falls back to the site URL, so also
        // trust the marker auth-js stored when the reset was requested.
        const { redirectType } = data as { redirectType?: string | null };
        if (redirectType === 'recovery') destination = RESET_PATH;
        return NextResponse.redirect(`${origin}${destination}`);
      }
    }
  }

  return NextResponse.redirect(
    destination === RESET_PATH
      ? `${origin}${RESET_PATH}?error=link`
      : `${origin}/login?error=auth_callback_failed`
  );
}
