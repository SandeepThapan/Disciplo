import type { SupabaseClient } from '@supabase/supabase-js';
import { mapRowToActivity, type Activity } from '../domain/activity';
import type { Database } from '../types/database';
import {
  err,
  mapSupabaseError,
  ok,
  zodToValidationError,
  type Result,
} from '../utils/result';
import { activitySchema, type ActivityInput } from '../validation/activity';

export function createActivityRepository(supabase: SupabaseClient<Database>) {
  return {
    /** Both dates are inclusive. */
    async listActivities(
      userId: string,
      from: string,
      to: string
    ): Promise<Result<Activity[]>> {
      const { data, error } = await supabase
        .from('daily_activities')
        .select('*')
        .eq('user_id', userId)
        .gte('activity_date', from)
        .lte('activity_date', to);

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToActivity));
    },

    /** Creates an activity, or replaces the one with `activityId`. */
    async saveActivity(
      userId: string,
      input: ActivityInput,
      activityId?: string
    ): Promise<Result<Activity>> {
      const parsed = activitySchema.safeParse(input);
      if (!parsed.success) return err(zodToValidationError(parsed.error));

      const values = {
        title: parsed.data.title,
        category: parsed.data.category,
        activity_date: parsed.data.activityDate,
        start_time: parsed.data.startTime ?? null,
        duration_minutes: parsed.data.durationMinutes ?? null,
        details: parsed.data.details || null,
      };
      const table = supabase.from('daily_activities');
      const { data, error } = await (activityId
        ? table.update(values).eq('id', activityId).eq('user_id', userId)
        : table.insert({ ...values, user_id: userId })
      )
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToActivity(data));
    },

    async deleteActivity(
      userId: string,
      activityId: string
    ): Promise<Result<void>> {
      const { error } = await supabase
        .from('daily_activities')
        .delete()
        .eq('id', activityId)
        .eq('user_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },
  };
}
