import type { Database, TaskPriority, TaskStatus } from '../types/database';

export interface Task {
  id: string;
  userId: string;
  routineId: string | null;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  estimatedPomodoros: number;
  completedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export const TASK_PRIORITIES: Array<{
  value: TaskPriority;
  label: string;
}> = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export const TASK_STATUSES: Array<{
  value: TaskStatus;
  label: string;
}> = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'canceled', label: 'Canceled' },
];

type TaskRow = Database['public']['Tables']['tasks']['Row'];

export function mapRowToTask(row: TaskRow): Task {
  return {
    id: row.id,
    userId: row.user_id,
    routineId: row.routine_id,
    title: row.title,
    description: row.description,
    dueDate: row.due_date,
    priority: row.priority,
    status: row.status,
    estimatedPomodoros: row.estimated_pomodoros,
    completedAt: row.completed_at,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function isTaskOverdue(
  task: Pick<Task, 'dueDate' | 'status'>,
  todayStr: string
): boolean {
  if (!task.dueDate) return false;
  if (task.status === 'completed' || task.status === 'canceled') return false;
  return task.dueDate < todayStr;
}
