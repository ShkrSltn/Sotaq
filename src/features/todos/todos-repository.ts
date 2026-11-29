import type { IconName } from '@/components/app-icon';
import type { DbHandle } from '@/db/client';
import {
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
    todos: res.todos,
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
    title: string;
    listId?: string | null;
    notes?: string;
    priority?: TodoPriority;
    dueDate?: string | null;
  },
): Promise<string> {
  const res = await apiClient.post<{ todo: TodoItemRecord }>('/todos/items', {
    title: input.title.trim(),
    listId: input.listId ?? null,
    notes: input.notes ?? '',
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
    priority?: TodoPriority;
    dueDate?: string | null;
  },
): Promise<void> {
  await apiClient.patch(`/todos/items/${encodeURIComponent(todoId)}`, patch);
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
