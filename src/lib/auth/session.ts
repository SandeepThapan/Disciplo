import { cache } from 'react';
import { createProfileRepository, type Profile } from '@consist/shared';
import type { User } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface ServerSessionContext {
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  user: User | null;
  profile: Profile | null;
}

/**
 * Memoizes auth + profile resolution per server request so layout and page
 * components do not repeat identical Supabase roundtrips.
 */
export const getCurrentUserAndProfile = cache(
  async (): Promise<ServerSessionContext> => {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { supabase, user: null, profile: null };
    }

    const profileRepo = createProfileRepository(supabase);
    const profileResult = await profileRepo.getProfile(user.id);
    const profile = profileResult.ok ? profileResult.data : null;

    return { supabase, user, profile };
  }
);
