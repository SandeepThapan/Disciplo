'use server';

import { revalidatePath } from 'next/cache';
import {
  adminSuspendUserSchema,
  adminUpdateRoleSchema,
  type AdminSuspendUserInput,
  type AdminUpdateRoleInput,
} from '@consist/shared';
import { requireAdminUser } from '@/lib/auth/requireAdmin';
import {
  createAdminSupabaseClient,
  isAdminSecretConfigured,
} from '@/lib/supabase/admin';

export interface AdminActionResult {
  ok: boolean;
  error?: string;
}

export async function updateUserRoleAction(
  input: AdminUpdateRoleInput
): Promise<AdminActionResult> {
  const { user: adminUser } = await requireAdminUser();

  if (!isAdminSecretConfigured()) {
    return {
      ok: false,
      error: 'Server-only SUPABASE_SECRET_KEY is not configured.',
    };
  }

  const parsed = adminUpdateRoleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid role update request.' };
  }

  if (
    parsed.data.targetUserId === adminUser.id &&
    parsed.data.nextRole !== 'admin'
  ) {
    return {
      ok: false,
      error: 'You cannot demote your own active admin account.',
    };
  }

  const adminClient = createAdminSupabaseClient();

  const { error: updateErr } = await adminClient
    .from('profiles')
    .update({ role: parsed.data.nextRole })
    .eq('id', parsed.data.targetUserId);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  await adminClient.from('admin_audit_logs').insert({
    admin_user_id: adminUser.id,
    action:
      parsed.data.nextRole === 'admin'
        ? 'promote_to_admin'
        : 'demote_to_user',
    target_user_id: parsed.data.targetUserId,
    metadata: { next_role: parsed.data.nextRole },
  });

  revalidatePath('/admin');
  return { ok: true };
}

export async function toggleUserSuspensionAction(
  input: AdminSuspendUserInput
): Promise<AdminActionResult> {
  const { user: adminUser } = await requireAdminUser();

  if (!isAdminSecretConfigured()) {
    return {
      ok: false,
      error: 'Server-only SUPABASE_SECRET_KEY is not configured.',
    };
  }

  const parsed = adminSuspendUserSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid user suspension request.' };
  }

  if (parsed.data.targetUserId === adminUser.id) {
    return { ok: false, error: 'You cannot suspend your own admin account.' };
  }

  const adminClient = createAdminSupabaseClient();

  const { error: authErr } = await adminClient.auth.admin.updateUserById(
    parsed.data.targetUserId,
    {
      ban_duration: parsed.data.suspended ? '876000h' : 'none',
    }
  );

  if (authErr) {
    return { ok: false, error: authErr.message };
  }

  await adminClient.from('admin_audit_logs').insert({
    admin_user_id: adminUser.id,
    action: parsed.data.suspended ? 'suspend_user' : 'restore_user',
    target_user_id: parsed.data.targetUserId,
    metadata: { suspended: parsed.data.suspended },
  });

  revalidatePath('/admin');
  return { ok: true };
}
