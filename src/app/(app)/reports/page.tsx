import { redirect } from 'next/navigation';
import {
  addDays,
  createAnalyticsRepository,
  createProfileRepository,
  getLogicalToday,
  getPeriodDateRange,
} from '@consist/shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { ReportsWorkspace } from '@/components/reports/ReportsWorkspace';

export default async function ReportsPage() {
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

  const analyticsRepo = createAnalyticsRepository(supabase);
  const weeklyRange = getPeriodDateRange('weekly', todayStr);
  const heatmapStart = addDays(todayStr, -83);

  const [weeklyRes, heatmapRes] = await Promise.all([
    analyticsRepo.getPeriodAnalytics(weeklyRange.startDate, weeklyRange.endDate),
    analyticsRepo.getPeriodAnalytics(heatmapStart, todayStr),
  ]);

  return (
    <ReportsWorkspace
      todayStr={todayStr}
      initialPeriod="weekly"
      initialReport={weeklyRes.ok ? weeklyRes.data : null}
      heatmapDays={heatmapRes.ok ? heatmapRes.data.dailySeries : []}
    />
  );
}
