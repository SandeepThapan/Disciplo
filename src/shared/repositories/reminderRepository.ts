import type { SupabaseClient } from '@supabase/supabase-js';
import { mapRowToReminder, type Reminder } from '../domain/reminder';
import type { Database } from '../types/database';
import {
  err,
  mapSupabaseError,
  ok,
  zodToValidationError,
  type Result,
} from '../utils/result';
import {
  reminderSchema,
  type SaveReminderInput,
} from '../validation/reminder';

export function createReminderRepository(supabase: SupabaseClient<Database>) {
  return {
    async listReminders(userId: string): Promise<Result<Reminder[]>> {
      const { data, error } = await supabase
        .from('reminders')
        .select('*')
        .eq('user_id', userId)
        .order('reminder_time', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToReminder));
    },

    async createReminder(
      userId: string,
      input: SaveReminderInput
    ): Promise<Result<Reminder>> {
      const parsed = reminderSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          zodToValidationError(parsed.error, 'Invalid reminder input.')
        );
      }

      const days = [...new Set(parsed.data.daysOfWeek)].sort((a, b) => a - b);

      const { data, error } = await supabase
        .from('reminders')
        .insert({
          user_id: userId,
          target_type: parsed.data.targetType,
          target_id:
            parsed.data.targetType === 'general'
              ? null
              : parsed.data.targetId || null,
          title: parsed.data.title,
          body: parsed.data.body || null,
          reminder_time: parsed.data.reminderTime,
          days_of_week: days,
          is_enabled: parsed.data.isEnabled,
          timezone: parsed.data.timezone,
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToReminder(data));
    },

    async updateReminder(
      userId: string,
      reminderId: string,
      input: SaveReminderInput
    ): Promise<Result<Reminder>> {
      const parsed = reminderSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          zodToValidationError(parsed.error, 'Invalid reminder input.')
        );
      }

      const days = [...new Set(parsed.data.daysOfWeek)].sort((a, b) => a - b);

      const { data, error } = await supabase
        .from('reminders')
        .update({
          target_type: parsed.data.targetType,
          target_id:
            parsed.data.targetType === 'general'
              ? null
              : parsed.data.targetId || null,
          title: parsed.data.title,
          body: parsed.data.body || null,
          reminder_time: parsed.data.reminderTime,
          days_of_week: days,
          is_enabled: parsed.data.isEnabled,
          timezone: parsed.data.timezone,
        })
        .eq('id', reminderId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToReminder(data));
    },

    async setReminderEnabled(
      userId: string,
      reminderId: string,
      isEnabled: boolean
    ): Promise<Result<Reminder>> {
      const { data, error } = await supabase
        .from('reminders')
        .update({ is_enabled: isEnabled })
        .eq('id', reminderId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToReminder(data));
    },

    async deleteReminder(
      userId: string,
      reminderId: string
    ): Promise<Result<void>> {
      const { error } = await supabase
        .from('reminders')
        .delete()
        .eq('id', reminderId)
        .eq('user_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },
  };
}
