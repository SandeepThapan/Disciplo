import { redirect } from 'next/navigation';
import {
  addDays,
  createProfileRepository,
  createSocialUsageRepository,
  getLogicalToday,
} from '@consist/shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { SocialUsageWorkspace } from '@/components/digital-wellbeing/SocialUsageWorkspace';

export default async function DigitalWellbeingPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const profileRepo = createProfileRepository(supabase);
  const profileRes = await profileRepo.getProfile(user.id);
  const profile = profileRes.ok ? profileRes.data : null;

  const todayStr = getLogicalToday(
    profile?.timezone ?? 'UTC',
    profile?.dayStartHour ?? 0
  );

  const usageRepo = createSocialUsageRepository(supabase);
  const [limitsRes, dayRes, weekRes] = await Promise.all([
    usageRepo.listLimits(user.id),
    usageRepo.listLogsForDate(user.id, todayStr),
    usageRepo.listLogsForRange(user.id, addDays(todayStr, -6), todayStr),
  ]);

  return (
    <SocialUsageWorkspace
      userId={user.id}
      todayStr={todayStr}
      initialLimits={limitsRes.ok ? limitsRes.data : []}
      initialTodayLogs={dayRes.ok ? dayRes.data : []}
      initialWeekLogs={weekRes.ok ? weekRes.data : []}
    />
  );
}
