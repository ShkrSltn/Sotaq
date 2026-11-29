import type { SQLiteDatabase } from 'expo-sqlite';

import type { IconName } from '@/components/app-icon';
import { createId, nowIso } from '@/db/client';
import { addDaysDateKey } from '@/features/kanban/types';
import {
  resolveTodoListIcon,
  type TodoItemRecord,
  type TodoListRecord,
  type TodoPriority,
} from '@/features/todos/types';

type TodoListRow = {
  id: string;
  user_id: string | null;
  title: string;
  icon: string | null;
  position: number;
  created_at: string;
};

type TodoRow = {
  id: string;
  user_id: string | null;
  list_id: string | null;
  title: string;
  notes: string;
  is_done: number;
  priority: string;
  due_date: string | null;
  position: number;
  created_at: string;
  updated_at: string;
};

function normalizePriority(value: string): TodoPriority {
  if (value === 'high' || value === 'low' || value === 'medium') {
    return value;
  }
  return 'medium';
}

function mapList(row: TodoListRow): TodoListRecord {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    icon: resolveTodoListIcon(row.icon),
    position: row.position,
    createdAt: row.created_at,
  };
}

function mapTodo(row: TodoRow): TodoItemRecord {
  return {
    id: row.id,
    userId: row.user_id,
    listId: row.list_id,
    title: row.title,
    notes: row.notes,
    isDone: row.is_done === 1,
    priority: normalizePriority(row.priority),
    dueDate: row.due_date,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function ensureInitialTodoData(db: SQLiteDatabase, userId: string): Promise<void> {
  const existingLists = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM todo_lists WHERE user_id = ?;',
    userId,
  );
  if ((existingLists?.count ?? 0) > 0) {
    return;
  }

  const now = nowIso();
  const inboxId = createId();
  const personalId = createId();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO todo_lists (id, user_id, title, position, created_at)
       VALUES (?, ?, ?, 0, ?),
              (?, ?, ?, 1, ?);`,
      inboxId,
      userId,
      'Входящие',
      now,
      personalId,
      userId,
      'Личное',
      now,
    );

    const today = addDaysDateKey(0);
    const tomorrow = addDaysDateKey(1);

    await db.runAsync(
      `INSERT INTO todos
         (id, user_id, list_id, title, notes, is_done, priority, due_date, position, linked_card_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, 'high', ?, 0, NULL, ?, ?),
              (?, ?, ?, ?, ?, 0, 'medium', ?, 1, NULL, ?, ?),
              (?, ?, ?, ?, ?, 1, 'low', NULL, 2, NULL, ?, ?);`,
      createId(),
      userId,
      inboxId,
      'Разобрать задачи на сегодня',
      '',
      today,
      now,
      now,
      createId(),
      userId,
      personalId,
      'Купить продукты',
      '',
      tomorrow,
      now,
      now,
      createId(),
      userId,
      inboxId,
      'Подключить SQLite для списка задач',
      '',
      now,
      now,
    );
  });
}

export async function loadTodoWorkspace(
  db: SQLiteDatabase,
  userId: string,
): Promise<{
  lists: TodoListRecord[];
  todos: TodoItemRecord[];
}> {
  const [listRows, todoRows] = await Promise.all([
    db.getAllAsync<TodoListRow>(
      'SELECT * FROM todo_lists WHERE user_id = ? ORDER BY position ASC, created_at ASC;',
      userId,
    ),
    db.getAllAsync<TodoRow>(
      `SELECT id, user_id, list_id, title, notes, is_done, priority, due_date, position, created_at, updated_at
       FROM todos
       WHERE user_id = ?
       ORDER BY is_done ASC, position ASC, created_at DESC;`,
      userId,
    ),
  ]);

  return {
    lists: listRows.map(mapList),
    todos: todoRows.map(mapTodo),
  };
}

export async function createTodoList(
  db: SQLiteDatabase,
  userId: string,
  title: string,
  icon: IconName = 'list',
): Promise<TodoListRecord> {
  const trimmed = title.trim();
  const safeIcon = resolveTodoListIcon(icon);
  const id = createId();
  const now = nowIso();
  const maxRow = await db.getFirstAsync<{ max_pos: number | null }>(
    'SELECT MAX(position) AS max_pos FROM todo_lists WHERE user_id = ?;',
    userId,
  );
  const position = (maxRow?.max_pos ?? -1) + 1;

  await db.runAsync(
    'INSERT INTO todo_lists (id, user_id, title, icon, position, created_at) VALUES (?, ?, ?, ?, ?, ?);',
    id,
    userId,
    trimmed,
    safeIcon,
    position,
    now,
  );

  return { id, userId, title: trimmed, icon: safeIcon, position, createdAt: now };
}

export async function updateTodoList(
  db: SQLiteDatabase,
  listId: string,
  patch: { title?: string; icon?: IconName },
): Promise<void> {
  const existing = await db.getFirstAsync<{ title: string; icon: string | null }>(
    'SELECT title, icon FROM todo_lists WHERE id = ?;',
    listId,
  );
  if (!existing) {
    return;
  }
  const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
  const nextIcon =
    patch.icon !== undefined ? resolveTodoListIcon(patch.icon) : resolveTodoListIcon(existing.icon);
  await db.runAsync(
    'UPDATE todo_lists SET title = ?, icon = ? WHERE id = ?;',
    nextTitle,
    nextIcon,
    listId,
  );
}

export async function renameTodoList(
  db: SQLiteDatabase,
  listId: string,
  title: string,
): Promise<void> {
  await updateTodoList(db, listId, { title });
}

export async function deleteTodoList(db: SQLiteDatabase, listId: string): Promise<void> {
  await db.runAsync('DELETE FROM todo_lists WHERE id = ?;', listId);
}

export async function reorderTodoLists(
  db: SQLiteDatabase,
  userId: string,
  orderedListIds: string[],
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (let index = 0; index < orderedListIds.length; index += 1) {
      await db.runAsync(
        'UPDATE todo_lists SET position = ? WHERE id = ? AND user_id = ?;',
        index,
        orderedListIds[index],
        userId,
      );
    }
  });
}

export async function reorderTodos(
  db: SQLiteDatabase,
  userId: string,
  orderedTodoIds: string[],
): Promise<void> {
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    for (let index = 0; index < orderedTodoIds.length; index += 1) {
      await db.runAsync(
        'UPDATE todos SET position = ?, updated_at = ? WHERE id = ? AND user_id = ?;',
        index,
        now,
        orderedTodoIds[index],
        userId,
      );
    }
  });
}

export async function createTodo(
  db: SQLiteDatabase,
  userId: string,
  input: {
    title: string;
    notes?: string;
    listId: string | null;
    priority?: TodoPriority;
    dueDate?: string | null;
  },
): Promise<string> {
  const id = createId();
  const now = nowIso();
  const minRow = await db.getFirstAsync<{ min_pos: number | null }>(
    'SELECT MIN(position) AS min_pos FROM todos WHERE user_id = ? AND is_done = 0;',
    userId,
  );
  const position = (minRow?.min_pos ?? 1) - 1;

  await db.runAsync(
    `INSERT INTO todos
       (id, user_id, list_id, title, notes, is_done, priority, due_date, position, linked_card_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, NULL, ?, ?);`,
    id,
    userId,
    input.listId,
    input.title.trim(),
    input.notes?.trim() ?? '',
    input.priority ?? 'medium',
    input.dueDate ?? null,
    position,
    now,
    now,
  );

  return id;
}

export async function updateTodo(
  db: SQLiteDatabase,
  todoId: string,
  patch: {
    title?: string;
    notes?: string;
    listId?: string | null;
    priority?: TodoPriority;
    dueDate?: string | null;
  },
): Promise<void> {
  const existing = await db.getFirstAsync<{
    title: string;
    notes: string;
    list_id: string | null;
    priority: string;
    due_date: string | null;
  }>('SELECT title, notes, list_id, priority, due_date FROM todos WHERE id = ?;', todoId);
  if (!existing) {
    return;
  }

  const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
  const nextNotes = patch.notes !== undefined ? patch.notes : existing.notes;
  const nextListId = patch.listId !== undefined ? patch.listId : existing.list_id;
  const nextPriority = patch.priority !== undefined ? patch.priority : existing.priority;
  const nextDueDate = patch.dueDate !== undefined ? patch.dueDate : existing.due_date;
  const now = nowIso();

  await db.runAsync(
    `UPDATE todos
     SET title = ?, notes = ?, list_id = ?, priority = ?, due_date = ?, updated_at = ?
     WHERE id = ?;`,
    nextTitle,
    nextNotes,
    nextListId,
    nextPriority,
    nextDueDate,
    now,
    todoId,
  );
}

export async function toggleTodoDone(
  db: SQLiteDatabase,
  todoId: string,
  isDone: boolean,
): Promise<void> {
  const now = nowIso();
  await db.runAsync(
    'UPDATE todos SET is_done = ?, updated_at = ? WHERE id = ?;',
    isDone ? 1 : 0,
    now,
    todoId,
  );
}

export async function deleteTodo(db: SQLiteDatabase, todoId: string): Promise<void> {
  await db.runAsync('DELETE FROM todos WHERE id = ?;', todoId);
}

export async function clearCompletedTodos(
  db: SQLiteDatabase,
  userId: string,
  listId?: string | null,
): Promise<void> {
  if (listId) {
    await db.runAsync(
      'DELETE FROM todos WHERE user_id = ? AND is_done = 1 AND list_id = ?;',
      userId,
      listId,
    );
    return;
  }
  await db.runAsync('DELETE FROM todos WHERE user_id = ? AND is_done = 1;', userId);
}

export async function restoreTodoSnapshot(
  db: SQLiteDatabase,
  userId: string,
  snapshot: { lists: TodoListRecord[]; todos: TodoItemRecord[] },
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM todos WHERE user_id = ?;', userId);
    await db.runAsync('DELETE FROM todo_lists WHERE user_id = ?;', userId);

    for (let idx = 0; idx < snapshot.lists.length; idx += 1) {
      const list = snapshot.lists[idx];
      await db.runAsync(
        'INSERT INTO todo_lists (id, user_id, title, icon, position, created_at) VALUES (?, ?, ?, ?, ?, ?);',
        list.id,
        userId,
        list.title,
        resolveTodoListIcon(list.icon),
        idx,
        list.createdAt,
      );
    }

    for (let idx = 0; idx < snapshot.todos.length; idx += 1) {
      const todo = snapshot.todos[idx];
      await db.runAsync(
        `INSERT INTO todos
           (id, user_id, list_id, title, notes, is_done, priority, due_date, position, linked_card_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?);`,
        todo.id,
        userId,
        todo.listId,
        todo.title,
        todo.notes,
        todo.isDone ? 1 : 0,
        todo.priority,
        todo.dueDate,
        idx,
        todo.createdAt,
        todo.updatedAt,
      );
    }
  });
}
