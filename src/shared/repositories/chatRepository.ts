import type { SupabaseClient } from '@supabase/supabase-js';
import {
  mapRowToPrivateChatMessage,
  mapRowToPrivateChatThread,
  type PrivateChatMessage,
  type PrivateChatThread,
  type SearchedChatUser,
} from '../domain/chat';
import type { Database } from '../types/database';
import {
  err,
  mapSupabaseError,
  ok,
  zodToValidationError,
  type Result,
} from '../utils/result';
import {
  searchChatUserSchema,
  sendChatMessageSchema,
  type SendChatMessageInput,
} from '../validation/chat';

export function createChatRepository(supabase: SupabaseClient<Database>) {
  return {
    async searchUserByEmail(
      email: string
    ): Promise<Result<SearchedChatUser | null>> {
      const parsed = searchChatUserSchema.safeParse({ email });
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid email.'));
      }

      const { data, error } = await supabase.rpc('search_user_by_email', {
        p_email: parsed.data.email.toLowerCase(),
      });

      if (error) return err(mapSupabaseError(error));
      const row = Array.isArray(data) ? data[0] : null;
      if (!row) return ok(null);

      return ok({
        userId: row.user_id,
        email: row.email,
        displayName: row.display_name,
      });
    },

    async purgeExpiredMessages(): Promise<void> {
      await supabase.rpc('purge_expired_private_chats');
    },

    async listThreads(): Promise<Result<PrivateChatThread[]>> {
      const { data, error } = await supabase
        .from('private_chat_threads')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToPrivateChatThread));
    },

    async sendChatRequest(
      requesterId: string,
      recipientId: string
    ): Promise<Result<PrivateChatThread>> {
      const { data, error } = await supabase
        .from('private_chat_threads')
        .insert({
          requester_id: requesterId,
          recipient_id: recipientId,
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToPrivateChatThread(data));
    },

    async respondToChatRequest(
      threadId: string,
      accept: boolean
    ): Promise<Result<PrivateChatThread>> {
      const { data, error } = await supabase.rpc(
        'respond_private_chat_request',
        { p_thread_id: threadId, p_accept: accept }
      );

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToPrivateChatThread(data));
    },

    async listMessages(
      threadId: string
    ): Promise<Result<PrivateChatMessage[]>> {
      // Purge expired (>24h) messages from DB before fetching
      await supabase.rpc('purge_expired_private_chats');

      const { data, error } = await supabase
        .from('private_chat_messages')
        .select('*')
        .eq('thread_id', threadId)
        .order('created_at', { ascending: true });

      if (error) return err(mapSupabaseError(error));
      return ok(data.map(mapRowToPrivateChatMessage));
    },

    async sendMessage(
      senderId: string,
      input: SendChatMessageInput
    ): Promise<Result<PrivateChatMessage>> {
      const parsed = sendChatMessageSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error, 'Invalid message.'));
      }

      const { data, error } = await supabase
        .from('private_chat_messages')
        .insert({
          thread_id: parsed.data.threadId,
          sender_id: senderId,
          body: parsed.data.body,
        })
        .select('*')
        .single();

      if (error) return err(mapSupabaseError(error));
      return ok(mapRowToPrivateChatMessage(data));
    },

    async clearChatMessages(threadId: string): Promise<Result<number>> {
      const { data, error } = await supabase.rpc(
        'clear_private_chat_messages',
        { p_thread_id: threadId }
      );

      if (error) return err(mapSupabaseError(error));
      return ok(typeof data === 'number' ? data : 0);
    },

    async deleteThread(threadId: string): Promise<Result<void>> {
      const { error } = await supabase
        .from('private_chat_threads')
        .delete()
        .eq('id', threadId);

      if (error) return err(mapSupabaseError(error));
      return ok(undefined);
    },
  };
}
