import type { IconName } from '@/components/app-icon';
import type { DbHandle } from '@/db/client';
import {
  type KanbanBoardColorDraft,
  type KanbanBoardColorRecord,
  type KanbanBoardData,
  type KanbanBoardRecord,
  type KanbanCardRecord,
  type KanbanColumnRecord,
  type KanbanPriority,
  type KanbanSubtaskRecord,
  resolveBoardIcon,
} from '@/features/kanban/types';
import { apiClient } from '@/services/api-client';

function normalizeBoard(b: KanbanBoardRecord): KanbanBoardRecord {
  return {
    ...b,
    icon: resolveBoardIcon(b.icon),
  };
}

export async function ensureDefaultBoard(
  _db: DbHandle,
  _userId: string,
): Promise<KanbanBoardRecord[]> {
  return listBoards(_db, _userId);
}

export async function listBoards(_db: DbHandle, _userId: string): Promise<KanbanBoardRecord[]> {
  const res = await apiClient.get<{ boards: KanbanBoardRecord[] }>('/kanban/boards');
  return res.boards.map(normalizeBoard);
}

export async function loadBoardData(
  _db: DbHandle,
  boardId: string,
): Promise<KanbanBoardData | null> {
  try {
    const res = await apiClient.get<KanbanBoardData>(
      `/kanban/boards/${encodeURIComponent(boardId)}/data`,
    );
    return {
      ...res,
      board: normalizeBoard(res.board),
    };
  } catch {
    return null;
  }
}

export async function createBoard(
  _db: DbHandle,
  _userId: string,
  title: string,
  icon: IconName = 'kanban',
  accentColor: string | null = null,
): Promise<KanbanBoardRecord> {
  const res = await apiClient.post<{ board: KanbanBoardRecord }>('/kanban/boards', {
    title: title.trim(),
    icon,
    accentColor,
  });
  return normalizeBoard(res.board);
}

export async function updateBoard(
  _db: DbHandle,
  boardId: string,
  patch: { title?: string; icon?: IconName; accentColor?: string | null },
): Promise<void> {
  await apiClient.patch(`/kanban/boards/${encodeURIComponent(boardId)}`, patch);
}

export async function renameBoard(_db: DbHandle, boardId: string, title: string): Promise<void> {
  await updateBoard(_db, boardId, { title: title.trim() });
}

export async function deleteBoard(_db: DbHandle, boardId: string): Promise<void> {
  await apiClient.delete(`/kanban/boards/${encodeURIComponent(boardId)}`);
}

export async function saveBoardColors(
  _db: DbHandle,
  boardId: string,
  drafts: KanbanBoardColorDraft[],
): Promise<KanbanBoardColorRecord[]> {
  const res = await apiClient.put<{ colors: KanbanBoardColorRecord[] }>(
    `/kanban/boards/${encodeURIComponent(boardId)}/colors`,
    { drafts },
  );
  return res.colors;
}

export async function createColumn(
  _db: DbHandle,
  boardId: string,
  titleOrInput: string | { title: string; accent?: string; isDoneColumn?: boolean },
  accentArg?: string,
): Promise<string> {
  const payload =
    typeof titleOrInput === 'string'
      ? { title: titleOrInput.trim(), accent: accentArg ?? '#6B7280', isDoneColumn: false }
      : {
          title: titleOrInput.title.trim(),
          accent: titleOrInput.accent ?? '#6B7280',
          isDoneColumn: Boolean(titleOrInput.isDoneColumn),
        };
  const res = await apiClient.post<{ column: KanbanColumnRecord }>(
    `/kanban/boards/${encodeURIComponent(boardId)}/columns`,
    payload,
  );
  return res.column.id;
}

export async function updateColumn(
  _db: DbHandle,
  columnId: string,
  patch: { title?: string; accent?: string; isDoneColumn?: boolean },
): Promise<void> {
  await apiClient.patch(`/kanban/columns/${encodeURIComponent(columnId)}`, patch);
}

export async function deleteColumn(_db: DbHandle, columnId: string): Promise<void> {
  await apiClient.delete(`/kanban/columns/${encodeURIComponent(columnId)}`);
}

export async function reorderColumns(
  _db: DbHandle,
  boardId: string,
  orderedIds: string[],
): Promise<void> {
  await apiClient.put(`/kanban/boards/${encodeURIComponent(boardId)}/columns/reorder`, {
    orderedIds,
  });
}

export async function createCard(
  _db: DbHandle,
  input: {
    boardId: string;
    columnId: string;
    title: string;
    description?: string;
    priority?: KanbanPriority;
    dueDate?: string | null;
    colorId?: string | null;
    subtasks?: string[];
  },
): Promise<string> {
  const res = await apiClient.post<{ card: KanbanCardRecord }>(
    `/kanban/boards/${encodeURIComponent(input.boardId)}/cards`,
    {
      columnId: input.columnId,
      title: input.title.trim(),
      description: input.description ?? '',
      priority: input.priority ?? 'medium',
      dueDate: input.dueDate ?? null,
      colorId: input.colorId ?? null,
    },
  );
  if (input.subtasks && input.subtasks.length > 0) {
    for (const st of input.subtasks) {
      const trimmed = st.trim();
      if (trimmed) {
        await addSubtask(_db, res.card.id, trimmed);
      }
    }
  }
  return res.card.id;
}

export async function updateCard(
  _db: DbHandle,
  cardId: string,
  patch: {
    title?: string;
    description?: string;
    priority?: KanbanPriority;
    dueDate?: string | null;
    colorId?: string | null;
    columnId?: string;
  },
): Promise<void> {
  await apiClient.patch(`/kanban/cards/${encodeURIComponent(cardId)}`, patch);
}

export async function moveCard(
  _db: DbHandle,
  cardId: string,
  targetColumnId: string,
  targetIndex?: number,
): Promise<void> {
  await apiClient.post(`/kanban/cards/${encodeURIComponent(cardId)}/move`, {
    targetColumnId,
    targetIndex,
  });
}

export async function deleteCard(_db: DbHandle, cardId: string): Promise<void> {
  await apiClient.delete(`/kanban/cards/${encodeURIComponent(cardId)}`);
}

export async function addSubtask(
  _db: DbHandle,
  cardId: string,
  title: string,
): Promise<KanbanSubtaskRecord> {
  const res = await apiClient.post<{ subtask: KanbanSubtaskRecord }>(
    `/kanban/cards/${encodeURIComponent(cardId)}/subtasks`,
    { title: title.trim() },
  );
  return res.subtask;
}

export async function toggleSubtask(
  _db: DbHandle,
  subtaskId: string,
  isDone: boolean,
): Promise<void> {
  await apiClient.patch(`/kanban/subtasks/${encodeURIComponent(subtaskId)}`, { isDone });
}

export async function deleteSubtask(_db: DbHandle, subtaskId: string): Promise<void> {
  await apiClient.delete(`/kanban/subtasks/${encodeURIComponent(subtaskId)}`);
}

export async function reorderSubtasks(
  _db: DbHandle,
  cardId: string,
  orderedIds: string[],
): Promise<void> {
  await apiClient.put(`/kanban/cards/${encodeURIComponent(cardId)}/subtasks/reorder`, {
    orderedIds,
  });
}

export async function restoreBoardSnapshot(
  _db: DbHandle,
  boardId: string,
  snapshot: {
    columns: KanbanColumnRecord[];
    cards: KanbanCardRecord[];
    colors?: KanbanBoardColorRecord[];
  },
): Promise<void> {
  await apiClient.post(`/kanban/boards/${encodeURIComponent(boardId)}/restore-snapshot`, snapshot);
}
