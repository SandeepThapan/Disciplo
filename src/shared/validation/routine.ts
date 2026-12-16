import { z } from 'zod';

export const routineTimeOfDaySchema = z.enum([
  'morning',
  'afternoon',
  'evening',
  'anytime',
]);

export const routineStepInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: z
    .string()
    .trim()
    .min(1, 'Step title is required.')
    .max(120, 'Step title cannot exceed 120 characters.'),
  estimatedMinutes: z
    .number()
    .int()
    .min(1, 'Minimum 1 minute per step.')
    .max(240, 'Maximum 240 minutes per step.')
    .default(5),
  habitId: z.string().uuid().nullable().optional(),
});

export const createRoutineSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Routine title is required.')
    .max(100, 'Routine title cannot exceed 100 characters.'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters.')
    .nullable()
    .optional(),
  timeOfDay: routineTimeOfDaySchema.default('morning'),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Use HH:MM 24h format.')
    .nullable()
    .optional(),
  scheduledDays: z
    .array(z.number().int().min(0).max(6))
    .min(1, 'Select at least one scheduled day.')
    .default([0, 1, 2, 3, 4, 5, 6]),
  steps: z
    .array(routineStepInputSchema)
    .min(1, 'Add at least one step to the routine.')
    .max(30, 'Maximum 30 steps per routine.'),
});

export const updateRoutineSchema = createRoutineSchema;

export const toggleRoutineStepSchema = z.object({
  routineId: z.string().uuid(),
  routineStepId: z.string().uuid(),
  logDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.'),
  completed: z.boolean(),
  linkedHabitId: z.string().uuid().nullable().optional(),
});

export type RoutineStepInput = z.infer<typeof routineStepInputSchema>;
export type CreateRoutineInput = z.infer<typeof createRoutineSchema>;
export type UpdateRoutineInput = z.infer<typeof updateRoutineSchema>;
export type ToggleRoutineStepInput = z.infer<typeof toggleRoutineStepSchema>;
