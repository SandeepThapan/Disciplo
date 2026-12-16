import type { Database } from '../types/database';

export type PrivateChatStatus = 'pending' | 'accepted' | 'declined';

export interface SearchedChatUser {
  userId: string;
  email: string;
  displayName: string;
}

export interface PrivateChatThread {
  id: string;
  requesterId: string;
  recipientId: string;
  requesterName: string;
  requesterEmail: string | null;
  recipientName: string;
  recipientEmail: string | null;
  status: PrivateChatStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PrivateChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  body: string;
  createdAt: string;
  expiresAt: string;
}

export function mapRowToPrivateChatThread(
  row: Database['public']['Tables']['private_chat_threads']['Row']
): PrivateChatThread {
  return {
    id: row.id,
    requesterId: row.requester_id,
    recipientId: row.recipient_id,
    requesterName: row.requester_name,
    requesterEmail: row.requester_email,
    recipientName: row.recipient_name,
    recipientEmail: row.recipient_email,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRowToPrivateChatMessage(
  row: Database['public']['Tables']['private_chat_messages']['Row']
): PrivateChatMessage {
  return {
    id: row.id,
    threadId: row.thread_id,
    senderId: row.sender_id,
    body: row.body,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}
