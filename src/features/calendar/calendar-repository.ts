import type { SQLiteDatabase } from 'expo-sqlite';

import type { CalendarDataBundle, CalendarItem } from '@/features/calendar/types';
import {
  listBoards,
  loadBoardData,
  updateCard,
} from '@/features/kanban/kanban-repository';
import { type KanbanBoardData, PRIORITY_META } from '@/features/kanban/types';
import {
  ensureInitialTodoData,
  loadTodoWorkspace,
  updateTodo,
} from '@/features/todos/todos-repository';

export async function loadCalendarBundle(
  db: SQLiteDatabase,
  userId: string,
): Promise<CalendarDataBundle> {
  await ensureInitialTodoData(db, userId);

  const [todoData, boards] = await Promise.all([
    loadTodoWorkspace(db, userId),
    listBoards(db, userId),
  ]);

  const boardDataList = await Promise.all(
    boards.map((board) => loadBoardData(db, board.id)),
  );

  const boardsById: Record<string, KanbanBoardData> = {};
  for (const bd of boardDataList) {
    if (bd) {
      boardsById[bd.board.id] = bd;
    }
  }

  const listTitleById = new Map<string, string>();
  for (const l of todoData.lists) {
    listTitleById.set(l.id, l.title);
  }

  const items: CalendarItem[] = [];

  for (const todo of todoData.todos) {
    const listName = todo.listId ? listTitleById.get(todo.listId) : null;
    items.push({
      key: `todo:${todo.id}`,
      kind: 'todo',
      id: todo.id,
      title: todo.title,
      dueDate: todo.dueDate,
      priority: todo.priority,
      isDone: todo.isDone,
      badgeLabel: listName ?? 'Задача',
      accentColor: PRIORITY_META[todo.priority].dotColor,
      todo,
    });
  }

  const hasMultipleBoards = Object.keys(boardsById).length > 1;

  for (const bd of Object.values(boardsById)) {
    const colById = new Map(bd.columns.map((c) => [c.id, c]));
    const colorById = new Map(bd.colors.map((c) => [c.id, c]));
    for (const card of bd.cards) {
      const col = colById.get(card.columnId);
      const boardColor = card.colorId ? (colorById.get(card.colorId) ?? null) : null;
      const colTitle = col ? col.title : '';
      const badgeLabel = hasMultipleBoards
        ? colTitle
          ? `${bd.board.title} · ${colTitle}`
          : bd.board.title
        : colTitle || bd.board.title;
      items.push({
        key: `kanban:${card.id}`,
        kind: 'kanban',
        id: card.id,
        title: card.title,
        dueDate: card.dueDate,
        priority: card.priority,
        isDone: Boolean(col?.isDoneColumn),
        badgeLabel,
        accentColor: boardColor?.color ?? col?.accent ?? PRIORITY_META[card.priority].dotColor,
        boardTitle: bd.board.title,
        projectName: boardColor?.name.trim() || null,
        projectColor: boardColor?.color ?? null,
        card,
        boardId: bd.board.id,
      });
    }
  }

  return {
    items,
    lists: todoData.lists,
    boardsById,
  };
}

export async function rescheduleCalendarItem(
  db: SQLiteDatabase,
  item: CalendarItem,
  nextDueDate: string | null,
): Promise<void> {
  if (item.kind === 'todo') {
    await updateTodo(db, item.id, { dueDate: nextDueDate });
    return;
  }

  await updateCard(db, item.id, { dueDate: nextDueDate });
}
