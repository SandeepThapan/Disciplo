import { z } from 'zod';

export const focusModeSchema = z.enum([
  'pomodoro',
  'deep_work',
  'short_break',
  'long_break',
]);

export const startFocusSessionSchema = z.object({
  mode: focusModeSchema.default('pomodoro'),
  plannedDurationSec: z
    .number()
    .int()
    .min(60, 'Minimum session length is 1 minute.')
    .max(14400, 'Maximum session length is 4 hours.'),
  sessionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Session date must be YYYY-MM-DD.'),
  taskId: z.string().uuid().nullable().optional(),
  habitId: z.string().uuid().nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
});

export const finishFocusSessionSchema = z.object({
  actualDurationSec: z.number().int().min(0).max(14400),
  note: z.string().trim().max(500).nullable().optional(),
});

export type StartFocusSessionInput = z.infer<typeof startFocusSessionSchema>;
export type FinishFocusSessionInput = z.infer<typeof finishFocusSessionSchema>;
