import { requireAdminUser } from '@/lib/auth/requireAdmin';
import {
  createAdminSupabaseClient,
  isAdminSecretConfigured,
} from '@/lib/supabase/admin';
import { Alert } from '@/components/ui/Alert';
import { Card } from '@/components/ui/Card';
import {
  AdminWorkspace,
  type AdminAuditRow,
  type AdminUserRow,
} from '@/components/admin/AdminWorkspace';

export default async function AdminPage() {
  const { user: currentAdmin } = await requireAdminUser();

  if (!isAdminSecretConfigured()) {
    return (
      <Card className="mx-auto max-w-xl space-y-4">
        <h1 className="text-xl font-semibold text-foreground">
          Server-Only Admin Key Required
        </h1>
        <Alert tone="info">
          Your account has <code className="font-mono text-xs">admin</code>{' '}
          role, but the server-only{' '}
          <code className="font-mono text-xs">SUPABASE_SECRET_KEY</code> is not
          configured yet.
        </Alert>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          Add{' '}
          <code className="font-mono text-xs">
            SUPABASE_SECRET_KEY=your-secret-key
          </code>{' '}
          (with <strong>no</strong>{' '}
          <code className="font-mono text-xs">NEXT_PUBLIC_</code> prefix) to{' '}
          <code className="font-mono text-xs">apps/web/.env.local</code> and
          restart the Next.js server. Never place this key in{' '}
          <code className="font-mono text-xs">apps/mobile/.env</code>.
        </p>
      </Card>
    );
  }

  const adminClient = createAdminSupabaseClient();
  const sevenDaysAgoIso = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000
  ).toISOString();

  const [
    authUsersRes,
    profilesRes,
    habitsCountRes,
    tasksCountRes,
    focusRes,
    auditRes,
  ] = await Promise.all([
    adminClient.auth.admin.listUsers({ page: 1, perPage: 200 }),
    adminClient.from('profiles').select('*'),
    adminClient.from('habits').select('id', { count: 'exact', head: true }),
    adminClient.from('tasks').select('id', { count: 'exact', head: true }),
    adminClient
      .from('focus_sessions')
      .select('actual_duration_sec')
      .eq('status', 'completed'),
    adminClient
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(25),
  ]);

  const authUsers = authUsersRes.data?.users ?? [];
  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p])
  );
  const emailById = new Map(
    authUsers.map((u) => [u.id, u.email ?? 'Unknown'])
  );

  const nowMs = Date.now();
  const users: AdminUserRow[] = authUsers.map((u) => {
    const profile = profileMap.get(u.id);
    const bannedUntil = (u as unknown as { banned_until?: string | null })
      .banned_until;
    const isSuspended = Boolean(
      bannedUntil && new Date(bannedUntil).getTime() > nowMs
    );

    return {
      id: u.id,
      email: u.email ?? 'No email',
      fullName: profile?.full_name ?? null,
      username: profile?.username ?? null,
      role: profile?.role ?? 'user',
      timezone: profile?.timezone ?? 'UTC',
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      isSuspended,
    };
  });

  const activeLast7Days = authUsers.filter(
    (u) => u.last_sign_in_at && u.last_sign_in_at >= sevenDaysAgoIso
  ).length;

  const totalFocusSec = (focusRes.data ?? []).reduce(
    (sum, s) => sum + (s.actual_duration_sec ?? 0),
    0
  );

  const auditLogs: AdminAuditRow[] = (auditRes.data ?? []).map((a) => ({
    id: a.id,
    action: a.action,
    adminEmail: emailById.get(a.admin_user_id) ?? a.admin_user_id,
    targetEmail: a.target_user_id
      ? (emailById.get(a.target_user_id) ?? a.target_user_id)
      : null,
    createdAt: a.created_at,
  }));

  return (
    <AdminWorkspace
      currentAdminId={currentAdmin.id}
      stats={{
        totalUsers: users.length,
        activeLast7Days,
        totalHabits: habitsCountRes.count ?? 0,
        totalTasks: tasksCountRes.count ?? 0,
        totalFocusHours: Math.round((totalFocusSec / 3600) * 10) / 10,
      }}
      users={users}
      auditLogs={auditLogs}
    />
  );
}
