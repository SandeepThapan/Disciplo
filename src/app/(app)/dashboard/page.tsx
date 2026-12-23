import { redirect } from 'next/navigation';
import {
  computeCurrencyLedgers,
  createActivityRepository,
  createChatRepository,
  createExpenseRepository,
  createNoteRepository,
  getLogicalToday,
} from '@consist/shared';
import { getCurrentUserAndProfile } from '@/lib/auth/session';
import { TodayView } from '@/components/dashboard/TodayView';

export default async function DashboardPage() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();
  if (!user) redirect('/login');

  const todayStr = getLogicalToday(
    profile?.timezone ?? 'UTC',
    profile?.dayStartHour ?? 0
  );
  const firstName =
    profile?.fullName?.split(' ')[0] || profile?.username || 'there';

  const expenseRepo = createExpenseRepository(supabase);
  const [activities, notes, ledger, groups, threads] = await Promise.all([
    createActivityRepository(supabase).listActivities(
      user.id,
      todayStr,
      todayStr
    ),
    createNoteRepository(supabase).listNotes(user.id, 5),
    expenseRepo.listLedger(),
    expenseRepo.listGroups(user.id),
    createChatRepository(supabase).listThreads(),
  ]);

  const expenses = ledger.ok ? ledger.data.expenses : [];
  const settlements = ledger.ok ? ledger.data.settlements : [];
  // Same aliases as the Expenses page, so both show the same balance.
  const selfName = profile?.fullName?.split(' ')[0] || profile?.username || 'You';
  const groupAliases = (groups.ok ? groups.data : [])
    .flatMap((g) => g.members)
    .filter((m) => m.isSelf || m.linkedUserId === user.id)
    .map((m) => m.displayName);

  return (
    <TodayView
      userId={user.id}
      firstName={firstName}
      todayStr={todayStr}
      activities={activities.ok ? activities.data : []}
      notes={notes.ok ? notes.data : []}
      expenses={expenses}
      ledger={
        computeCurrencyLedgers(expenses, settlements, [
          selfName,
          'You',
          ...groupAliases,
        ])[0]
      }
      threads={threads.ok ? threads.data : []}
    />
  );
}
