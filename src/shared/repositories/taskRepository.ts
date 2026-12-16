import type { SupabaseClient } from '@supabase/supabase-js';
import { mapRowToTask, type Task } from '../domain/task';
import type { Database } from '../types/database';
import {
  err,
  mapSupabaseError,
  ok,
  zodToValidationError,
  type Result,
} from '../utils/result';
import {
  createTaskSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type UpdateTaskInput,
} from '../validation/task';

export function createTaskRepository(supabase: SupabaseClient<Database>) {
  return {
    async listTasks(userId: string): Promise<Result<Task[]>> {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .order('due_date', { ascending: true, nullsFirst: false })
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToTask));
    },

    async createTask(
      userId: string,
      input: CreateTaskInput
    ): Promise<Result<Task>> {
      const parsed = createTaskSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid task input.'));
      }

      const status = parsed.data.status;
      const { data, error } = await supabase
        .from('tasks')
        .insert({
          user_id: userId,
          title: parsed.data.title,
          description: parsed.data.description || null,
          due_date: parsed.data.dueDate || null,
          priority: parsed.data.priority,
          status,
          routine_id: parsed.data.routineId || null,
          estimated_pomodoros: parsed.data.estimatedPomodoros,
          completed_at:
            status === 'completed' ? new Date().toISOString() : null,
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToTask(data));
    },

    async updateTask(
      userId: string,
      taskId: string,
      input: UpdateTaskInput
    ): Promise<Result<Task>> {
      const parsed = updateTaskSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid task input.'));
      }

      const payload: Database['public']['Tables']['tasks']['Update'] = {};
      if (parsed.data.title !== undefined) payload.title = parsed.data.title;
      if (parsed.data.description !== undefined) {
        payload.description = parsed.data.description || null;
      }
      if (parsed.data.dueDate !== undefined) {
        payload.due_date = parsed.data.dueDate || null;
      }
      if (parsed.data.priority !== undefined) {
        payload.priority = parsed.data.priority;
      }
      if (parsed.data.routineId !== undefined) {
        payload.routine_id = parsed.data.routineId || null;
      }
      if (parsed.data.estimatedPomodoros !== undefined) {
        payload.estimated_pomodoros = parsed.data.estimatedPomodoros;
      }
      if (parsed.data.status !== undefined) {
        payload.status = parsed.data.status;
        payload.completed_at =
          parsed.data.status === 'completed' ? new Date().toISOString() : null;
      }

      const { data, error } = await supabase
        .from('tasks')
        .update(payload)
        .eq('id', taskId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToTask(data));
    },

    async toggleTaskCompleted(
      userId: string,
      taskId: string,
      completed: boolean
    ): Promise<Result<Task>> {
      const { data, error } = await supabase
        .from('tasks')
        .update({
          status: completed ? 'completed' : 'pending',
          completed_at: completed ? new Date().toISOString() : null,
        })
        .eq('id', taskId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToTask(data));
    },

    async carryOverOverdueTasks(
      userId: string,
      todayStr: string
    ): Promise<Result<Task[]>> {
      const { data, error } = await supabase
        .from('tasks')
        .update({ due_date: todayStr })
        .eq('user_id', userId)
        .in('status', ['pending', 'in_progress'])
        .lt('due_date', todayStr)
        .select('*');

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToTask));
    },

    async deleteTask(userId: string, taskId: string): Promise<Result<void>> {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', taskId)
        .eq('user_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },
  };
}
