import type { Database } from '../types/database';

export interface Note {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  updatedAt: string;
}

export function mapRowToNote(
  row: Database['public']['Tables']['notes']['Row']
): Note {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    isPinned: row.is_pinned,
    updatedAt: row.updated_at,
  };
}

export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort(
    (a, b) =>
      Number(b.isPinned) - Number(a.isPinned) ||
      b.updatedAt.localeCompare(a.updatedAt)
  );
}

export function filterNotes(notes: Note[], query: string): Note[] {
  const q = query.trim().toLowerCase();
  if (!q) return notes;
  return notes.filter((n) => `${n.title}\n${n.body}`.toLowerCase().includes(q));
}
