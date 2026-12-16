import { redirect } from 'next/navigation';
import { createChatRepository } from '@consist/shared';
import { getCurrentUserAndProfile } from '@/lib/auth/session';
import { PrivateChatWorkspace } from '@/components/chat/PrivateChatWorkspace';

export default async function PrivateChatPage() {
  const { supabase, user } = await getCurrentUserAndProfile();

  if (!user) {
    redirect('/login');
  }

  const chatRepo = createChatRepository(supabase);
  await chatRepo.purgeExpiredMessages();
  const threadsRes = await chatRepo.listThreads();

  return (
    <PrivateChatWorkspace
      userId={user.id}
      initialThreads={threadsRes.ok ? threadsRes.data : []}
    />
  );
}
