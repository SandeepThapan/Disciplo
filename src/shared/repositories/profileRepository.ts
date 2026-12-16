import type { SupabaseClient } from '@supabase/supabase-js';
import { mapRowToProfile, type Profile } from '../domain/profile';
import type { Database } from '../types/database';
import { AppError, err, mapSupabaseError, ok, type Result } from '../utils/result';
import {
  updateProfileSchema,
  type UpdateProfileInput,
} from '../validation/profile';

export function createProfileRepository(supabase: SupabaseClient<Database>) {
  return {
    async getProfile(userId: string): Promise<Result<Profile>> {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        return err(mapSupabaseError(error));
      }

      return ok(mapRowToProfile(data));
    },

    async updateProfile(
      userId: string,
      input: UpdateProfileInput
    ): Promise<Result<Profile>> {
      const parsed = updateProfileSchema.safeParse(input);
      if (!parsed.success) {
        const flattened = parsed.error.flatten().fieldErrors;
        const fieldErrors: Record<string, string[]> = {};
        for (const [k, v] of Object.entries(flattened)) {
          if (v && v.length > 0) fieldErrors[k] = v;
        }
        const firstMessage =
          Object.values(fieldErrors)[0]?.[0] ?? 'Invalid profile values.';
        return err(new AppError('VALIDATION_ERROR', firstMessage, fieldErrors));
      }

      const payload: Database['public']['Tables']['profiles']['Update'] = {};
      if (parsed.data.username !== undefined) {
        payload.username = parsed.data.username;
      }
      if (parsed.data.fullName !== undefined) {
        payload.full_name = parsed.data.fullName;
      }
      if (parsed.data.timezone !== undefined) {
        payload.timezone = parsed.data.timezone;
      }
      if (parsed.data.dayStartHour !== undefined) {
        payload.day_start_hour = parsed.data.dayStartHour;
      }
      if (parsed.data.dailyFocusGoalMinutes !== undefined) {
        payload.daily_focus_goal_minutes = parsed.data.dailyFocusGoalMinutes;
      }
      if (parsed.data.themePreference !== undefined) {
        payload.theme_preference = parsed.data.themePreference;
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', userId)
        .select('*')
        .single();

      if (error) {
        return err(mapSupabaseError(error));
      }

      return ok(mapRowToProfile(data));
    },
  };
}
