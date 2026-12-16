import { z } from 'zod';

export const taskPrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);

export const taskStatusSchema = z.enum([
  'pending',
  'in_progress',
  'completed',
  'canceled',
]);

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Task title is required.')
    .max(160, 'Task title cannot exceed 160 characters.'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description cannot exceed 1000 characters.')
    .nullable()
    .optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD.')
    .nullable()
    .optional(),
  priority: taskPrioritySchema.default('medium'),
  status: taskStatusSchema.default('pending'),
  routineId: z.string().uuid().nullable().optional(),
  estimatedPomodoros: z.number().int().min(1).max(20).default(1),
});

export const updateTaskSchema = createTaskSchema.partial();

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
