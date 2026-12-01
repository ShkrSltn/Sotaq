import type { DbHandle } from '@/db/client';

import type {
  CalendarDataBundle,
  CalendarEventRecord,
  CalendarEventType,
  CalendarItem,
} from '@/features/calendar/types';
import {
  listBoards,
  loadBoardData,
  updateCard,
} from '@/features/kanban/kanban-repository';
import { type KanbanBoardData } from '@/features/kanban/types';
import { t } from '@/i18n';
import { apiClient } from '@/services/api-client';
import {
  ensureInitialTodoData,
  loadTodoWorkspace,
  updateTodo,
} from '@/features/todos/todos-repository';

export async function listCalendarEvents(): Promise<CalendarEventRecord[]> {
  try {
    const res = await apiClient.get<{ events: CalendarEventRecord[] }>('/calendar/events');
    return res.events;
  } catch {
    return [];
  }
}

export async function createCalendarEvent(input: {
  title: string;
  description?: string;
  eventType?: CalendarEventType;
  dateKey: string;
  startMinute?: number;
  endMinute?: number;
  isAllDay?: boolean;
  color?: string;
}): Promise<CalendarEventRecord> {
  const res = await apiClient.post<{ event: CalendarEventRecord }>('/calendar/events', input);
  return res.event;
}

export async function updateCalendarEvent(
  eventId: string,
  patch: Partial<{
    title: string;
    description: string;
    eventType: CalendarEventType;
    dateKey: string;
    startMinute: number;
    endMinute: number;
    isAllDay: boolean;
    color: string;
  }>,
): Promise<CalendarEventRecord> {
  const res = await apiClient.patch<{ event: CalendarEventRecord }>(
    `/calendar/events/${eventId}`,
    patch,
  );
  return res.event;
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  await apiClient.delete(`/calendar/events/${eventId}`);
}

export async function loadCalendarBundle(
  db: DbHandle,
  userId: string,
): Promise<CalendarDataBundle> {
  await ensureInitialTodoData(db, userId);

  const [todoData, boards, events] = await Promise.all([
    loadTodoWorkspace(db, userId),
    listBoards(db, userId),
    listCalendarEvents(),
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

  const listById = new Map(todoData.lists.map((l) => [l.id, l]));

  const items: CalendarItem[] = [];

  for (const todo of todoData.todos) {
    const list = todo.listId ? (listById.get(todo.listId) ?? null) : null;
    items.push({
      key: `todo:${todo.id}`,
      kind: 'todo',
      id: todo.id,
      title: todo.title,
      dueDate: todo.dueDate,
      createdAt: todo.createdAt,
      priority: todo.priority,
      isDone: todo.isDone,
      badgeLabel: list?.title ?? t('Задача'),
      accentColor: '#6B7280',
      listName: list?.title ?? null,
      listIcon: list?.icon,
      todo,
    });
  }

  for (const bd of Object.values(boardsById)) {
    const colById = new Map(bd.columns.map((c) => [c.id, c]));
    const colorById = new Map(bd.colors.map((c) => [c.id, c]));
    for (const card of bd.cards) {
      const col = colById.get(card.columnId);
      const boardColor = card.colorId ? (colorById.get(card.colorId) ?? null) : null;
      items.push({
        key: `kanban:${card.id}`,
        kind: 'kanban',
        id: card.id,
        title: card.title,
        dueDate: card.dueDate,
        createdAt: card.createdAt,
        priority: card.priority,
        isDone: Boolean(col?.isDoneColumn),
        badgeLabel: boardColor?.name.trim() || bd.board.title,
        accentColor: boardColor?.color ?? '#6B7280',
        boardTitle: bd.board.title,
        boardIcon: bd.board.icon,
        projectName: boardColor?.name.trim() || null,
        projectColor: boardColor?.color ?? null,
        card,
        boardId: bd.board.id,
      });
    }
  }

  return {
    items,
    events,
    lists: todoData.lists,
    boardsById,
  };
}

export async function rescheduleCalendarItem(
  db: DbHandle,
  item: CalendarItem,
  nextDueDate: string | null,
): Promise<void> {
  if (item.kind === 'todo') {
    await updateTodo(db, item.id, { dueDate: nextDueDate });
    return;
  }

  await updateCard(db, item.id, { dueDate: nextDueDate });
}
