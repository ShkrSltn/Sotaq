import type { IconName } from '@/components/app-icon';
import type { DbHandle } from '@/db/client';
import {
  type QuickNoteColorKey,
  resolveQuickNoteColor,
  resolveTodoListIcon,
  type TodoItemRecord,
  type TodoListRecord,
  type TodoPriority,
} from '@/features/todos/types';
import { apiClient } from '@/services/api-client';

function normalizeList(raw: TodoListRecord): TodoListRecord {
  return {
    ...raw,
    icon: resolveTodoListIcon(raw.icon),
  };
}

function normalizeNote(raw: TodoItemRecord): TodoItemRecord {
  return {
    ...raw,
    isPinned: Boolean(raw.isPinned),
    isArchived: Boolean(raw.isArchived),
    color: resolveQuickNoteColor(raw.color).key,
  };
}

export async function ensureInitialTodoData(_db: DbHandle, _userId: string): Promise<void> {
  // Automatically handled by GET /todos on server
}

export async function loadTodoWorkspace(
  _db: DbHandle,
  _userId: string,
): Promise<{ lists: TodoListRecord[]; todos: TodoItemRecord[] }> {
  const res = await apiClient.get<{ lists: TodoListRecord[]; todos: TodoItemRecord[] }>('/todos');
  return {
    lists: res.lists.map(normalizeList),
    todos: res.todos.map(normalizeNote),
  };
}

export async function createTodoList(
  _db: DbHandle,
  _userId: string,
  title: string,
  icon: IconName = 'list',
): Promise<TodoListRecord> {
  const res = await apiClient.post<{ list: TodoListRecord }>('/todos/lists', {
    title: title.trim(),
    icon,
  });
  return normalizeList(res.list);
}

export async function updateTodoList(
  _db: DbHandle,
  listId: string,
  patch: { title?: string; icon?: IconName },
): Promise<void> {
  await apiClient.patch(`/todos/lists/${encodeURIComponent(listId)}`, patch);
}

export async function renameTodoList(
  _db: DbHandle,
  listId: string,
  title: string,
): Promise<void> {
  await updateTodoList(_db, listId, { title: title.trim() });
}

export async function deleteTodoList(_db: DbHandle, listId: string): Promise<void> {
  await apiClient.delete(`/todos/lists/${encodeURIComponent(listId)}`);
}

export async function reorderTodoLists(
  _db: DbHandle,
  _userId: string,
  orderedIds: string[],
): Promise<void> {
  await apiClient.put('/todos/lists/reorder', { orderedIds });
}

export async function reorderTodos(
  _db: DbHandle,
  _userId: string,
  orderedIds: string[],
): Promise<void> {
  await apiClient.put('/todos/items/reorder', { orderedIds });
}

export async function createTodo(
  _db: DbHandle,
  _userId: string,
  input: {
    title?: string;
    listId?: string | null;
    notes?: string;
    isPinned?: boolean;
    isArchived?: boolean;
    color?: QuickNoteColorKey;
    priority?: TodoPriority;
    dueDate?: string | null;
  },
): Promise<string> {
  const res = await apiClient.post<{ todo: TodoItemRecord }>('/todos/items', {
    title: (input.title ?? '').trim(),
    listId: input.listId ?? null,
    notes: input.notes ?? '',
    isPinned: input.isPinned ?? false,
    isArchived: input.isArchived ?? false,
    color: input.color ?? 'default',
    priority: input.priority ?? 'medium',
    dueDate: input.dueDate ?? null,
  });
  return res.todo.id;
}

export async function updateTodo(
  _db: DbHandle,
  todoId: string,
  patch: {
    title?: string;
    notes?: string;
    listId?: string | null;
    isDone?: boolean;
    isPinned?: boolean;
    isArchived?: boolean;
    color?: QuickNoteColorKey;
    priority?: TodoPriority;
    dueDate?: string | null;
  },
): Promise<void> {
  await apiClient.patch(`/todos/items/${encodeURIComponent(todoId)}`, patch);
}

export async function toggleQuickNotePin(
  db: DbHandle,
  noteId: string,
  isPinned: boolean,
): Promise<void> {
  await updateTodo(db, noteId, { isPinned });
}

export async function toggleQuickNoteArchive(
  db: DbHandle,
  noteId: string,
  isArchived: boolean,
): Promise<void> {
  await updateTodo(db, noteId, { isArchived, isPinned: isArchived ? false : undefined });
}

export async function updateQuickNoteColor(
  db: DbHandle,
  noteId: string,
  color: QuickNoteColorKey,
): Promise<void> {
  await updateTodo(db, noteId, { color });
}

export async function toggleTodoDone(
  _db: DbHandle,
  todoId: string,
  isDone: boolean,
): Promise<void> {
  await updateTodo(_db, todoId, { isDone });
}

export async function deleteTodo(_db: DbHandle, todoId: string): Promise<void> {
  await apiClient.delete(`/todos/items/${encodeURIComponent(todoId)}`);
}

export async function clearCompletedTodos(
  _db: DbHandle,
  _userId: string,
  listId?: string | null,
): Promise<void> {
  await apiClient.post('/todos/clear-completed', listId !== undefined ? { listId } : {});
}

export async function restoreTodoSnapshot(
  _db: DbHandle,
  _userId: string,
  snapshot: { lists: TodoListRecord[]; todos: TodoItemRecord[] },
): Promise<void> {
  await apiClient.post('/todos/restore-snapshot', {
    lists: snapshot.lists,
    todos: snapshot.todos,
  });
}
