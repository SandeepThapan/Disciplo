import { z } from 'zod';

export const noteSchema = z
  .object({
    title: z
      .string()
      .trim()
      .max(160, 'Title cannot exceed 160 characters.')
      .default(''),
    body: z
      .string()
      .max(10000, 'Note cannot exceed 10,000 characters.')
      .default(''),
  })
  .refine((note) => note.title !== '' || note.body.trim() !== '', {
    message: 'Write something before saving.',
    path: ['body'],
  });

export type NoteInput = z.input<typeof noteSchema>;
