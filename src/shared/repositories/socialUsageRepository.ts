import type { SupabaseClient } from '@supabase/supabase-js';
import {
  mapRowToUsageLimit,
  mapRowToUsageLog,
  type AppUsageLimit,
  type AppUsageLog,
} from '../domain/socialUsage';
import type { Database } from '../types/database';
import {
  err,
  mapSupabaseError,
  ok,
  zodToValidationError,
  type Result,
} from '../utils/result';
import {
  logAppUsageSchema,
  saveUsageLimitSchema,
  type LogAppUsageInput,
  type SaveUsageLimitInput,
} from '../validation/socialUsage';

export function createSocialUsageRepository(supabase: SupabaseClient<Database>) {
  return {
    async listLimits(userId: string): Promise<Result<AppUsageLimit[]>> {
      const { data, error } = await supabase
        .from('app_usage_limits')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToUsageLimit));
    },

    async createLimit(
      userId: string,
      input: SaveUsageLimitInput
    ): Promise<Result<AppUsageLimit>> {
      const parsed = saveUsageLimitSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid limit input.'));
      }

      const { data, error } = await supabase
        .from('app_usage_limits')
        .insert({
          user_id: userId,
          platform: parsed.data.platform,
          display_name: parsed.data.displayName,
          daily_limit_minutes: parsed.data.dailyLimitMinutes,
          is_active: parsed.data.isActive,
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToUsageLimit(data));
    },

    async updateLimit(
      userId: string,
      limitId: string,
      input: SaveUsageLimitInput
    ): Promise<Result<AppUsageLimit>> {
      const parsed = saveUsageLimitSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid limit input.'));
      }

      const { data, error } = await supabase
        .from('app_usage_limits')
        .update({
          platform: parsed.data.platform,
          display_name: parsed.data.displayName,
          daily_limit_minutes: parsed.data.dailyLimitMinutes,
          is_active: parsed.data.isActive,
        })
        .eq('id', limitId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToUsageLimit(data));
    },

    async deleteLimit(userId: string, limitId: string): Promise<Result<void>> {
      const { error } = await supabase
        .from('app_usage_limits')
        .delete()
        .eq('id', limitId)
        .eq('user_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },

    async listLogsForDate(
      userId: string,
      logDate: string
    ): Promise<Result<AppUsageLog[]>> {
      const { data, error } = await supabase
        .from('app_usage_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('log_date', logDate)
        .order('duration_minutes', { ascending: false });

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToUsageLog));
    },

    async listLogsForRange(
      userId: string,
      startDate: string,
      endDate: string
    ): Promise<Result<AppUsageLog[]>> {
      const { data, error } = await supabase
        .from('app_usage_logs')
        .select('*')
        .eq('user_id', userId)
        .gte('log_date', startDate)
        .lte('log_date', endDate)
        .order('log_date', { ascending: true });

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToUsageLog));
    },

    async upsertUsageLog(
      userId: string,
      input: LogAppUsageInput
    ): Promise<Result<AppUsageLog>> {
      const parsed = logAppUsageSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid usage log.'));
      }

      const { data: existing, error: findError } = await supabase
        .from('app_usage_logs')
        .select('*')
        .eq('user_id', userId)
        .ilike('app_name', parsed.data.appName)
        .eq('log_date', parsed.data.logDate)
        .maybeSingle();

      if (findError) return err(mapSupabaseError(findError));

      if (existing) {
        const { data, error } = await supabase
          .from('app_usage_logs')
          .update({
            limit_id: parsed.data.limitId ?? existing.limit_id,
            platform: parsed.data.platform,
            app_name: parsed.data.appName,
            duration_minutes: parsed.data.durationMinutes,
            source: parsed.data.source,
            note: parsed.data.note ?? null,
            logged_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
          .eq('user_id', userId)
          .select('*')
          .single();

        if (error) return err(mapSupabaseError(error));
        return ok(mapRowToUsageLog(data));
      }

      const { data, error } = await supabase
        .from('app_usage_logs')
        .insert({
          user_id: userId,
          limit_id: parsed.data.limitId ?? null,
          platform: parsed.data.platform,
          app_name: parsed.data.appName,
          log_date: parsed.data.logDate,
          duration_minutes: parsed.data.durationMinutes,
          source: parsed.data.source,
          note: parsed.data.note ?? null,
          logged_at: new Date().toISOString(),
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToUsageLog(data));
    },

    async deleteUsageLog(
      userId: string,
      logId: string
    ): Promise<Result<void>> {
      const { error } = await supabase
        .from('app_usage_logs')
        .delete()
        .eq('id', logId)
        .eq('user_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },
  };
}
