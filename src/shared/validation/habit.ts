import { z } from 'zod';

export const habitCategorySchema = z.enum([
  'health',
  'fitness',
  'mindset',
  'learning',
  'work',
  'general',
]);

export const habitTypeSchema = z.enum(['boolean', 'quantitative']);

export const habitFrequencySchema = z.enum([
  'daily',
  'specific_days',
  'weekly_target',
]);

const habitFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Habit title is required.')
    .max(100, 'Title cannot exceed 100 characters.'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters.')
    .nullable()
    .optional(),
  category: habitCategorySchema.default('general'),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code.')
    .default('#4F46E5'),
  icon: z.string().trim().min(1).max(32).default('flame'),
  habitType: habitTypeSchema.default('boolean'),
  targetValue: z
    .number()
    .positive('Target must be greater than 0.')
    .max(100000, 'Target value is too large.')
    .default(1),
  unit: z
    .string()
    .trim()
    .max(24, 'Unit cannot exceed 24 characters.')
    .nullable()
    .optional(),
  frequencyType: habitFrequencySchema.default('daily'),
  scheduledDays: z
    .array(z.number().int().min(0).max(6))
    .min(1, 'Select at least one day.')
    .default([0, 1, 2, 3, 4, 5, 6]),
  weeklyTargetCount: z.number().int().min(1).max(7).default(7),
});

export const createHabitSchema = habitFieldsSchema.superRefine((data, ctx) => {
  if (data.habitType === 'quantitative' && (!data.unit || !data.unit.trim())) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Please specify a unit (e.g. pages, min, L).',
      path: ['unit'],
    });
  }
});

export const updateHabitSchema = habitFieldsSchema.partial();

export const logHabitSchema = z.object({
  habitId: z.string().uuid('Invalid habit id.'),
  logDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.'),
  completedValue: z.number().min(0, 'Value cannot be negative.'),
  isCompleted: z.boolean(),
  note: z.string().trim().max(500).nullable().optional(),
});

export type CreateHabitInput = z.infer<typeof createHabitSchema>;
export type UpdateHabitInput = z.infer<typeof updateHabitSchema>;
export type LogHabitInput = z.infer<typeof logHabitSchema>;
