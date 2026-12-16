import { redirect } from 'next/navigation';
import {
  createHabitRepository,
  createProfileRepository,
  createRoutineRepository,
  getLogicalToday,
} from '@consist/shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { RoutinesWorkspace } from '@/components/routines/RoutinesWorkspace';

export default async function RoutinesPage() {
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

  const routineRepo = createRoutineRepository(supabase);
  const habitRepo = createHabitRepository(supabase);

  const [routinesRes, habitsRes] = await Promise.all([
    routineRepo.listRoutinesWithStatus(user.id, todayStr, {
      includeInactive: true,
    }),
    habitRepo.listHabitsWithStatus(user.id, todayStr),
  ]);

  const initialRoutines = routinesRes.ok ? routinesRes.data : [];
  const availableHabits = habitsRes.ok
    ? habitsRes.data
        .map((h) => h.habit)
        .filter((h) => h.habitType === 'boolean')
    : [];

  return (
    <RoutinesWorkspace
      userId={user.id}
      todayStr={todayStr}
      initialRoutines={initialRoutines}
      availableHabits={availableHabits}
    />
  );
}
