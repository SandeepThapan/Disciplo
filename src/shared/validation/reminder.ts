import { z } from 'zod';

export const reminderTargetTypeSchema = z.enum([
  'habit',
  'routine',
  'task',
  'general',
]);

export const reminderSchema = z
  .object({
    targetType: reminderTargetTypeSchema.default('general'),
    targetId: z.string().uuid().nullable().optional(),
    title: z
      .string()
      .trim()
      .min(1, 'Reminder title is required.')
      .max(100, 'Reminder title cannot exceed 100 characters.'),
    body: z
      .string()
      .trim()
      .max(300, 'Message cannot exceed 300 characters.')
      .nullable()
      .optional(),
    reminderTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Use HH:MM 24h format.'),
    daysOfWeek: z
      .array(z.number().int().min(0).max(6))
      .min(1, 'Select at least one day.')
      .default([0, 1, 2, 3, 4, 5, 6]),
    isEnabled: z.boolean().default(true),
    timezone: z.string().min(1).default('UTC'),
  })
  .superRefine((data, ctx) => {
    if (data.targetType !== 'general' && !data.targetId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Select a ${data.targetType} to link this reminder to.`,
        path: ['targetId'],
      });
    }
  });

export type SaveReminderInput = z.infer<typeof reminderSchema>;
