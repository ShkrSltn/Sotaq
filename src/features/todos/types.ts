import type { KanbanPriority } from '@/features/kanban/types';

export type TodoPriority = KanbanPriority;

export type TodoListRecord = {
  id: string;
  userId: string | null;
  title: string;
  position: number;
  createdAt: string;
};

export type TodoItemRecord = {
  id: string;
  userId: string | null;
  listId: string | null;
  title: string;
  notes: string;
  isDone: boolean;
  priority: TodoPriority;
  dueDate: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type TodoSmartFilter = 'all' | 'today' | 'upcoming' | 'done';

export type TodoListScope = 'all' | string;
