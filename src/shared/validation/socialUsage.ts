import { z } from 'zod';

export const socialPlatformSchema = z.enum([
  'instagram',
  'tiktok',
  'youtube',
  'x',
  'reddit',
  'facebook',
  'snapchat',
  'other',
]);

export const usageLogSourceSchema = z.enum([
  'manual',
  'android_usage_stats',
  'ios_screen_time',
  'browser_extension',
]);

export const saveUsageLimitSchema = z.object({
  platform: socialPlatformSchema.default('other'),
  displayName: z
    .string()
    .trim()
    .min(1, 'App name is required.')
    .max(60, 'App name cannot exceed 60 characters.'),
  dailyLimitMinutes: z
    .number()
    .int()
    .min(5, 'Minimum daily limit is 5 minutes.')
    .max(600, 'Maximum daily limit is 600 minutes.'),
  isActive: z.boolean().default(true),
});

export const logAppUsageSchema = z.object({
  limitId: z.string().uuid().nullable().optional(),
  platform: socialPlatformSchema.default('other'),
  appName: z
    .string()
    .trim()
    .min(1, 'App name is required.')
    .max(60, 'App name cannot exceed 60 characters.'),
  logDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Log date must be YYYY-MM-DD.'),
  durationMinutes: z
    .number()
    .int()
    .min(0, 'Duration cannot be negative.')
    .max(1440, 'Duration cannot exceed 1440 minutes.'),
  source: usageLogSourceSchema.default('manual'),
  note: z.string().trim().max(300).nullable().optional(),
});

export type SaveUsageLimitInput = z.infer<typeof saveUsageLimitSchema>;
export type LogAppUsageInput = z.infer<typeof logAppUsageSchema>;
