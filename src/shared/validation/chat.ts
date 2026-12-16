import { z } from 'zod';

export const searchChatUserSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(254),
});

export const sendChatMessageSchema = z.object({
  threadId: z.string().uuid('Invalid chat thread.'),
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(2000, 'Message is too long (max 2000 characters).'),
});

export type SearchChatUserInput = z.infer<typeof searchChatUserSchema>;
export type SendChatMessageInput = z.infer<typeof sendChatMessageSchema>;
