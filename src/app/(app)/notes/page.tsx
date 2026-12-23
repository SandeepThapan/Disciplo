import { redirect } from 'next/navigation';
import { createNoteRepository } from '@consist/shared';
import { getCurrentUserAndProfile } from '@/lib/auth/session';
import { NotesWorkspace } from '@/components/notes/NotesWorkspace';

export default async function NotesPage() {
  const { supabase, user } = await getCurrentUserAndProfile();
  if (!user) redirect('/login');

  const res = await createNoteRepository(supabase).listNotes(user.id);

  return (
    <NotesWorkspace
      userId={user.id}
      initialNotes={res.ok ? res.data : []}
      initialError={res.ok ? null : res.error.message}
    />
  );
}
