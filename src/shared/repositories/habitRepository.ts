import type { SupabaseClient } from '@supabase/supabase-js';
import {
  isHabitScheduledOnDate,
  mapRowToHabit,
  mapRowToHabitLog,
  mapRowToHabitStreak,
  type Habit,
  type HabitLog,
  type HabitStreak,
  type HabitWithStatus,
} from '../domain/habit';
import type { Database } from '../types/database';
import { AppError, err, mapSupabaseError, ok, type Result } from '../utils/result';
import {
  createHabitSchema,
  logHabitSchema,
  updateHabitSchema,
  type CreateHabitInput,
  type LogHabitInput,
  type UpdateHabitInput,
} from '../validation/habit';

function zodToFieldError(error: {
  flatten: () => { fieldErrors: Record<string, string[] | undefined> };
}): AppError {
  const flattened = error.flatten().fieldErrors;
  const fieldErrors: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(flattened)) {
    if (v && v.length > 0) fieldErrors[k] = v;
  }
  const firstMessage =
    Object.values(fieldErrors)[0]?.[0] ?? 'Invalid habit input.';
  return new AppError('VALIDATION_ERROR', firstMessage, fieldErrors);
}

export function createHabitRepository(supabase: SupabaseClient<Database>) {
  return {
    async listHabitsWithStatus(
      userId: string,
      logDate: string,
      options: { includeArchived?: boolean } = {}
    ): Promise<Result<HabitWithStatus[]>> {
      let habitsQuery = supabase
        .from('habits')
        .select('*')
        .eq('user_id', userId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (!options.includeArchived) {
        habitsQuery = habitsQuery.eq('is_archived', false);
      }

      const [habitsRes, logsRes, streaksRes] = await Promise.all([
        habitsQuery,
        supabase
          .from('habit_logs')
          .select('*')
          .eq('user_id', userId)
          .eq('log_date', logDate),
        supabase.from('habit_streaks').select('*').eq('user_id', userId),
      ]);

      if (habitsRes.error) return err(mapSupabaseError(habitsRes.error));
      if (logsRes.error) return err(mapSupabaseError(logsRes.error));
      if (streaksRes.error) return err(mapSupabaseError(streaksRes.error));

      const logsByHabit = new Map<string, HabitLog>();
      for (const row of logsRes.data) {
        logsByHabit.set(row.habit_id, mapRowToHabitLog(row));
      }

      const streaksByHabit = new Map<string, HabitStreak>();
      for (const row of streaksRes.data) {
        streaksByHabit.set(row.habit_id, mapRowToHabitStreak(row));
      }

      const items: HabitWithStatus[] = habitsRes.data.map((row) => {
        const habit = mapRowToHabit(row);
        const streak = streaksByHabit.get(habit.id) ?? {
          habitId: habit.id,
          userId: habit.userId,
          currentStreak: 0,
          longestStreak: 0,
          lastCompletedDate: null,
          updatedAt: habit.updatedAt,
        };
        return {
          habit,
          log: logsByHabit.get(habit.id) ?? null,
          streak,
          isScheduledForDate: isHabitScheduledOnDate(habit, logDate),
        };
      });

      return ok(items);
    },

    async createHabit(
      userId: string,
      input: CreateHabitInput
    ): Promise<Result<Habit>> {
      const parsed = createHabitSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToFieldError(parsed.error));
      }

      const scheduledDays =
        parsed.data.frequencyType === 'specific_days'
          ? [...new Set(parsed.data.scheduledDays)].sort((a, b) => a - b)
          : [0, 1, 2, 3, 4, 5, 6];

      const { data, error } = await supabase
        .from('habits')
        .insert({
          user_id: userId,
          title: parsed.data.title,
          description: parsed.data.description || null,
          category: parsed.data.category,
          color: parsed.data.color,
          icon: parsed.data.icon,
          habit_type: parsed.data.habitType,
          target_value:
            parsed.data.habitType === 'boolean' ? 1 : parsed.data.targetValue,
          unit:
            parsed.data.habitType === 'boolean'
              ? null
              : parsed.data.unit || null,
          frequency_type: parsed.data.frequencyType,
          scheduled_days: scheduledDays,
          weekly_target_count:
            parsed.data.frequencyType === 'weekly_target'
              ? parsed.data.weeklyTargetCount
              : parsed.data.frequencyType === 'specific_days'
                ? scheduledDays.length
                : 7,
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToHabit(data));
    },

    async updateHabit(
      userId: string,
      habitId: string,
      input: UpdateHabitInput
    ): Promise<Result<Habit>> {
      const parsed = updateHabitSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToFieldError(parsed.error));
      }

      const payload: Database['public']['Tables']['habits']['Update'] = {};
      if (parsed.data.title !== undefined) payload.title = parsed.data.title;
      if (parsed.data.description !== undefined) {
        payload.description = parsed.data.description || null;
      }
      if (parsed.data.category !== undefined) {
        payload.category = parsed.data.category;
      }
      if (parsed.data.color !== undefined) payload.color = parsed.data.color;
      if (parsed.data.icon !== undefined) payload.icon = parsed.data.icon;
      if (parsed.data.habitType !== undefined) {
        payload.habit_type = parsed.data.habitType;
        if (parsed.data.habitType === 'boolean') {
          payload.target_value = 1;
          payload.unit = null;
        }
      }
      if (
        parsed.data.targetValue !== undefined &&
        parsed.data.habitType !== 'boolean'
      ) {
        payload.target_value = parsed.data.targetValue;
      }
      if (
        parsed.data.unit !== undefined &&
        parsed.data.habitType !== 'boolean'
      ) {
        payload.unit = parsed.data.unit || null;
      }
      if (parsed.data.frequencyType !== undefined) {
        payload.frequency_type = parsed.data.frequencyType;
      }
      if (parsed.data.scheduledDays !== undefined) {
        payload.scheduled_days = [...new Set(parsed.data.scheduledDays)].sort(
          (a, b) => a - b
        );
      }
      if (parsed.data.weeklyTargetCount !== undefined) {
        payload.weekly_target_count = parsed.data.weeklyTargetCount;
      }

      const { data, error } = await supabase
        .from('habits')
        .update(payload)
        .eq('id', habitId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToHabit(data));
    },

    async setHabitArchived(
      userId: string,
      habitId: string,
      isArchived: boolean
    ): Promise<Result<Habit>> {
      const { data, error } = await supabase
        .from('habits')
        .update({ is_archived: isArchived })
        .eq('id', habitId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToHabit(data));
    },

    async deleteHabit(userId: string, habitId: string): Promise<Result<void>> {
      const { error } = await supabase
        .from('habits')
        .delete()
        .eq('id', habitId)
        .eq('user_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },

    async upsertHabitLog(
      userId: string,
      input: LogHabitInput
    ): Promise<Result<{ log: HabitLog; streak: HabitStreak }>> {
      const parsed = logHabitSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToFieldError(parsed.error));
      }

      const { data: logData, error: logError } = await supabase
        .from('habit_logs')
        .upsert(
          {
            user_id: userId,
            habit_id: parsed.data.habitId,
            log_date: parsed.data.logDate,
            completed_value: parsed.data.completedValue,
            is_completed: parsed.data.isCompleted,
            note: parsed.data.note ?? null,
            logged_at: new Date().toISOString(),
          },
          { onConflict: 'habit_id,log_date' }
        )
        .select('*')
        .single();

      if (logError) return err(mapSupabaseError(logError));

      const { data: streakData, error: streakError } = await supabase
        .from('habit_streaks')
        .select('*')
        .eq('habit_id', parsed.data.habitId)
        .eq('user_id', userId)
        .single();

      if (streakError) return err(mapSupabaseError(streakError));

      return ok({
        log: mapRowToHabitLog(logData),
        streak: mapRowToHabitStreak(streakData),
      });
    },
  };
}
