import type { SupabaseClient } from '@supabase/supabase-js';
import { mapRowToNote, type Note } from '../domain/note';
import type { Database } from '../types/database';
import {
  err,
  mapSupabaseError,
  ok,
  zodToValidationError,
  type Result,
} from '../utils/result';
import { noteSchema, type NoteInput } from '../validation/note';

export function createNoteRepository(supabase: SupabaseClient<Database>) {
  return {
    async listNotes(userId: string, limit = 500): Promise<Result<Note[]>> {
      const { data, error } = await supabase
        .from('notes')
        .select('*')
        .eq('user_id', userId)
        .order('is_pinned', { ascending: false })
        .order('updated_at', { ascending: false })
        .limit(limit);

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToNote));
    },

    /** Creates a note, or replaces the text of the one with `noteId`. */
    async saveNote(
      userId: string,
      input: NoteInput,
      noteId?: string
    ): Promise<Result<Note>> {
      const parsed = noteSchema.safeParse(input);
      if (!parsed.success) return err(zodToValidationError(parsed.error));

      const table = supabase.from('notes');
      const { data, error } = await (noteId
        ? table.update(parsed.data).eq('id', noteId).eq('user_id', userId)
        : table.insert({ ...parsed.data, user_id: userId })
      )
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToNote(data));
    },

    async setNotePinned(
      userId: string,
      noteId: string,
      isPinned: boolean
    ): Promise<Result<Note>> {
      const { data, error } = await supabase
        .from('notes')
        .update({ is_pinned: isPinned })
        .eq('id', noteId)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToNote(data));
    },

    async deleteNote(userId: string, noteId: string): Promise<Result<void>> {
      const { error } = await supabase
        .from('notes')
        .delete()
        .eq('id', noteId)
        .eq('user_id', userId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },
  };
}
