import { redirect } from 'next/navigation';
import { createProfileRepository } from '@consist/shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { ProfileSettingsForm } from '@/components/settings/ProfileSettingsForm';

export default async function SettingsPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const profileRepo = createProfileRepository(supabase);
  const profileResult = await profileRepo.getProfile(user.id);
  const profile = profileResult.ok ? profileResult.data : null;

  return (
    <ProfileSettingsForm
      userId={user.id}
      userEmail={user.email ?? ''}
      initialProfile={profile}
    />
  );
}
