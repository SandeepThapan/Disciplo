import { redirect } from 'next/navigation';
import {
  createRoutineRepository,
  createTaskRepository,
  getLogicalToday,
} from '@consist/shared';
import { getCurrentUserAndProfile } from '@/lib/auth/session';
import { TasksWorkspace } from '@/components/tasks/TasksWorkspace';

export default async function TasksPage() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    redirect('/login');
  }

  const todayStr = getLogicalToday(
    profile?.timezone ?? 'UTC',
    profile?.dayStartHour ?? 0
  );

  const taskRepo = createTaskRepository(supabase);
  const routineRepo = createRoutineRepository(supabase);

  const [tasksRes, routinesRes] = await Promise.all([
    taskRepo.listTasks(user.id),
    routineRepo.listRoutinesWithStatus(user.id, todayStr),
  ]);

  const initialTasks = tasksRes.ok ? tasksRes.data : [];
  const routines = routinesRes.ok
    ? routinesRes.data.map((r) => r.routine)
    : [];

  return (
    <TasksWorkspace
      userId={user.id}
      todayStr={todayStr}
      initialTasks={initialTasks}
      routines={routines}
    />
  );
}
