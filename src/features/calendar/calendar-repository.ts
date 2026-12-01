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
import { apiClient } from '@/services/api-client';
import { updateTodo } from '@/features/todos/todos-repository';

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
  const [boards, events] = await Promise.all([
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

  const items: CalendarItem[] = [];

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
    lists: [],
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
