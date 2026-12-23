import { z } from 'zod';

export const activityCategorySchema = z.enum([
  'work',
  'study',
  'health',
  'home',
  'social',
  'rest',
  'other',
]);

export const activitySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Write what you did.')
    .max(160, 'Keep it under 160 characters.'),
  category: activityCategorySchema.default('other'),
  activityDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.'),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM.')
    .nullable()
    .optional(),
  durationMinutes: z
    .number()
    .int('Use whole minutes.')
    .min(1, 'Must be at least 1 minute.')
    .max(1440, 'Cannot exceed 24 hours.')
    .nullable()
    .optional(),
  details: z
    .string()
    .trim()
    .max(1000, 'Details cannot exceed 1000 characters.')
    .nullable()
    .optional(),
});

export type ActivityInput = z.input<typeof activitySchema>;
