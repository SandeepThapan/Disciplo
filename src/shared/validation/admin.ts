import { z } from 'zod';

export const userRoleSchema = z.enum(['user', 'admin']);

export const adminUpdateRoleSchema = z.object({
  targetUserId: z.string().uuid('Invalid user ID.'),
  nextRole: userRoleSchema,
});

export const adminSuspendUserSchema = z.object({
  targetUserId: z.string().uuid('Invalid user ID.'),
  suspended: z.boolean(),
});

export type AdminUpdateRoleInput = z.infer<typeof adminUpdateRoleSchema>;
export type AdminSuspendUserInput = z.infer<typeof adminSuspendUserSchema>;
