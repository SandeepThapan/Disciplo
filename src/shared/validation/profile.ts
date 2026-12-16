import { z } from 'zod';

export const themePreferenceSchema = z.enum(['system', 'light', 'dark']);

export const updateProfileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters.')
    .max(30, 'Username cannot exceed 30 characters.')
    .regex(
      /^[a-zA-Z0-9_]+$/,
      'Username may only contain letters, numbers, and underscores.'
    )
    .nullable()
    .optional(),
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(80, 'Full name cannot exceed 80 characters.')
    .nullable()
    .optional(),
  timezone: z.string().trim().min(1, 'Timezone is required.').optional(),
  dayStartHour: z
    .number()
    .int()
    .min(0, 'Day start hour must be between 0 and 12.')
    .max(12, 'Day start hour must be between 0 and 12.')
    .optional(),
  dailyFocusGoalMinutes: z
    .number()
    .int()
    .min(15, 'Daily focus goal must be at least 15 minutes.')
    .max(720, 'Daily focus goal cannot exceed 720 minutes.')
    .optional(),
  themePreference: themePreferenceSchema.optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
