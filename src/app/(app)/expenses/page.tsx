import { redirect } from 'next/navigation';
import {
  createExpenseRepository,
  getLogicalToday,
} from '@consist/shared';
import { getCurrentUserAndProfile } from '@/lib/auth/session';
import { ExpensesWorkspace } from '@/components/expenses/ExpensesWorkspace';

export default async function ExpensesPage() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    redirect('/login');
  }

  const todayStr = getLogicalToday(
    profile?.timezone ?? 'UTC',
    profile?.dayStartHour ?? 0
  );
  const selfName =
    profile?.fullName?.split(' ')[0] ||
    profile?.username ||
    'You';

  const expenseRepo = createExpenseRepository(supabase);
  const [groupsRes, ledgerRes, friendRequestsRes] = await Promise.all([
    expenseRepo.listGroups(user.id),
    expenseRepo.listLedger(),
    expenseRepo.listFriendRequests(),
  ]);

  return (
    <ExpensesWorkspace
      userId={user.id}
      selfName={selfName}
      todayStr={todayStr}
      initialGroups={groupsRes.ok ? groupsRes.data : []}
      initialExpenses={ledgerRes.ok ? ledgerRes.data.expenses : []}
      initialSettlements={ledgerRes.ok ? ledgerRes.data.settlements : []}
      initialFriendRequests={
        friendRequestsRes.ok ? friendRequestsRes.data : []
      }
    />
  );
}
