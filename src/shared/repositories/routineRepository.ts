import type { SupabaseClient } from '@supabase/supabase-js';
import {
  isRoutineScheduledOnDate,
  mapRowToRoutine,
  mapRowToRoutineStep,
  type Routine,
  type RoutineStep,
  type RoutineWithSteps,
} from '../domain/routine';
import type { Database } from '../types/database';
import {
  err,
  mapSupabaseError,
  ok,
  zodToValidationError,
  type Result,
} from '../utils/result';
import {
  createRoutineSchema,
  toggleRoutineStepSchema,
  updateRoutineSchema,
  type CreateRoutineInput,
  type ToggleRoutineStepInput,
  type UpdateRoutineInput,
} from '../validation/routine';

export function createRoutineRepository(supabase: SupabaseClient<Database>) {
  return {
    async listRoutinesWithStatus(
      userId: string,
      logDate: string,
      options: { includeInactive?: boolean } = {}
    ): Promise<Result<RoutineWithSteps[]>> {
      let routinesQuery = supabase
        .from('routines')
        .select('*')
        .eq('user_id', userId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (!options.includeInactive) {
        routinesQuery = routinesQuery.eq('is_active', true);
      }

      const [routinesRes, stepsRes, logsRes] = await Promise.all([
        routinesQuery,
        supabase
          .from('routine_steps')
          .select('*')
          .eq('user_id', userId)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('routine_step_logs')
          .select('*')
          .eq('user_id', userId)
          .eq('log_date', logDate),
      ]);

      if (routinesRes.error) return err(mapSupabaseError(routinesRes.error));
      if (stepsRes.error) return err(mapSupabaseError(stepsRes.error));
      if (logsRes.error) return err(mapSupabaseError(logsRes.error));

      const completedStepIds = new Set<string>(
        logsRes.data.map((l) => l.routine_step_id)
      );

      const stepsByRoutine = new Map<string, RoutineStep[]>();
      for (const row of stepsRes.data) {
        const list = stepsByRoutine.get(row.routine_id) ?? [];
        list.push(mapRowToRoutineStep(row));
        stepsByRoutine.set(row.routine_id, list);
      }

      const items: RoutineWithSteps[] = routinesRes.data.map((row) => {
        const routine = mapRowToRoutine(row);
        const rawSteps = stepsByRoutine.get(routine.id) ?? [];
        const steps = rawSteps.map((step) => ({
          step,
          completed: completedStepIds.has(step.id),
        }));
        const completedCount = steps.filter((s) => s.completed).length;
        const totalMinutes = rawSteps.reduce(
          (sum, s) => sum + s.estimatedMinutes,
          0
        );

        return {
          routine,
          steps,
          completedCount,
          totalMinutes,
          isScheduledForDate: isRoutineScheduledOnDate(routine, logDate),
        };
      });

      return ok(items);
    },

    async createRoutine(
      userId: string,
      input: CreateRoutineInput
    ): Promise<Result<Routine>> {
      const parsed = createRoutineSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid routine input.'));
      }

      const scheduledDays = [...new Set(parsed.data.scheduledDays)].sort(
        (a, b) => a - b
      );

      const { data: routineRow, error: routineErr } = await supabase
        .from('routines')
        .insert({
          user_id: userId,
          title: parsed.data.title,
          description: parsed.data.description || null,
          time_of_day: parsed.data.timeOfDay,
          start_time: parsed.data.startTime || null,
          scheduled_days: scheduledDays,
        })
        .select('*')
        .single();

      if (routineErr) return err(mapSupabaseError(routineErr));

      const stepInserts = parsed.data.steps.map((step, index) => ({
        user_id: userId,
        routine_id: routineRow.id,
        title: step.title,
        estimated_minutes: step.estimatedMinutes,
        habit_id: step.habitId || null,
        sort_order: index,
      }));

      const { error: stepsErr } = await supabase
        .from('routine_steps')
        .insert(stepInserts);

      if (stepsErr) {
        // Roll back orphan routine on step insert failure
        await supabase
          .from('routines')
          .delete()
          .eq('id', routineRow.id)
          .eq('user_id', userId);
        return err(mapSupabaseError(stepsErr));
      }

      return ok(mapRowToRoutine(routineRow));
    },

    async updateRoutine(
      userId: string,
      routineId: string,
      input: UpdateRoutineInput
    ): Promise<Result<Routine>> {
      const parsed = updateRoutineSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid routine input.'));
      }

      const scheduledDays = [...new Set(parsed.data.scheduledDays)].sort(
        (a, b) => a - b
      );

      const { data: routineRow, error: routineErr } = await supabase
        .from('routines')
        .update({
          title: parsed.data.title,
          description: parsed.data.description || null,
          time_of_day: parsed.data.timeOfDay,
          start_time: parsed.data.startTime || null,
          scheduled_days: scheduledDays,
        })
        .eq('id', routineId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (routineErr) return err(mapSupabaseError(routineErr));

      const { data: existingSteps, error: existingErr } = await supabase
        .from('routine_steps')
        .select('id')
        .eq('routine_id', routineId)
        .eq('user_id', userId);

      if (existingErr) return err(mapSupabaseError(existingErr));

      const incomingIds = new Set(
        parsed.data.steps.map((s) => s.id).filter(Boolean) as string[]
      );
      const idsToDelete = existingSteps
        .map((s) => s.id)
        .filter((id) => !incomingIds.has(id));

      if (idsToDelete.length > 0) {
        const { error: deleteErr } = await supabase
          .from('routine_steps')
          .delete()
          .in('id', idsToDelete)
          .eq('user_id', userId);
        if (deleteErr) return err(mapSupabaseError(deleteErr));
      }

      for (let index = 0; index < parsed.data.steps.length; index++) {
        const step = parsed.data.steps[index]!;
        if (step.id) {
          const { error: updErr } = await supabase
            .from('routine_steps')
            .update({
              title: step.title,
              estimated_minutes: step.estimatedMinutes,
              habit_id: step.habitId || null,
              sort_order: index,
            })
            .eq('id', step.id)
            .eq('routine_id', routineId)
            .eq('user_id', userId);
          if (updErr) return err(mapSupabaseError(updErr));
        } else {
          const { error: insErr } = await supabase
            .from('routine_steps')
            .insert({
              user_id: userId,
              routine_id: routineId,
              title: step.title,
              estimated_minutes: step.estimatedMinutes,
              habit_id: step.habitId || null,
              sort_order: index,
            });
          if (insErr) return err(mapSupabaseError(insErr));
        }
      }

      return ok(mapRowToRoutine(routineRow));
    },

    async setRoutineActive(
      userId: string,
      routineId: string,
      isActive: boolean
    ): Promise<Result<Routine>> {
      const { data, error } = await supabase
        .from('routines')
        .update({ is_active: isActive })
        .eq('id', routineId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToRoutine(data));
    },

    async deleteRoutine(
      userId: string,
      routineId: string
    ): Promise<Result<void>> {
      const { error } = await supabase
        .from('routines')
        .delete()
        .eq('id', routineId)
        .eq('user_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },

    async toggleRoutineStep(
      userId: string,
      input: ToggleRoutineStepInput
    ): Promise<Result<{ completed: boolean; syncedHabitId: string | null }>> {
      const parsed = toggleRoutineStepSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error));
      }

      if (parsed.data.completed) {
        const { error } = await supabase.from('routine_step_logs').upsert(
          {
            user_id: userId,
            routine_id: parsed.data.routineId,
            routine_step_id: parsed.data.routineStepId,
            log_date: parsed.data.logDate,
            completed_at: new Date().toISOString(),
          },
          { onConflict: 'routine_step_id,log_date' }
        );
        if (error) return err(mapSupabaseError(error));

        // If step is linked to a boolean habit, auto-check it for logDate
        if (parsed.data.linkedHabitId) {
          const { data: habitRow } = await supabase
            .from('habits')
            .select('id, habit_type')
            .eq('id', parsed.data.linkedHabitId)
            .eq('user_id', userId)
            .maybeSingle();

          if (habitRow && habitRow.habit_type === 'boolean') {
            await supabase.from('habit_logs').upsert(
              {
                user_id: userId,
                habit_id: habitRow.id,
                log_date: parsed.data.logDate,
                completed_value: 1,
                is_completed: true,
                logged_at: new Date().toISOString(),
              },
              { onConflict: 'habit_id,log_date' }
            );
          }
        }
      } else {
        const { error } = await supabase
          .from('routine_step_logs')
          .delete()
          .eq('user_id', userId)
          .eq('routine_step_id', parsed.data.routineStepId)
          .eq('log_date', parsed.data.logDate);
        if (error) return err(mapSupabaseError(error));
      }

      return ok({
        completed: parsed.data.completed,
        syncedHabitId: parsed.data.linkedHabitId ?? null,
      });
    },
  };
}
