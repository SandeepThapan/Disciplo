import { redirect } from 'next/navigation';
import {
  addDays,
  createActivityRepository,
  getLogicalToday,
} from '@consist/shared';
import { getCurrentUserAndProfile } from '@/lib/auth/session';
import { ActivityWorkspace } from '@/components/activity/ActivityWorkspace';

export default async function ActivityPage() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();
  if (!user) redirect('/login');

  const todayStr = getLogicalToday(
    profile?.timezone ?? 'UTC',
    profile?.dayStartHour ?? 0
  );
  const res = await createActivityRepository(supabase).listActivities(
    user.id,
    addDays(todayStr, -6),
    todayStr
  );

  return (
    <ActivityWorkspace
      userId={user.id}
      todayStr={todayStr}
      initialActivities={res.ok ? res.data : []}
      initialError={res.ok ? null : res.error.message}
    />
  );
}
