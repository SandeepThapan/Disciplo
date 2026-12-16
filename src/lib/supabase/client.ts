import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@consist/shared';
import { requireSupabaseEnv } from './env';

export function createBrowserSupabaseClient(): SupabaseClient<Database> {
  const { url, anonKey } = requireSupabaseEnv();
  return createBrowserClient<Database>(
    url,
    anonKey
  ) as unknown as SupabaseClient<Database>;
}
