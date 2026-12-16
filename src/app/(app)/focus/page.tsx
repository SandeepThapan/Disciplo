import { redirect } from 'next/navigation';
import {
  createFocusRepository,
  createHabitRepository,
  createProfileRepository,
  createTaskRepository,
  getLogicalToday,
} from '@consist/shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { FocusWorkspace } from '@/components/focus/FocusWorkspace';

export default async function FocusPage() {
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

  const focusRepo = createFocusRepository(supabase);
  const taskRepo = createTaskRepository(supabase);
  const habitRepo = createHabitRepository(supabase);

  const [activeRes, sessionsRes, tasksRes, habitsRes] = await Promise.all([
    focusRepo.getActiveSession(user.id),
    focusRepo.listSessionsForDate(user.id, todayStr),
    taskRepo.listTasks(user.id),
    habitRepo.listHabitsWithStatus(user.id, todayStr),
  ]);

  const openTasks = tasksRes.ok
    ? tasksRes.data.filter(
        (t) => t.status === 'pending' || t.status === 'in_progress'
      )
    : [];
  const activeHabits = habitsRes.ok
    ? habitsRes.data.map((h) => h.habit)
    : [];

  return (
    <FocusWorkspace
      userId={user.id}
      todayStr={todayStr}
      dailyGoalMinutes={profile?.dailyFocusGoalMinutes ?? 120}
      initialActiveSession={activeRes.ok ? activeRes.data : null}
      initialTodaySessions={sessionsRes.ok ? sessionsRes.data : []}
      openTasks={openTasks}
      activeHabits={activeHabits}
    />
  );
}
