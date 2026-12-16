import { redirect } from 'next/navigation';
import {
  createHabitRepository,
  createProfileRepository,
  createReminderRepository,
  createRoutineRepository,
  createTaskRepository,
  getLogicalToday,
} from '@consist/shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { RemindersWorkspace } from '@/components/reminders/RemindersWorkspace';

export default async function RemindersPage() {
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
  const timezone = profile?.timezone ?? 'UTC';
  const todayStr = getLogicalToday(timezone, profile?.dayStartHour ?? 0);

  const reminderRepo = createReminderRepository(supabase);
  const habitRepo = createHabitRepository(supabase);
  const routineRepo = createRoutineRepository(supabase);
  const taskRepo = createTaskRepository(supabase);

  const [remindersRes, habitsRes, routinesRes, tasksRes] = await Promise.all([
    reminderRepo.listReminders(user.id),
    habitRepo.listHabitsWithStatus(user.id, todayStr),
    routineRepo.listRoutinesWithStatus(user.id, todayStr),
    taskRepo.listTasks(user.id),
  ]);

  return (
    <RemindersWorkspace
      userId={user.id}
      timezone={timezone}
      initialReminders={remindersRes.ok ? remindersRes.data : []}
      habits={habitsRes.ok ? habitsRes.data.map((h) => h.habit) : []}
      routines={routinesRes.ok ? routinesRes.data.map((r) => r.routine) : []}
      tasks={
        tasksRes.ok
          ? tasksRes.data.filter(
              (t) => t.status === 'pending' || t.status === 'in_progress'
            )
          : []
      }
    />
  );
}
