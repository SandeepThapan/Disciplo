import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { createProfileRepository, type Profile } from '@consist/shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function requireAdminUser(): Promise<{
  user: User;
  profile: Profile;
}> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const profileRepo = createProfileRepository(supabase);
  const profileRes = await profileRepo.getProfile(user.id);

  if (!profileRes.ok || profileRes.data.role !== 'admin') {
    redirect('/dashboard');
  }

  return { user, profile: profileRes.data };
}
