import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@consist/shared';

function getServerAdminSecret(): string | null {
  if (typeof window !== 'undefined') {
    throw new Error('createAdminSupabaseClient must never run in the browser.');
  }
  return (
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    null
  );
}

export function isAdminSecretConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && getServerAdminSecret()
  );
}

export function createAdminSupabaseClient(): SupabaseClient<Database> {
  if (typeof window !== 'undefined') {
    throw new Error('createAdminSupabaseClient must never run in the browser.');
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = getServerAdminSecret();

  if (!url || !secretKey) {
    throw new Error(
      'Missing server-only SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).'
    );
  }

  return createClient<Database>(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
