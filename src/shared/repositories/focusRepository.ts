import type { SupabaseClient } from '@supabase/supabase-js';
import { mapRowToFocusSession, type FocusSession } from '../domain/focus';
import type { Database } from '../types/database';
import {
  err,
  mapSupabaseError,
  ok,
  zodToValidationError,
  type Result,
} from '../utils/result';
import {
  finishFocusSessionSchema,
  startFocusSessionSchema,
  type FinishFocusSessionInput,
  type StartFocusSessionInput,
} from '../validation/focus';

export function createFocusRepository(supabase: SupabaseClient<Database>) {
  return {
    async getActiveSession(userId: string): Promise<Result<FocusSession | null>> {
      const { data, error } = await supabase
        .from('focus_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'running')
        .maybeSingle();

      if (error) return err(mapSupabaseError(error));
      return ok(data ? mapRowToFocusSession(data) : null);
    },

    async listSessionsForDate(
      userId: string,
      sessionDate: string
    ): Promise<Result<FocusSession[]>> {
      const { data, error } = await supabase
        .from('focus_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('session_date', sessionDate)
        .neq('status', 'running')
        .order('started_at', { ascending: false });

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToFocusSession));
    },

    async listRecentSessions(
      userId: string,
      limit = 20
    ): Promise<Result<FocusSession[]>> {
      const { data, error } = await supabase
        .from('focus_sessions')
        .select('*')
        .eq('user_id', userId)
        .neq('status', 'running')
        .order('started_at', { ascending: false })
        .limit(limit);

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToFocusSession));
    },

    async startSession(
      userId: string,
      input: StartFocusSessionInput
    ): Promise<Result<FocusSession>> {
      const parsed = startFocusSessionSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid focus session.'));
      }

      const { data, error } = await supabase
        .from('focus_sessions')
        .insert({
          user_id: userId,
          mode: parsed.data.mode,
          planned_duration_sec: parsed.data.plannedDurationSec,
          actual_duration_sec: 0,
          status: 'running',
          session_date: parsed.data.sessionDate,
          task_id: parsed.data.taskId || null,
          habit_id: parsed.data.habitId || null,
          note: parsed.data.note || null,
          started_at: new Date().toISOString(),
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToFocusSession(data));
    },

    async finishSession(
      userId: string,
      sessionId: string,
      status: 'completed' | 'abandoned',
      input: FinishFocusSessionInput
    ): Promise<Result<FocusSession>> {
      const parsed = finishFocusSessionSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error));
      }

      const payload: Database['public']['Tables']['focus_sessions']['Update'] = {
        status,
        actual_duration_sec: parsed.data.actualDurationSec,
        ended_at: new Date().toISOString(),
      };
      if (parsed.data.note !== undefined) {
        payload.note = parsed.data.note || null;
      }

      const { data, error } = await supabase
        .from('focus_sessions')
        .update(payload)
        .eq('id', sessionId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToFocusSession(data));
    },

    async deleteSession(
      userId: string,
      sessionId: string
    ): Promise<Result<void>> {
      const { error } = await supabase
        .from('focus_sessions')
        .delete()
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },
  };
}
