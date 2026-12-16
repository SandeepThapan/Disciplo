'use client';

import React, { useMemo, useState, useTransition } from 'react';
import {
  Ban,
  CheckCircle2,
  Search,
  Shield,
  ShieldOff,
  UserCheck,
} from 'lucide-react';
import type { UserRole } from '@consist/shared';
import {
  toggleUserSuspensionAction,
  updateUserRoleAction,
} from '@/app/(app)/admin/actions';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';

export interface AdminUserRow {
  id: string;
  email: string;
  fullName: string | null;
  username: string | null;
  role: UserRole;
  timezone: string;
  createdAt: string;
  lastSignInAt: string | null;
  isSuspended: boolean;
}

export interface AdminAuditRow {
  id: string;
  action: string;
  adminEmail: string;
  targetEmail: string | null;
  createdAt: string;
}

export interface AdminStats {
  totalUsers: number;
  activeLast7Days: number;
  totalHabits: number;
  totalTasks: number;
  totalFocusHours: number;
}

export function AdminWorkspace({
  currentAdminId,
  stats,
  users,
  auditLogs,
}: {
  currentAdminId: string;
  stats: AdminStats;
  users: AdminUserRow[];
  auditLogs: AdminAuditRow[];
}) {
  const [query, setQuery] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.fullName ?? '').toLowerCase().includes(q) ||
        (u.username ?? '').toLowerCase().includes(q)
    );
  }, [users, query]);

  function handleRoleChange(userRow: AdminUserRow) {
    const nextRole: UserRole = userRow.role === 'admin' ? 'user' : 'admin';
    if (
      !window.confirm(
        `${nextRole === 'admin' ? 'Promote' : 'Demote'} ${userRow.email} to ${nextRole}?`
      )
    ) {
      return;
    }

    setBusyUserId(userRow.id);
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      try {
        const res = await updateUserRoleAction({
          targetUserId: userRow.id,
          nextRole,
        });
        if (!res.ok) {
          setErrorMessage(res.error ?? 'Failed to update role.');
          return;
        }
        setSuccessMessage(`Updated ${userRow.email} role to ${nextRole}.`);
      } finally {
        setBusyUserId(null);
      }
    });
  }

  function handleSuspension(userRow: AdminUserRow) {
    const nextSuspended = !userRow.isSuspended;
    if (
      !window.confirm(
        `${nextSuspended ? 'Suspend' : 'Restore'} access for ${userRow.email}?`
      )
    ) {
      return;
    }

    setBusyUserId(userRow.id);
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      try {
        const res = await toggleUserSuspensionAction({
          targetUserId: userRow.id,
          suspended: nextSuspended,
        });
        if (!res.ok) {
          setErrorMessage(res.error ?? 'Failed to update user status.');
          return;
        }
        setSuccessMessage(
          nextSuspended
            ? `Suspended ${userRow.email}.`
            : `Restored ${userRow.email}.`
        );
      } finally {
        setBusyUserId(null);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Admin Console
        </h1>
        <p className="mt-1 text-sm text-foreground-secondary">
          Server-verified system overview, user management, and audit log.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Total Users
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.totalUsers}
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            {stats.activeLast7Days} active in last 7d
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Total Habits
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.totalHabits}
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            Created across workspace
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Total Tasks
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.totalTasks}
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            All-time logged tasks
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Focus Logged
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-accent">
            {stats.totalFocusHours}h
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            Completed deep work hours
          </p>
        </Card>
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}
      {successMessage ? <Alert tone="success">{successMessage}</Alert> : null}

      {/* Users Table */}
      <Card>
        <CardHeader
          title={`Users (${filteredUsers.length})`}
          description="Manage roles and account suspension status."
          action={
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search email or name..."
                className="h-9 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-xs text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </div>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted">
                <th className="pb-3 pr-4 font-medium">User</th>
                <th className="pb-3 pr-4 font-medium">Role</th>
                <th className="pb-3 pr-4 font-medium">Status</th>
                <th className="pb-3 pr-4 font-medium">Timezone</th>
                <th className="pb-3 pr-4 font-medium">Last Sign-In</th>
                <th className="pb-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredUsers.map((row) => {
                const isSelf = row.id === currentAdminId;
                const rowBusy = isPending && busyUserId === row.id;

                return (
                  <tr key={row.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-foreground">
                        {row.fullName || row.username || 'Unnamed'}
                      </p>
                      <p className="text-xs text-muted">{row.email}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                          row.role === 'admin'
                            ? 'border-accent/30 bg-accent-subtle text-accent'
                            : 'border-border bg-surface-muted text-foreground-secondary'
                        }`}
                      >
                        {row.role === 'admin' ? (
                          <Shield className="h-3 w-3" />
                        ) : null}
                        {row.role}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      {row.isSuspended ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-danger">
                          <Ban className="h-3.5 w-3.5" />
                          Suspended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-xs text-foreground-secondary">
                      {row.timezone}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-muted">
                      {row.lastSignInAt
                        ? row.lastSignInAt.slice(0, 10)
                        : 'Never'}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isSelf || rowBusy}
                          onClick={() => handleRoleChange(row)}
                        >
                          {row.role === 'admin' ? (
                            <ShieldOff className="h-3.5 w-3.5" />
                          ) : (
                            <Shield className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {row.role === 'admin' ? 'Demote' : 'Make Admin'}
                          </span>
                        </Button>
                        <Button
                          size="sm"
                          variant={row.isSuspended ? 'secondary' : 'danger'}
                          disabled={isSelf || rowBusy}
                          onClick={() => handleSuspension(row)}
                        >
                          {row.isSuspended ? (
                            <UserCheck className="h-3.5 w-3.5" />
                          ) : (
                            <Ban className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {row.isSuspended ? 'Restore' : 'Suspend'}
                          </span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Audit Log */}
      <Card>
        <CardHeader
          title="Recent Admin Audit Log"
          description="Immutable log of administrative actions."
        />
        {auditLogs.length === 0 ? (
          <p className="text-sm text-foreground-secondary">
            No administrative actions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-4 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <span className="font-mono font-semibold text-foreground">
                    {log.action}
                  </span>
                  <p className="text-foreground-secondary">
                    By {log.adminEmail}
                    {log.targetEmail ? ` → ${log.targetEmail}` : ''}
                  </p>
                </div>
                <span className="font-mono text-muted">
                  {log.createdAt.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
