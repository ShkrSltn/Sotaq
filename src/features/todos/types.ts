import type { IconName } from '@/components/app-icon';
import type { KanbanPriority } from '@/features/kanban/types';

export type TodoPriority = KanbanPriority;

export const TODO_LIST_ICONS: readonly IconName[] = [
  'list',
  'home',
  'target',
  'rocket',
  'code',
  'bookOpen',
  'coffee',
  'flame',
  'star',
  'leaf',
  'brain',
  'compass',
  'wrench',
  'zap',
  'folder',
  'bookmark',
] as const;

const TODO_LIST_ICON_SET = new Set<string>(TODO_LIST_ICONS);

export function resolveTodoListIcon(value?: string | null): IconName {
  if (value && TODO_LIST_ICON_SET.has(value)) {
    return value as IconName;
  }
  return 'list';
}

export type TodoListRecord = {
  id: string;
  userId: string | null;
  title: string;
  icon: IconName;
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
