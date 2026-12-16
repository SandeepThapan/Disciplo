import { redirect } from 'next/navigation';
import {
  createHabitRepository,
  getLogicalToday,
} from '@consist/shared';
import { getCurrentUserAndProfile } from '@/lib/auth/session';
import { HabitsWorkspace } from '@/components/habits/HabitsWorkspace';

export default async function HabitsPage() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    redirect('/login');
  }

  const todayStr = getLogicalToday(
    profile?.timezone ?? 'UTC',
    profile?.dayStartHour ?? 0
  );

  const habitRepo = createHabitRepository(supabase);
  const habitsRes = await habitRepo.listHabitsWithStatus(user.id, todayStr, {
    includeArchived: true,
  });
  const initialItems = habitsRes.ok ? habitsRes.data : [];

  return (
    <HabitsWorkspace
      userId={user.id}
      todayStr={todayStr}
      initialItems={initialItems}
    />
  );
}
