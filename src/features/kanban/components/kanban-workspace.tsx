import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScrollView as GestureScrollView } from 'react-native-gesture-handler';

import {
  AnchoredPopover,
  type AnchorRect,
  measureAnchor,
} from '@/components/anchored-popover';
import { AppIcon, type IconName } from '@/components/app-icon';
import { FadeIn, ScreenLoader } from '@/components/screen-loader';
import { DragTrashZone } from '@/components/drag-trash-zone';
import { MobileSearchBar } from '@/components/mobile-search-bar';
import { RipplePressable } from '@/components/ripple-pressable';
import { useToast } from '@/components/toast-context';
import { UndoRedoButtons } from '@/components/undo-redo-bar';
import { WebDragBox, type WebDomDragEvent } from '@/components/web-drag-box';
import { useDatabase } from '@/db/provider';
import { useAuth } from '@/features/auth/auth-context';
import {
  BoardDialog,
  ColumnDialog,
  ColumnsManagerDialog,
} from '@/features/kanban/components/board-dialogs';
import { CardDetailModal } from '@/features/kanban/components/card-detail-modal';
import { CreateCardModal } from '@/features/kanban/components/create-card-modal';
import {
  type CardDropPosition,
  KanbanCardItem,
} from '@/features/kanban/components/kanban-card-item';
import {
  addSubtask,
  createBoard,
  createCard,
  createColumn,
  deleteBoard,
  deleteCard,
  deleteColumn,
  deleteSubtask,
  ensureDefaultBoard,
  listBoards,
  loadBoardData,
  moveCard,
  reorderColumns,
  reorderSubtasks,
  restoreBoardSnapshot,
  saveBoardColors,
  toggleSubtask,
  updateBoard,
  updateCard,
  updateColumn,
} from '@/features/kanban/kanban-repository';
import {
  COLUMN_ACCENTS,
  formatDoneGroupHeading,
  getBoardColorDisplayName,
  getCompletedDateKey,
  hexWithAlpha,
  type KanbanBoardColorDraft,
  type KanbanBoardColorRecord,
  type KanbanBoardData,
  type KanbanBoardRecord,
  type KanbanCardRecord,
  type KanbanColumnRecord,
} from '@/features/kanban/types';
import { useUndoRedoHotkeys } from '@/hooks/use-undo-redo';
import { type ThemeColors, useThemeColors, useViewport } from '@/theme/colors';
import { t, tStored, useLocale } from '@/i18n';

type CardDropTarget = {
  columnId: string;
  cardId: string | null;
  position: CardDropPosition | 'end';
};

type ColumnDropTarget = {
  columnId: string;
  position: 'before' | 'after';
};

type BoardHistoryEntry = {
  label: string;
  columns: KanbanColumnRecord[];
  cards: KanbanCardRecord[];
};

function cloneBoardState(
  data: KanbanBoardData,
  label: string,
): BoardHistoryEntry {
  return {
    label,
    columns: data.columns.map((col) => ({ ...col })),
    cards: data.cards.map((card) => ({
      ...card,
      subtasks: card.subtasks.map((sub) => ({ ...sub })),
    })),
  };
}

const DROP_BLUE = '#3B82F6';

export function KanbanWorkspace() {
  useLocale();


  const db = useDatabase();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const colors = useThemeColors();
  const { width, isDesktop } = useViewport();
  const toast = useToast();

  const [boards, setBoards] = useState<KanbanBoardRecord[]>([]);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [boardData, setBoardData] = useState<KanbanBoardData | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [colorFilter, setColorFilter] = useState<'all' | string>('all');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [boardMenuAnchor, setBoardMenuAnchor] = useState<AnchorRect | null>(null);

  const boardMenuBtnRef = useRef<ComponentRef<typeof View>>(null);

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [createCardModal, setCreateCardModal] = useState<{
    open: boolean;
    columnId: string | null;
  }>({ open: false, columnId: null });
  const [boardDialog, setBoardDialog] = useState<{ open: boolean; mode: 'create' | 'edit' }>({
    open: false,
    mode: 'create',
  });
  const [columnDialog, setColumnDialog] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    column: KanbanColumnRecord | null;
  }>({
    open: false,
    mode: 'create',
    column: null,
  });
  const [columnsManagerOpen, setColumnsManagerOpen] = useState(false);

  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [cardDropTarget, setCardDropTarget] = useState<CardDropTarget | null>(null);
  const [draggingColumnId, setDraggingColumnId] = useState<string | null>(null);
  const [columnDropTarget, setColumnDropTarget] = useState<ColumnDropTarget | null>(null);

  const [activeColumnIndex, setActiveColumnIndex] = useState(0);
  const [trackHeight, setTrackHeight] = useState(0);
  const mobilePagerRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });
  const historyByBoardRef = useRef<
    Map<string, { past: BoardHistoryEntry[]; future: BoardHistoryEntry[] }>
  >(new Map());
  const boardDataRef = useRef<KanbanBoardData | null>(null);
  const restoringRef = useRef(false);

  useEffect(() => {
    boardDataRef.current = boardData;
  }, [boardData]);

  const syncHistoryMeta = useCallback((boardId: string | null) => {
    if (!boardId) {
      setHistoryMeta({ canUndo: false, canRedo: false });
      return;
    }
    const entry = historyByBoardRef.current.get(boardId);
    setHistoryMeta({
      canUndo: Boolean(entry && entry.past.length > 0),
      canRedo: Boolean(entry && entry.future.length > 0),
    });
  }, []);

  const pushBoardHistory = useCallback((label: string) => {
    const current = boardDataRef.current;
    if (!current) {
      return;
    }
    const boardId = current.board.id;
    let entry = historyByBoardRef.current.get(boardId);
    if (!entry) {
      entry = { past: [], future: [] };
      historyByBoardRef.current.set(boardId, entry);
    }
    entry.past.push(cloneBoardState(current, label));
    if (entry.past.length > 40) {
      entry.past.shift();
    }
    entry.future = [];
    setHistoryMeta({ canUndo: entry.past.length > 0, canRedo: false });
  }, []);

  const refreshBoard = useCallback(
    async (targetBoardId: string) => {
      if (!userId) {
        return;
      }
      const [nextBoards, nextData] = await Promise.all([
        listBoards(db, userId),
        loadBoardData(db, targetBoardId),
      ]);
      setBoards(nextBoards);
      if (nextData) {
        setBoardData(nextData);
        setActiveBoardId(nextData.board.id);
      } else if (nextBoards[0]) {
        const fallback = await loadBoardData(db, nextBoards[0].id);
        setBoardData(fallback);
        setActiveBoardId(nextBoards[0].id);
      }
    },
    [db, userId],
  );

  useEffect(() => {
    if (!userId) {
      return;
    }
    let cancelled = false;

    async function init() {
      const initialBoards = await ensureDefaultBoard(db, userId);
      if (cancelled) {
        return;
      }
      setBoards(initialBoards);
      const firstId = initialBoards[0]?.id ?? null;
      if (firstId) {
        const data = await loadBoardData(db, firstId);
        if (!cancelled) {
          setActiveBoardId(firstId);
          setBoardData(data);
        }
      }
      if (!cancelled) {
        setLoading(false);
      }
    }

    init();

    return () => {
      cancelled = true;
    };
  }, [db, userId]);

  const handleUndoBoard = useCallback(async () => {
    if (!activeBoardId || restoringRef.current) {
      return;
    }
    const current = boardDataRef.current;
    const entry = historyByBoardRef.current.get(activeBoardId);
    if (!current || !entry || entry.past.length === 0) {
      return;
    }
    restoringRef.current = true;
    try {
      const previous = entry.past.pop()!;
      entry.future.push(cloneBoardState(current, previous.label));
      await restoreBoardSnapshot(db, activeBoardId, previous);
      await refreshBoard(activeBoardId);
      setHistoryMeta({ canUndo: entry.past.length > 0, canRedo: entry.future.length > 0 });
      toast.show({ title: t('Отменено'), description: previous.label, tone: 'undo' });
    } finally {
      restoringRef.current = false;
    }
  }, [activeBoardId, db, refreshBoard, toast]);

  const handleRedoBoard = useCallback(async () => {
    if (!activeBoardId || restoringRef.current) {
      return;
    }
    const current = boardDataRef.current;
    const entry = historyByBoardRef.current.get(activeBoardId);
    if (!current || !entry || entry.future.length === 0) {
      return;
    }
    restoringRef.current = true;
    try {
      const next = entry.future.pop()!;
      entry.past.push(cloneBoardState(current, next.label));
      await restoreBoardSnapshot(db, activeBoardId, next);
      await refreshBoard(activeBoardId);
      setHistoryMeta({ canUndo: entry.past.length > 0, canRedo: entry.future.length > 0 });
      toast.show({ title: t('Возвращено'), description: next.label, tone: 'undo', icon: 'redo' });
    } finally {
      restoringRef.current = false;
    }
  }, [activeBoardId, db, refreshBoard, toast]);

  useUndoRedoHotkeys({
    enabled:
      Boolean(activeBoardId) &&
      !createCardModal.open &&
      !boardDialog.open &&
      !columnDialog.open,
    ignoreInsideInputs: true,
    onUndo: () => {
      handleUndoBoard();
    },
    onRedo: () => {
      handleRedoBoard();
    },
  });

  async function selectBoard(boardId: string) {
    if (boardId === activeBoardId) {
      return;
    }
    setActiveBoardId(boardId);
    setActiveColumnIndex(0);
    setColorFilter('all');
    syncHistoryMeta(boardId);
    mobilePagerRef.current?.scrollTo({ x: 0, animated: false });
    const data = await loadBoardData(db, boardId);
    setBoardData(data);
  }

  const columns = useMemo(() => boardData?.columns ?? [], [boardData?.columns]);
  const allCards = useMemo(() => boardData?.cards ?? [], [boardData?.cards]);
  const boardColors = useMemo(() => boardData?.colors ?? [], [boardData?.colors]);

  const activeColorFilterId = useMemo(() => {
    if (colorFilter === 'all') {
      return 'all';
    }
    return boardColors.some((c) => c.id === colorFilter) ? colorFilter : 'all';
  }, [boardColors, colorFilter]);

  const normalizedSearch = search.trim().toLowerCase();
  const hasActiveFilters = normalizedSearch.length > 0 || activeColorFilterId !== 'all';

  const filteredCards = useMemo(() => {
    return allCards.filter((card) => {
      if (activeColorFilterId !== 'all' && card.colorId !== activeColorFilterId) {
        return false;
      }
      if (normalizedSearch.length > 0) {
        const hay = `${card.title} ${card.description}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) {
          return false;
        }
      }
      return true;
    });
  }, [activeColorFilterId, allCards, normalizedSearch]);

  const selectedCard = useMemo(
    () => allCards.find((card) => card.id === selectedCardId) ?? null,
    [allCards, selectedCardId],
  );

  const selectedCardColumnCards = useMemo(() => {
    if (!selectedCard) {
      return [];
    }
    return allCards.filter((card) => card.columnId === selectedCard.columnId);
  }, [allCards, selectedCard]);

  const selectedCardIndex = selectedCard
    ? selectedCardColumnCards.findIndex((card) => card.id === selectedCard.id)
    : -1;

  async function handleQuickAddCard(columnId: string, title: string) {
    if (!activeBoardId) {
      return;
    }
    const trimmed = title.trim();
    if (!trimmed) {
      return;
    }
    pushBoardHistory(t('Добавление карточки'));
    await createCard(db, {
      boardId: activeBoardId,
      columnId,
      title: trimmed,
      colorId: activeColorFilterId === 'all' ? null : activeColorFilterId,
    });
    await refreshBoard(activeBoardId);
  }

  async function handleCreateDetailedCard(input: {
    columnId: string;
    title: string;
    description: string;
    colorId: string | null;
    subtasks: string[];
  }) {
    if (!activeBoardId) {
      return;
    }
    pushBoardHistory(t('Создание карточки'));
    await createCard(db, {
      boardId: activeBoardId,
      columnId: input.columnId,
      title: input.title,
      description: input.description,
      colorId: input.colorId,
      subtasks: input.subtasks,
    });
    await refreshBoard(activeBoardId);
  }

  async function handleQuickUpdateCard(
    cardId: string,
    patch: { colorId?: string | null },
  ) {
    if (!activeBoardId) {
      return;
    }
    pushBoardHistory(t('Смена цвета'));
    await updateCard(db, cardId, patch);
    await refreshBoard(activeBoardId);
  }

  async function handleMoveCardByStep(cardId: string, direction: -1 | 1) {
    if (!activeBoardId) {
      return;
    }
    const card = allCards.find((item) => item.id === cardId);
    if (!card) {
      return;
    }
    const currentIndex = columns.findIndex((col) => col.id === card.columnId);
    const targetColumn = columns[currentIndex + direction];
    if (!targetColumn) {
      return;
    }
    pushBoardHistory(t('Перенос карточки'));
    await moveCard(db, cardId, targetColumn.id);
    await refreshBoard(activeBoardId);
  }

  async function handleMoveCardToColumn(cardId: string, targetColumnId: string) {
    if (!activeBoardId) {
      return;
    }
    pushBoardHistory(t('Перенос карточки'));
    await moveCard(db, cardId, targetColumnId);
    await refreshBoard(activeBoardId);
  }

  async function handleDropCardAt(
    draggedCardId: string,
    targetColumnId: string,
    targetCardId: string | null,
    position: CardDropPosition | 'end',
  ) {
    setDraggingCardId(null);
    setCardDropTarget(null);
    if (!activeBoardId || !draggedCardId) {
      return;
    }
    if (targetCardId === draggedCardId) {
      return;
    }

    const siblingsWithoutDragged = allCards.filter(
      (item) => item.columnId === targetColumnId && item.id !== draggedCardId,
    );

    let targetIndex = siblingsWithoutDragged.length;
    if (targetCardId && position !== 'end') {
      const idx = siblingsWithoutDragged.findIndex((item) => item.id === targetCardId);
      if (idx !== -1) {
        targetIndex = position === 'before' ? idx : idx + 1;
      }
    }

    pushBoardHistory(t('Перемещение карточки'));
    await moveCard(db, draggedCardId, targetColumnId, targetIndex);
    await refreshBoard(activeBoardId);
  }

  async function handleDropColumnAt(
    draggedColId: string,
    targetColId: string,
    position: 'before' | 'after',
  ) {
    setDraggingColumnId(null);
    setColumnDropTarget(null);
    if (!activeBoardId || !draggedColId || draggedColId === targetColId) {
      return;
    }

    const remaining = columns.filter((col) => col.id !== draggedColId);
    const targetIdx = remaining.findIndex((col) => col.id === targetColId);
    if (targetIdx === -1) {
      return;
    }
    const insertAt = position === 'before' ? targetIdx : targetIdx + 1;
    const orderedIds = remaining.map((col) => col.id);
    orderedIds.splice(insertAt, 0, draggedColId);

    pushBoardHistory(t('Порядок колонок'));
    await reorderColumns(db, activeBoardId, orderedIds);
    await refreshBoard(activeBoardId);
  }

  async function handleMoveColumnStep(columnId: string, direction: -1 | 1) {
    if (!activeBoardId || columns.length < 2) {
      return;
    }
    const currentIdx = columns.findIndex((col) => col.id === columnId);
    const nextIdx = currentIdx + direction;
    if (currentIdx === -1 || nextIdx < 0 || nextIdx >= columns.length) {
      return;
    }
    const orderedIds = columns.map((col) => col.id);
    const [moved] = orderedIds.splice(currentIdx, 1);
    orderedIds.splice(nextIdx, 0, moved);

    pushBoardHistory(t('Порядок колонок'));
    await reorderColumns(db, activeBoardId, orderedIds);
    await refreshBoard(activeBoardId);
    if (!isDesktop) {
      setActiveColumnIndex(nextIdx);
      mobilePagerRef.current?.scrollTo({
        x: nextIdx * mobileSnapInterval,
        animated: true,
      });
    }
  }

  async function handleReorderCard(cardId: string, direction: -1 | 1) {
    if (!activeBoardId) {
      return;
    }
    const card = allCards.find((item) => item.id === cardId);
    if (!card) {
      return;
    }
    const siblings = allCards.filter((item) => item.columnId === card.columnId);
    const currentIdx = siblings.findIndex((item) => item.id === cardId);
    const nextIdx = currentIdx + direction;
    if (nextIdx < 0 || nextIdx >= siblings.length) {
      return;
    }
    pushBoardHistory(t('Порядок карточек'));
    await moveCard(db, cardId, card.columnId, nextIdx);
    await refreshBoard(activeBoardId);
  }

  async function handleSaveCard(
    cardId: string,
    patch: {
      title: string;
      description: string;
      colorId?: string | null;
    },
  ) {
    if (!activeBoardId) {
      return;
    }
    pushBoardHistory(t('Редактирование карточки'));
    await updateCard(db, cardId, patch);
    await refreshBoard(activeBoardId);
  }

  async function handleDeleteCard(cardId: string) {
    if (!activeBoardId) {
      return;
    }
    const targetCard = allCards.find((item) => item.id === cardId);
    pushBoardHistory(t('Удаление карточки'));
    await deleteCard(db, cardId);
    await refreshBoard(activeBoardId);
    toast.show({
      title: t('Карточка удалена'),
      description: targetCard?.title,
      tone: 'danger',
      action: { label: t('Отменить'), onPress: handleUndoBoard },
    });
  }

  async function handleAddSubtask(cardId: string, title: string) {
    if (!activeBoardId) {
      return;
    }
    pushBoardHistory(t('Добавление подзадачи'));
    await addSubtask(db, cardId, title);
    await refreshBoard(activeBoardId);
  }

  async function handleToggleSubtask(cardId: string, subtaskId: string, isDone: boolean) {
    if (!activeBoardId) {
      return;
    }
    pushBoardHistory(t('Статус подзадачи'));
    await toggleSubtask(db, subtaskId, isDone);
    await refreshBoard(activeBoardId);
  }

  async function handleDeleteSubtask(cardId: string, subtaskId: string) {
    if (!activeBoardId) {
      return;
    }
    pushBoardHistory(t('Удаление подзадачи'));
    await deleteSubtask(db, subtaskId);
    await refreshBoard(activeBoardId);
  }

  async function handleReorderSubtasks(cardId: string, orderedSubtaskIds: string[]) {
    if (!activeBoardId) {
      return;
    }
    pushBoardHistory(t('Порядок подзадач'));
    await reorderSubtasks(db, cardId, orderedSubtaskIds);
    await refreshBoard(activeBoardId);
  }

  async function handleBoardSubmit(
    title: string,
    colorDrafts: KanbanBoardColorDraft[],
    icon: IconName,
    accentColor: string | null,
  ) {
    if (boardDialog.mode === 'create') {
      if (!userId) {
        return;
      }
      const created = await createBoard(db, userId, title, icon, accentColor);
      if (colorDrafts.length > 0) {
        await saveBoardColors(db, created.id, colorDrafts);
      }
      setColorFilter('all');
      await refreshBoard(created.id);
      toast.show({ title: t('Доска создана'), description: title, tone: 'success' });
    } else if (activeBoardId) {
      await updateBoard(db, activeBoardId, { title, icon, accentColor });
      await saveBoardColors(db, activeBoardId, colorDrafts);
      await refreshBoard(activeBoardId);
      toast.show({ title: t('Настройки доски сохранены'), description: title, tone: 'success' });
    }
  }

  async function handleBoardDelete() {
    if (!activeBoardId || boards.length <= 1) {
      return;
    }
    const fallback = boards.find((item) => item.id !== activeBoardId);
    await deleteBoard(db, activeBoardId);
    if (fallback) {
      await refreshBoard(fallback.id);
    }
  }

  async function handleColumnSubmit(title: string, accent: string) {
    if (!activeBoardId) {
      return;
    }
    pushBoardHistory(columnDialog.mode === 'create' ? t('Создание колонки') : t('Изменение колонки'));
    if (columnDialog.mode === 'create') {
      await createColumn(db, activeBoardId, title, accent);
    } else if (columnDialog.column) {
      await updateColumn(db, columnDialog.column.id, { title, accent });
    }
    await refreshBoard(activeBoardId);
  }

  async function handleColumnDelete() {
    if (!activeBoardId || !columnDialog.column || columns.length <= 1) {
      return;
    }
    const deletedTitle = tStored(columnDialog.column.title);
    pushBoardHistory(t('Удаление колонки'));
    await deleteColumn(db, columnDialog.column.id);
    setActiveColumnIndex((prev) => Math.max(0, Math.min(prev, columns.length - 2)));
    await refreshBoard(activeBoardId);
    toast.show({
      title: t('Колонка удалена'),
      description: deletedTitle,
      tone: 'danger',
      action: { label: t('Отменить'), onPress: handleUndoBoard },
    });
  }

  const mobileColumnWidth = Math.max(260, Math.min(420, width - 32));
  const mobileSnapInterval = mobileColumnWidth + 12;

  function jumpToMobileColumn(index: number) {
    setActiveColumnIndex(index);
    mobilePagerRef.current?.scrollTo({
      x: index * mobileSnapInterval,
      animated: true,
    });
  }

  function handleMobileSearchChange(nextText: string) {
    setSearch(nextText);
    const clean = nextText.trim().toLowerCase();
    if (isDesktop || !clean || columns.length === 0) {
      return;
    }
    const matchesQuery = (card: KanbanCardRecord) => {
      if (activeColorFilterId !== 'all' && card.colorId !== activeColorFilterId) {
        return false;
      }
      return `${card.title} ${card.description}`.toLowerCase().includes(clean);
    };
    const currentCol = columns[activeColumnIndex];
    const hasMatchInCurrent =
      currentCol !== undefined &&
      allCards.some((card) => card.columnId === currentCol.id && matchesQuery(card));
    if (hasMatchInCurrent) {
      return;
    }
    const firstMatchingColIndex = columns.findIndex((col) =>
      allCards.some((card) => card.columnId === col.id && matchesQuery(card)),
    );
    if (firstMatchingColIndex !== -1 && firstMatchingColIndex !== activeColumnIndex) {
      jumpToMobileColumn(firstMatchingColIndex);
    }
  }

  function handleToggleColorFilter(targetColorId: string) {
    const nextColorId = activeColorFilterId === targetColorId ? 'all' : targetColorId;
    setColorFilter(nextColorId);
    if (isDesktop || nextColorId === 'all' || columns.length === 0) {
      return;
    }
    const matchesColor = (card: KanbanCardRecord) => {
      if (card.colorId !== nextColorId) {
        return false;
      }
      if (normalizedSearch.length > 0) {
        return `${card.title} ${card.description}`.toLowerCase().includes(normalizedSearch);
      }
      return true;
    };
    const currentCol = columns[activeColumnIndex];
    const hasMatchInCurrent =
      currentCol !== undefined &&
      allCards.some((card) => card.columnId === currentCol.id && matchesColor(card));
    if (hasMatchInCurrent) {
      return;
    }
    const firstMatchingColIndex = columns.findIndex((col) =>
      allCards.some((card) => card.columnId === col.id && matchesColor(card)),
    );
    if (firstMatchingColIndex !== -1 && firstMatchingColIndex !== activeColumnIndex) {
      jumpToMobileColumn(firstMatchingColIndex);
    }
  }

  function handleMobilePagerScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const x = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(x / mobileSnapInterval);
    if (nextIndex >= 0 && nextIndex < columns.length && nextIndex !== activeColumnIndex) {
      setActiveColumnIndex(nextIndex);
    }
  }

  if (loading || !boardData) {
    return <ScreenLoader />;
  }

  const useDesktopHorizontalScroll = isDesktop && columns.length > 4;

  const renderedColumns = columns.map((column, colIndex) => {
    const columnCards = filteredCards.filter((card) => card.columnId === column.id);
    const totalInColumn = allCards.filter((card) => card.columnId === column.id).length;

    return (
      <KanbanColumnView
        key={column.id}
        column={column}
        allColumns={columns}
        boardColors={boardColors}
        columnIndex={colIndex}
        totalColumns={columns.length}
        cards={columnCards}
        totalCardCount={totalInColumn}
        hasActiveFilters={hasActiveFilters}
        colors={colors}
        width={isDesktop ? (useDesktopHorizontalScroll ? 300 : undefined) : mobileColumnWidth}
        height={isDesktop ? undefined : trackHeight || undefined}
        isDesktop={isDesktop}
        draggingCardId={draggingCardId}
        draggingColumnId={draggingColumnId}
        cardDropTarget={cardDropTarget?.columnId === column.id ? cardDropTarget : null}
        columnDropIndicator={
          columnDropTarget?.columnId === column.id ? columnDropTarget.position : null
        }
        onQuickAddCard={handleQuickAddCard}
        onOpenCreateModal={() => setCreateCardModal({ open: true, columnId: column.id })}
        onOpenCard={(cardId) => setSelectedCardId(cardId)}
        onMoveCardStep={handleMoveCardByStep}
        onMoveCardToColumn={handleMoveCardToColumn}
        onReorderCard={handleReorderCard}
        onQuickUpdateCard={handleQuickUpdateCard}
        onDeleteCard={handleDeleteCard}
        onEditColumn={() => setColumnDialog({ open: true, mode: 'edit', column })}
        onCardDragStart={(cardId) => {
          setDraggingColumnId(null);
          setColumnDropTarget(null);
          setDraggingCardId(cardId);
        }}
        onCardDragEnd={() => {
          setDraggingCardId(null);
          setCardDropTarget(null);
        }}
        onCardDragOver={(cardId, position) => {
          setCardDropTarget((prev) =>
            prev?.columnId === column.id &&
            prev.cardId === cardId &&
            prev.position === position
              ? prev
              : { columnId: column.id, cardId, position },
          );
        }}
        onColumnCardDragOverEnd={() => {
          setCardDropTarget((prev) =>
            prev?.columnId === column.id && prev.cardId === null && prev.position === 'end'
              ? prev
              : { columnId: column.id, cardId: null, position: 'end' },
          );
        }}
        onColumnDragLeave={() => {
          setCardDropTarget((prev) => (prev?.columnId === column.id ? null : prev));
          setColumnDropTarget((prev) => (prev?.columnId === column.id ? null : prev));
        }}
        onDropCardAt={(draggedId, targetCardId, position) => {
          handleDropCardAt(draggedId, column.id, targetCardId, position);
        }}
        onColumnDragStart={() => {
          setDraggingCardId(null);
          setCardDropTarget(null);
          setDraggingColumnId(column.id);
        }}
        onColumnDragEnd={() => {
          setDraggingColumnId(null);
          setColumnDropTarget(null);
        }}
        onColumnDragOver={(position) => {
          setColumnDropTarget((prev) =>
            prev?.columnId === column.id && prev.position === position
              ? prev
              : { columnId: column.id, position },
          );
        }}
        onDropColumn={(draggedColId, position) => {
          handleDropColumnAt(draggedColId, column.id, position);
        }}
      />
    );
  });

  const boardAccent = boardData.board.accentColor ?? null;

  return (
    <FadeIn>
    <View
      style={[
        styles.screen,
        isDesktop ? styles.screenDesktop : styles.screenMobile,
        boardAccent
          ? { backgroundColor: hexWithAlpha(boardAccent, colors.isDark ? 0.06 : 0.055) }
          : null,
      ]}>
      {/* Top Header: Desktop Toolbar vs Grouped Mobile Header + Underline Column Tabs */}
      {isDesktop ? (
        <View style={styles.toolbar}>
          <View style={styles.toolbarLeft}>
            <View ref={boardMenuBtnRef} collapsable={false}>
              <RipplePressable
                accessibilityLabel={t('Выбрать или настроить доску')}
                onPress={() => {
                  if (boardMenuOpen) {
                    setBoardMenuOpen(false);
                    return;
                  }
                  measureAnchor(boardMenuBtnRef.current, (rect) => {
                    setBoardMenuAnchor(rect);
                    setBoardMenuOpen(true);
                  });
                }}
                style={StyleSheet.flatten([
                  styles.boardSwitcherBtn,
                  boardAccent
                    ? {
                        backgroundColor: hexWithAlpha(
                          boardAccent,
                          boardMenuOpen ? 0.2 : colors.isDark ? 0.14 : 0.11,
                        ),
                        borderColor: hexWithAlpha(
                          boardAccent,
                          boardMenuOpen ? 0.55 : colors.isDark ? 0.36 : 0.32,
                        ),
                      }
                    : {
                        backgroundColor: boardMenuOpen ? colors.surfaceActive : colors.surface,
                        borderColor: boardMenuOpen ? colors.text : colors.line,
                      },
                ])}>
                <AppIcon
                  name={boardData.board.icon}
                  size="sm"
                  color={boardAccent ?? colors.muted}
                />
                <Text
                  style={[styles.boardSwitcherTitle, { color: colors.text }]}
                  numberOfLines={1}>
                  {tStored(boardData.board.title)}
                </Text>
                <AppIcon name="chevronDown" size="xs" color={colors.muted} />
              </RipplePressable>
            </View>

            <Text style={[styles.boardCountMeta, { color: colors.muted }]}>
              {hasActiveFilters
                ? t('{shown} из {total}', {
                    shown: filteredCards.length,
                    total: allCards.length,
                  })
                : `${allCards.length} ${allCards.length === 1 ? t('задача') : allCards.length >= 2 && allCards.length <= 4 ? t('задачи') : t('задач')}`}
            </Text>
          </View>

          <View style={styles.toolbarRight}>
            {/* Group 1: Search & Filter */}
            <View style={styles.toolbarGroup}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}>
                <AppIcon name="search" size="xs" color={colors.muted} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={t('Поиск…')}
                  placeholderTextColor={colors.muted}
                  style={[styles.searchInput, { color: colors.text }]}
                />
                {search.length > 0 ? (
                  <RipplePressable onPress={() => setSearch('')} style={styles.clearBtn}>
                    <AppIcon name="close" size="xs" color={colors.muted} />
                  </RipplePressable>
                ) : null}
              </View>
            </View>

            <View style={[styles.toolbarDivider, { backgroundColor: colors.line }]} />

            {/* Group 2: History */}
            <UndoRedoButtons
              canUndo={historyMeta.canUndo}
              canRedo={historyMeta.canRedo}
              colors={colors}
              onUndo={() => {
                handleUndoBoard();
              }}
              onRedo={() => {
                handleRedoBoard();
              }}
            />

            <View style={[styles.toolbarDivider, { backgroundColor: colors.line }]} />

            {/* Group 3: Add Column */}
            <RipplePressable
              onPress={() => setColumnDialog({ open: true, mode: 'create', column: null })}
              style={StyleSheet.flatten([
                styles.addColBtn,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ])}>
              <AppIcon name="plus" size="xs" color={colors.muted} />
              <Text style={[styles.addColLabel, { color: colors.text }]}>{t('Колонка')}</Text>
            </RipplePressable>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.mobileHeaderBlock,
            {
              borderBottomColor: boardAccent
                ? hexWithAlpha(boardAccent, colors.isDark ? 0.3 : 0.25)
                : colors.line,
            },
          ]}>
          <View style={styles.mobileTopRow}>
            {mobileSearchOpen ? (
              <MobileSearchBar
                value={search}
                onChangeText={handleMobileSearchChange}
                onCancel={() => {
                  setSearch('');
                  setMobileSearchOpen(false);
                }}
                placeholder={t('Поиск карточек…')}
                colors={colors}
                matchCount={filteredCards.length}
              />
            ) : (
              <>
                <View style={styles.toolbarLeft}>
                  <View ref={boardMenuBtnRef} collapsable={false}>
                    <RipplePressable
                      accessibilityLabel={t('Выбрать или настроить доску')}
                      onPress={() => {
                        if (boardMenuOpen) {
                          setBoardMenuOpen(false);
                          return;
                        }
                        measureAnchor(boardMenuBtnRef.current, (rect) => {
                          setBoardMenuAnchor(rect);
                          setBoardMenuOpen(true);
                        });
                      }}
                      style={StyleSheet.flatten([
                        styles.mobileBoardTrigger,
                        {
                          backgroundColor: boardMenuOpen ? colors.surfaceActive : 'transparent',
                        },
                      ])}>
                      <AppIcon
                        name={boardData.board.icon}
                        size="sm"
                        color={boardAccent ?? colors.muted}
                      />
                      <Text
                        style={[styles.mobileBoardTitle, { color: colors.text }]}
                        numberOfLines={1}>
                        {tStored(boardData.board.title)}
                      </Text>
                      <AppIcon name="chevronDown" size="xs" color={colors.muted} />
                    </RipplePressable>
                  </View>

                  <View style={[styles.mobileTotalBadge, { backgroundColor: colors.surfaceSubtle }]}>
                    <Text style={[styles.mobileTotalBadgeText, { color: colors.muted }]}>
                      {hasActiveFilters
                        ? `${filteredCards.length}/${allCards.length}`
                        : allCards.length}
                    </Text>
                  </View>
                </View>

                <View style={styles.mobileToolbarRight}>
                  {historyMeta.canUndo || historyMeta.canRedo ? (
                    <UndoRedoButtons
                      compact
                      canUndo={historyMeta.canUndo}
                      canRedo={historyMeta.canRedo}
                      colors={colors}
                      onUndo={() => {
                        handleUndoBoard();
                      }}
                      onRedo={() => {
                        handleRedoBoard();
                      }}
                    />
                  ) : null}

                  <RipplePressable
                    accessibilityLabel={t('Поиск карточек')}
                    onPress={() => setMobileSearchOpen(true)}
                    style={StyleSheet.flatten([
                      styles.mobileIconBtn,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: 'transparent',
                      },
                    ])}>
                    <AppIcon name="search" size="sm" color={colors.muted} />
                  </RipplePressable>

                  <RipplePressable
                    accessibilityLabel={t('Создать карточку')}
                    onPress={() =>
                      setCreateCardModal({
                        open: true,
                        columnId: columns[activeColumnIndex]?.id ?? columns[0]?.id ?? null,
                      })
                    }
                    style={StyleSheet.flatten([
                      styles.mobileAddCardBtn,
                      { backgroundColor: colors.accent },
                    ])}>
                    <AppIcon name="plus" size="sm" color={colors.accentText} />
                  </RipplePressable>
                </View>
              </>
            )}
          </View>

          {/* Mobile Underline Column Tabs + Columns Manager Button */}
          <View style={styles.mobileTabsBar}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.mobileTabsScroll}
              contentContainerStyle={styles.mobileTabsRow}>
              {columns.map((column, index) => {
                const active = index === activeColumnIndex;
                const count = filteredCards.filter((card) => card.columnId === column.id).length;
                const dimmed = hasActiveFilters && count === 0 && !active;
                return (
                  <Pressable
                    key={column.id}
                    onPress={() => jumpToMobileColumn(index)}
                    style={[
                      styles.mobileColTab,
                      dimmed ? styles.mobileColTabDimmed : null,
                    ]}>
                    <View style={styles.mobileColTabInner}>
                      <View style={[styles.colAccentDot, { backgroundColor: column.accent }]} />
                      <Text
                        style={[
                          styles.mobileColTabTitle,
                          { color: active ? colors.text : colors.muted },
                          active ? styles.mobileColTabTitleActive : null,
                        ]}>
                        {tStored(column.title)}
                      </Text>
                      <View
                        style={[
                          styles.mobileColCountPill,
                          {
                            backgroundColor: active ? colors.surfaceActive : colors.surfaceSubtle,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.mobileColTabCount,
                            {
                              color:
                                active || (hasActiveFilters && count > 0)
                                  ? colors.text
                                  : colors.muted,
                            },
                          ]}>
                          {count}
                        </Text>
                      </View>
                    </View>
                    <View
                      style={[
                        styles.mobileColTabIndicator,
                        { backgroundColor: active ? column.accent : 'transparent' },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </ScrollView>

            <RipplePressable
              accessibilityLabel={t('Управлять порядком и списком колонок')}
              onPress={() => setColumnsManagerOpen(true)}
              style={StyleSheet.flatten([
                styles.mobileManageColsBtn,
                { backgroundColor: colors.surfaceSubtle },
              ])}>
              <AppIcon name="reorder" size={13} color={colors.muted} />
            </RipplePressable>
          </View>
        </View>
      )}

      {/* Columns Area */}
      <View style={styles.boardBody}>
        {isDesktop ? (
          useDesktopHorizontalScroll ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.desktopScrollRow}>
              {renderedColumns}
            </ScrollView>
          ) : (
            <View style={styles.desktopRow}>{renderedColumns}</View>
          )
        ) : (
          <GestureScrollView
            ref={mobilePagerRef}
            horizontal
            nestedScrollEnabled
            directionalLockEnabled
            decelerationRate="fast"
            snapToInterval={mobileSnapInterval}
            snapToAlignment="start"
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleMobilePagerScroll}
            onScrollEndDrag={handleMobilePagerScroll}
            style={styles.mobilePager}
            contentContainerStyle={styles.mobilePagerRow}
            onLayout={(event) => {
              const nextHeight = event.nativeEvent.layout.height;
              setTrackHeight((current) => (current === nextHeight ? current : nextHeight));
            }}>
            {renderedColumns}
          </GestureScrollView>
        )}
      </View>

      {/* Bottom Color Legend & Filter Bar (KanbanFlow-style) */}
      {boardColors.length > 0 ? (
        <View style={styles.colorLegendWrap}>
          {isDesktop ? (
            <View
              style={[
                styles.colorLegendBarDesktop,
                { borderColor: colors.line, backgroundColor: colors.surface },
              ]}>
              {boardColors.map((item, idx) => {
                const selected = activeColorFilterId === item.id;
                const dimmed = activeColorFilterId !== 'all' && !selected;
                const count = allCards.filter((card) => card.colorId === item.id).length;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={t('Фильтр по цвету: {name}', { name: getBoardColorDisplayName(item) })}
                    onPress={() => handleToggleColorFilter(item.id)}
                    style={({ hovered }: { hovered?: boolean }) => [
                      styles.colorLegendSegmentDesktop,
                      {
                        backgroundColor: hexWithAlpha(
                          item.color,
                          selected ? 0.34 : hovered ? 0.24 : dimmed ? 0.08 : 0.17,
                        ),
                        borderTopColor: item.color,
                        borderLeftColor: idx > 0 ? colors.line : 'transparent',
                        borderLeftWidth: idx > 0 ? StyleSheet.hairlineWidth : 0,
                        opacity: dimmed ? 0.65 : 1,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.colorLegendText,
                        { color: colors.text },
                        selected ? styles.colorLegendTextActive : null,
                      ]}
                      numberOfLines={1}>
                      {getBoardColorDisplayName(item)}
                    </Text>
                    <Text style={[styles.colorLegendCount, { color: colors.muted }]}>{count}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.colorLegendScrollMobile}
              contentContainerStyle={styles.colorLegendRowMobile}>
              {boardColors.map((item) => {
                const selected = activeColorFilterId === item.id;
                const dimmed = activeColorFilterId !== 'all' && !selected;
                const count = allCards.filter((card) => card.colorId === item.id).length;
                return (
                  <RipplePressable
                    key={item.id}
                    accessibilityLabel={t('Фильтр: {name}', { name: getBoardColorDisplayName(item) })}
                    onPress={() => handleToggleColorFilter(item.id)}
                    style={StyleSheet.flatten([
                      styles.colorLegendPillMobile,
                      {
                        backgroundColor: hexWithAlpha(
                          item.color,
                          selected ? 0.32 : dimmed ? 0.09 : 0.18,
                        ),
                        borderColor: selected ? item.color : hexWithAlpha(item.color, 0.35),
                        opacity: dimmed ? 0.65 : 1,
                      },
                    ])}>
                    <Text
                      style={[
                        styles.colorLegendText,
                        { color: colors.text },
                        selected ? styles.colorLegendTextActive : null,
                      ]}
                      numberOfLines={1}>
                      {getBoardColorDisplayName(item)}
                    </Text>
                    <Text style={[styles.colorLegendCount, { color: colors.muted }]}>{count}</Text>
                  </RipplePressable>
                );
              })}
            </ScrollView>
          )}

          {activeColorFilterId !== 'all' ? (
            <RipplePressable
              accessibilityLabel={t('Сбросить фильтр по цвету')}
              onPress={() => setColorFilter('all')}
              style={StyleSheet.flatten([
                styles.colorLegendActionBtn,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ])}>
              <AppIcon name="close" size={12} color={colors.muted} />
              {isDesktop ? (
                <Text style={[styles.colorLegendActionText, { color: colors.muted }]}>{t('Все')}</Text>
              ) : null}
            </RipplePressable>
          ) : null}

          <RipplePressable
            accessibilityLabel={t('Настроить цвета доски')}
            onPress={() => setBoardDialog({ open: true, mode: 'edit' })}
            style={StyleSheet.flatten([
              styles.colorLegendSettingsBtn,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ])}>
            <AppIcon name="edit" size={12} color={colors.muted} />
          </RipplePressable>
        </View>
      ) : (
        <View style={styles.colorLegendEmptyRow}>
          <RipplePressable
            onPress={() => setBoardDialog({ open: true, mode: 'edit' })}
            style={StyleSheet.flatten([
              styles.colorLegendSetupBtn,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ])}>
            <AppIcon name="plus" size={12} color={colors.muted} />
            <Text style={[styles.colorLegendSetupText, { color: colors.muted }]}>{t('Настроить цвета проектов')}</Text>
          </RipplePressable>
        </View>
      )}

      {/* Floating Board Switcher Popover */}
      <AnchoredPopover
        visible={boardMenuOpen}
        anchor={boardMenuAnchor}
        width={236}
        estimatedHeight={240}
        align="left"
        colors={colors}
        onClose={() => setBoardMenuOpen(false)}>
        <View style={styles.popoverBody}>
          <Text style={[styles.popoverCaption, { color: colors.muted }]}>{t('Доски')}</Text>
          <View style={styles.popoverList}>
            {boards.map((board) => {
              const active = board.id === activeBoardId;
              const bAccent = board.accentColor ?? null;
              return (
                <Pressable
                  key={board.id}
                  onPress={() => {
                    setBoardMenuOpen(false);
                    selectBoard(board.id);
                  }}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.popoverRow,
                    active
                      ? {
                          backgroundColor: bAccent
                            ? hexWithAlpha(bAccent, colors.isDark ? 0.16 : 0.12)
                            : colors.surfaceActive,
                        }
                      : hovered
                        ? { backgroundColor: colors.surfaceSubtle }
                        : null,
                  ]}>
                  <AppIcon
                    name={board.icon}
                    size="xs"
                    color={bAccent ?? (active ? colors.text : colors.muted)}
                  />
                  <Text
                    style={[styles.popoverLabel, { color: colors.text }]}
                    numberOfLines={1}>
                    {tStored(board.title)}
                  </Text>
                  {active ? (
                    <AppIcon name="check" size="xs" color={bAccent ?? colors.text} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.popoverDivider, { backgroundColor: colors.line }]} />

          <View style={styles.popoverList}>
            <Pressable
              onPress={() => {
                setBoardMenuOpen(false);
                setBoardDialog({ open: true, mode: 'create' });
              }}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.popoverRow,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <AppIcon name="folder" size="xs" color={colors.muted} />
              <Text style={[styles.popoverLabel, { color: colors.text }]}>{t('Новая доска')}</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setBoardMenuOpen(false);
                setBoardDialog({ open: true, mode: 'edit' });
              }}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.popoverRow,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <AppIcon name="edit" size="xs" color={colors.muted} />
              <Text style={[styles.popoverLabel, { color: colors.text }]}>{t('Цвета и настройки доски')}</Text>
            </Pressable>

            {!isDesktop ? (
              <Pressable
                onPress={() => {
                  setBoardMenuOpen(false);
                  setColumnsManagerOpen(true);
                }}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.popoverRow,
                  hovered ? { backgroundColor: colors.surfaceSubtle } : null,
                ]}>
                <AppIcon name="sidebar" size="xs" color={colors.muted} />
                <Text style={[styles.popoverLabel, { color: colors.text }]}>{t('Колонки и порядок')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </AnchoredPopover>

      {/* Modals */}
      <CreateCardModal
        visible={createCardModal.open}
        columns={columns}
        boardColors={boardColors}
        initialColumnId={createCardModal.columnId}
        initialColorId={activeColorFilterId === 'all' ? null : activeColorFilterId}
        onClose={() => setCreateCardModal((prev) => ({ ...prev, open: false }))}
        onCreate={handleCreateDetailedCard}
      />

      <CardDetailModal
        card={selectedCard}
        columns={columns}
        boardColors={boardColors}
        cardIndex={selectedCardIndex}
        columnCardCount={selectedCardColumnCards.length}
        onClose={() => setSelectedCardId(null)}
        onSave={handleSaveCard}
        onMoveColumn={handleMoveCardToColumn}
        onReorder={handleReorderCard}
        onDelete={handleDeleteCard}
        onAddSubtask={handleAddSubtask}
        onToggleSubtask={handleToggleSubtask}
        onDeleteSubtask={handleDeleteSubtask}
        onReorderSubtasks={handleReorderSubtasks}
      />

      <BoardDialog
        visible={boardDialog.open}
        mode={boardDialog.mode}
        initialTitle={boardDialog.mode === 'edit' ? boardData.board.title : ''}
        initialIcon={boardDialog.mode === 'edit' ? boardData.board.icon : 'kanban'}
        initialAccentColor={boardDialog.mode === 'edit' ? (boardData.board.accentColor ?? null) : null}
        initialColors={boardDialog.mode === 'edit' ? boardColors : []}
        canDelete={boards.length > 1}
        onClose={() => setBoardDialog((prev) => ({ ...prev, open: false }))}
        onSubmit={handleBoardSubmit}
        onDelete={handleBoardDelete}
      />

      <ColumnDialog
        visible={columnDialog.open}
        mode={columnDialog.mode}
        initialTitle={columnDialog.column?.title ?? ''}
        initialAccent={
          columnDialog.column?.accent ?? COLUMN_ACCENTS[columns.length % COLUMN_ACCENTS.length]
        }
        canDelete={columns.length > 1}
        onClose={() => setColumnDialog((prev) => ({ ...prev, open: false }))}
        onSubmit={handleColumnSubmit}
        onDelete={handleColumnDelete}
      />

      <ColumnsManagerDialog
        visible={columnsManagerOpen}
        columns={columns}
        cardCountByColumn={columns.reduce<Record<string, number>>((acc, col) => {
          acc[col.id] = allCards.filter((card) => card.columnId === col.id).length;
          return acc;
        }, {})}
        onClose={() => setColumnsManagerOpen(false)}
        onMoveColumn={handleMoveColumnStep}
        onEditColumn={(col) => setColumnDialog({ open: true, mode: 'edit', column: col })}
        onCreateColumn={() => setColumnDialog({ open: true, mode: 'create', column: null })}
      />

      <DragTrashZone
        visible={
          draggingCardId !== null || (draggingColumnId !== null && columns.length > 1)
        }
        label={draggingColumnId ? t('Удалить колонку') : t('Удалить карточку')}
        colors={colors}
        onDropDelete={async (event) => {
          if (draggingColumnId && columns.length > 1 && activeBoardId) {
            const colId =
              event.dataTransfer?.getData('text/sotaq-kanban-column') || draggingColumnId;
            setDraggingColumnId(null);
            setColumnDropTarget(null);
            pushBoardHistory(t('Удаление колонки'));
            await deleteColumn(db, colId);
            setActiveColumnIndex((prev) => Math.max(0, Math.min(prev, columns.length - 2)));
            await refreshBoard(activeBoardId);
            return;
          }
          if (draggingCardId) {
            const cardId =
              event.dataTransfer?.getData('text/sotaq-kanban-card') ||
              event.dataTransfer?.getData('text/plain') ||
              draggingCardId;
            setDraggingCardId(null);
            setCardDropTarget(null);
            await handleDeleteCard(cardId);
          }
        }}
      />


    </View>
    </FadeIn>
  );
}

function KanbanColumnView({
  column,
  allColumns,
  boardColors,
  columnIndex,
  totalColumns,
  cards,
  totalCardCount,
  hasActiveFilters,
  colors,
  width,
  height,
  isDesktop,
  draggingCardId,
  draggingColumnId,
  cardDropTarget,
  columnDropIndicator,
  onQuickAddCard,
  onOpenCreateModal,
  onOpenCard,
  onMoveCardStep,
  onMoveCardToColumn,
  onReorderCard,
  onQuickUpdateCard,
  onDeleteCard,
  onEditColumn,
  onCardDragStart,
  onCardDragEnd,
  onCardDragOver,
  onColumnCardDragOverEnd,
  onColumnDragLeave,
  onDropCardAt,
  onColumnDragStart,
  onColumnDragEnd,
  onColumnDragOver,
  onDropColumn,
}: {
  column: KanbanColumnRecord;
  allColumns: KanbanColumnRecord[];
  boardColors: KanbanBoardColorRecord[];
  columnIndex: number;
  totalColumns: number;
  cards: KanbanCardRecord[];
  totalCardCount: number;
  hasActiveFilters: boolean;
  colors: ThemeColors;
  width: number | undefined;
  height: number | undefined;
  isDesktop: boolean;
  draggingCardId: string | null;
  draggingColumnId: string | null;
  cardDropTarget: CardDropTarget | null;
  columnDropIndicator: 'before' | 'after' | null;
  onQuickAddCard: (columnId: string, title: string) => Promise<void>;
  onOpenCreateModal: () => void;
  onOpenCard: (cardId: string) => void;
  onMoveCardStep: (cardId: string, direction: -1 | 1) => void;
  onMoveCardToColumn: (cardId: string, targetColumnId: string) => void;
  onReorderCard: (cardId: string, direction: -1 | 1) => void;
  onQuickUpdateCard: (
    cardId: string,
    patch: { colorId?: string | null },
  ) => void;
  onDeleteCard: (cardId: string) => void;
  onEditColumn: () => void;
  onCardDragStart: (cardId: string) => void;
  onCardDragEnd: () => void;
  onCardDragOver: (cardId: string, position: CardDropPosition) => void;
  onColumnCardDragOverEnd: () => void;
  onColumnDragLeave: () => void;
  onDropCardAt: (
    draggedId: string,
    targetCardId: string | null,
    position: CardDropPosition | 'end',
  ) => void;
  onColumnDragStart: () => void;
  onColumnDragEnd: () => void;
  onColumnDragOver: (position: 'before' | 'after') => void;
  onDropColumn: (draggedColId: string, position: 'before' | 'after') => void;
}) {
  useLocale();

  const [draft, setDraft] = useState('');

  async function submitQuickAdd() {
    const trimmed = draft.trim();
    if (!trimmed) {
      return;
    }
    setDraft('');
    await onQuickAddCard(column.id, trimmed);
  }

  const isCardDropHere = cardDropTarget !== null;
  const isEndDropHere = cardDropTarget?.cardId === null && cardDropTarget.position === 'end';
  const isDraggingSelfColumn = draggingColumnId === column.id;

  function resolveColumnSide(event: WebDomDragEvent): 'before' | 'after' {
    const target = event.currentTarget as HTMLElement | null;
    const rect = target?.getBoundingClientRect?.();
    if (!rect || rect.width <= 0) {
      return 'after';
    }
    return event.clientX - rect.left < rect.width * 0.5 ? 'before' : 'after';
  }

  return (
    <WebDragBox
      onDragOver={(event) => {
        if (draggingColumnId && draggingColumnId !== column.id) {
          event.preventDefault();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
          onColumnDragOver(resolveColumnSide(event));
          return;
        }
        if (draggingCardId) {
          event.preventDefault();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
          onColumnCardDragOverEnd();
        }
      }}
      onDragLeave={() => {
        onColumnDragLeave();
      }}
      onDrop={(event) => {
        if (draggingColumnId) {
          event.preventDefault();
          const draggedCol =
            event.dataTransfer?.getData('text/sotaq-kanban-column') || draggingColumnId;
          if (draggedCol && draggedCol !== column.id) {
            onDropColumn(draggedCol, columnDropIndicator ?? resolveColumnSide(event));
          } else {
            onColumnDragEnd();
          }
          return;
        }
        if (draggingCardId) {
          event.preventDefault();
          const droppedId =
            event.dataTransfer?.getData('text/sotaq-kanban-card') ||
            event.dataTransfer?.getData('text/plain') ||
            draggingCardId;
          if (droppedId) {
            onDropCardAt(
              droppedId,
              cardDropTarget?.cardId ?? null,
              cardDropTarget?.position ?? 'end',
            );
          } else {
            onCardDragEnd();
          }
        }
      }}
      style={[
        styles.columnWrap,
        width === undefined ? styles.columnFlex : styles.columnFixed,
        { width, height },
        isDraggingSelfColumn ? styles.columnDragging : null,
      ]}>
      {columnDropIndicator === 'before' ? (
        <View pointerEvents="none" style={[styles.colDropBar, styles.colDropBarLeft]} />
      ) : null}

      <View
        style={[
          styles.column,
          !isDesktop ? styles.columnMobile : null,
          {
            backgroundColor: colors.surface,
            borderColor: isCardDropHere ? DROP_BLUE : colors.line,
          },
          isCardDropHere ? styles.columnDropActive : null,
        ]}>
        {isDesktop ? (
          <View style={styles.columnHeader}>
            <WebDragBox
              draggable={Platform.OS === 'web'}
              onDragStart={(event) => {
                event.stopPropagation();
                if (event.dataTransfer) {
                  event.dataTransfer.setData('text/sotaq-kanban-column', column.id);
                  event.dataTransfer.effectAllowed = 'move';
                }
                onColumnDragStart();
              }}
              onDragEnd={() => {
                onColumnDragEnd();
              }}
              style={[
                styles.columnTitleRow,
                Platform.OS === 'web' ? styles.columnDragHandle : null,
              ]}>
              {Platform.OS === 'web' ? (
                <AppIcon name="grip" size="xs" color={colors.muted} />
              ) : null}
              <View style={[styles.colAccentDot, { backgroundColor: column.accent }]} />
              <Text style={[styles.columnTitle, { color: colors.text }]} numberOfLines={1}>
                {tStored(column.title)}
              </Text>
              <View style={[styles.countPill, { backgroundColor: colors.surfaceSubtle }]}>
                <Text style={[styles.countText, { color: colors.muted }]}>
                  {hasActiveFilters ? `${cards.length}/${totalCardCount}` : cards.length}
                </Text>
              </View>
            </WebDragBox>

            <View style={styles.colHeaderActions}>
              <RipplePressable
                accessibilityLabel={t('Создать карточку в «{title}»', { title: tStored(column.title) })}
                hitSlop={4}
                onPress={onOpenCreateModal}
                style={styles.colMenuBtn}>
                <AppIcon name="plus" size="sm" color={colors.muted} />
              </RipplePressable>
              <RipplePressable
                accessibilityLabel={t('Настроить колонку «{title}»', { title: tStored(column.title) })}
                hitSlop={4}
                onPress={onEditColumn}
                style={styles.colMenuBtn}>
                <AppIcon name="more" size="sm" color={colors.muted} />
              </RipplePressable>
            </View>
          </View>
        ) : null}

        <ScrollView
          nestedScrollEnabled
          style={styles.cardList}
          contentContainerStyle={styles.cardListContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {cards.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                isEndDropHere
                  ? [
                      styles.emptyDropActive,
                      { borderColor: DROP_BLUE, backgroundColor: 'rgba(35, 131, 226, 0.08)' },
                    ]
                  : null,
              ]}>
              <Text style={[styles.emptyText, { color: isEndDropHere ? colors.text : colors.muted }]}>
                {isEndDropHere
                  ? t('Отпустите карточку сюда')
                  : hasActiveFilters
                    ? t('Нет совпадений')
                    : t('Пока пусто')}
              </Text>
            </View>
          ) : (
            <>
              {column.isDoneColumn ? (
                (() => {
                  const sortedDone = [...cards].sort((a, b) =>
                    (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt),
                  );
                  const groups: { dateKey: string; label: string; items: KanbanCardRecord[] }[] = [];
                  const byDate = new Map<string, KanbanCardRecord[]>();
                  for (const card of sortedDone) {
                    const dk = getCompletedDateKey(card.completedAt, card.updatedAt);
                    const list = byDate.get(dk);
                    if (list) {
                      list.push(card);
                    } else {
                      const next = [card];
                      byDate.set(dk, next);
                      groups.push({
                        dateKey: dk,
                        label: formatDoneGroupHeading(dk),
                        items: next,
                      });
                    }
                  }
                  return groups.map((group, groupIdx) => (
                    <View
                      key={group.dateKey}
                      style={[
                        styles.doneDateGroup,
                        groupIdx > 0 ? styles.doneDateGroupSpaced : null,
                      ]}>
                      <View
                        style={[
                          styles.doneDateHeader,
                          { borderBottomColor: colors.line },
                        ]}>
                        <Text style={[styles.doneDateLabel, { color: colors.text }]}>
                          {group.label}
                        </Text>
                      </View>
                      <View style={styles.doneDateCards}>
                        {group.items.map((card) => (
                          <KanbanCardItem
                            key={card.id}
                            card={card}
                            columns={allColumns}
                            boardColors={boardColors}
                            colors={colors}
                            isDesktop={isDesktop}
                            isDoneColumn
                            canMoveLeft={columnIndex > 0}
                            canMoveRight={columnIndex < totalColumns - 1}
                            canMoveUp={false}
                            canMoveDown={false}
                            isDragging={draggingCardId === card.id}
                            isCardDragActive={draggingCardId !== null}
                            dropIndicator={
                              cardDropTarget?.cardId === card.id && cardDropTarget.position !== 'end'
                                ? cardDropTarget.position
                                : null
                            }
                            onPress={() => onOpenCard(card.id)}
                            onMoveColumnStep={(direction) => onMoveCardStep(card.id, direction)}
                            onMoveToColumn={(colId) => onMoveCardToColumn(card.id, colId)}
                            onReorderStep={(direction) => onReorderCard(card.id, direction)}
                            onQuickUpdate={(patch) => onQuickUpdateCard(card.id, patch)}
                            onDelete={() => onDeleteCard(card.id)}
                            onDragStart={onCardDragStart}
                            onDragEnd={onCardDragEnd}
                            onDragOverCard={onCardDragOver}
                            onDropOnCard={(draggedId, targetId, position) =>
                              onDropCardAt(draggedId, targetId, position)
                            }
                          />
                        ))}
                      </View>
                    </View>
                  ));
                })()
              ) : (
                cards.map((card, cardIdx) => (
                  <KanbanCardItem
                    key={card.id}
                    card={card}
                    columns={allColumns}
                    boardColors={boardColors}
                    colors={colors}
                    isDesktop={isDesktop}
                    isDoneColumn={false}
                    canMoveLeft={columnIndex > 0}
                    canMoveRight={columnIndex < totalColumns - 1}
                    canMoveUp={!hasActiveFilters && cardIdx > 0}
                    canMoveDown={!hasActiveFilters && cardIdx < cards.length - 1}
                    isDragging={draggingCardId === card.id}
                    isCardDragActive={draggingCardId !== null}
                    dropIndicator={
                      cardDropTarget?.cardId === card.id && cardDropTarget.position !== 'end'
                        ? cardDropTarget.position
                        : null
                    }
                    onPress={() => onOpenCard(card.id)}
                    onMoveColumnStep={(direction) => onMoveCardStep(card.id, direction)}
                    onMoveToColumn={(colId) => onMoveCardToColumn(card.id, colId)}
                    onReorderStep={(direction) => onReorderCard(card.id, direction)}
                    onQuickUpdate={(patch) => onQuickUpdateCard(card.id, patch)}
                    onDelete={() => onDeleteCard(card.id)}
                    onDragStart={onCardDragStart}
                    onDragEnd={onCardDragEnd}
                    onDragOverCard={onCardDragOver}
                    onDropOnCard={(draggedId, targetId, position) =>
                      onDropCardAt(draggedId, targetId, position)
                    }
                  />
                ))
              )}

              {isEndDropHere ? (
                <View pointerEvents="none" style={styles.endDropLineWrap}>
                  <View style={styles.endDropDot} />
                  <View style={styles.endDropLine} />
                </View>
              ) : null}
            </>
          )}
        </ScrollView>

        {/* Version 1: Instant Quick-Add Bar (type + Enter or '+' right away) */}
        <View style={[styles.composer, { borderTopColor: colors.line }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={submitQuickAdd}
            placeholder={t('Быстрая карточка…')}
            placeholderTextColor={colors.muted}
            returnKeyType="done"
            style={[styles.composerInput, { color: colors.text }]}
          />
          <RipplePressable
            accessibilityLabel={t('Быстро добавить в «{title}»', { title: tStored(column.title) })}
            disabled={draft.trim().length === 0}
            onPress={submitQuickAdd}
            style={StyleSheet.flatten([
              styles.addButton,
              { backgroundColor: colors.surfaceSubtle },
              draft.trim().length === 0 ? styles.addButtonDisabled : null,
            ])}>
            <AppIcon name="plus" size="sm" color={colors.text} />
          </RipplePressable>
        </View>
      </View>

      {columnDropIndicator === 'after' ? (
        <View pointerEvents="none" style={[styles.colDropBar, styles.colDropBarRight]} />
      ) : null}
    </WebDragBox>
  );
}

const styles = StyleSheet.create({
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screen: {
    flex: 1,
    gap: 12,
  },
  screenDesktop: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 20,
  },
  screenMobile: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 10,
  },
  mobileHeaderBlock: {
    marginHorizontal: -12,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  mobileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 36,
  },
  mobileBoardTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 6,
    marginLeft: -6,
    borderRadius: 8,
    maxWidth: 200,
  },
  mobileBoardTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  mobileTotalBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  mobileTotalBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  mobileToolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  mobileIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileAddCardBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 36,
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
  },
  boardSwitcherBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 240,
  },
  boardSwitcherTitle: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  boardCountMeta: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  toolbarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolbarDivider: {
    width: 1,
    height: 18,
    opacity: 0.9,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: 176,
    height: 34,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 10,
    paddingRight: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterTriggerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterResetHit: {
    marginLeft: 2,
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  filterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  mobileActiveFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mobileActiveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  mobileActiveChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  addColBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    height: 34,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  popoverBody: {
    gap: 4,
  },
  popoverCaption: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 2,
  },
  popoverList: {
    gap: 2,
  },
  popoverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 7,
    ...(Platform.OS === 'web'
      ? ({ cursor: 'pointer', transition: 'background-color 110ms ease' } as object)
      : null),
  },
  popoverLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  popoverDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
    marginHorizontal: 4,
  },
  addColLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  mobileTabsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mobileTabsScroll: {
    flex: 1,
    flexGrow: 1,
  },
  mobileManageColsBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  mobileTabsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 16,
  },
  mobileColTab: {
    paddingTop: 4,
    gap: 7,
  },
  mobileColTabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mobileColTabDimmed: {
    opacity: 0.45,
  },
  mobileColTabTitle: {
    fontSize: 13,
    fontWeight: '500',
  },
  mobileColTabTitleActive: {
    fontWeight: '700',
  },
  mobileColCountPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  mobileColTabCount: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  mobileColTabIndicator: {
    height: 2,
    borderRadius: 1,
    width: '100%',
  },
  boardBody: {
    flex: 1,
    minHeight: 0,
  },
  desktopRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
  },
  desktopScrollRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
    paddingRight: 8,
  },
  mobilePager: {
    flex: 1,
  },
  mobilePagerRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  columnWrap: {
    position: 'relative',
  },
  columnDragging: {
    opacity: 0.4,
  },
  colDropBar: {
    position: 'absolute',
    top: 8,
    bottom: 8,
    width: 3,
    borderRadius: 2,
    backgroundColor: DROP_BLUE,
    zIndex: 25,
  },
  colDropBarLeft: {
    left: -8,
  },
  colDropBarRight: {
    right: -8,
  },
  column: {
    flex: 1,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    overflow: 'hidden',
  },
  columnMobile: {
    paddingTop: 8,
  },
  columnDropActive: {
    borderWidth: 1.5,
  },
  columnFlex: {
    flex: 1,
    minWidth: 0,
  },
  columnFixed: {
    flexGrow: 0,
    flexShrink: 0,
  },
  columnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    marginBottom: 10,
    gap: 8,
  },
  columnTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  columnDragHandle: {
    paddingVertical: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'grab', userSelect: 'none' } as object) : null),
  },
  colAccentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  columnTitle: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
  countPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  colHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  colMenuBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colMenuGlyph: {
    fontSize: 16,
  },
  cardList: {
    flex: 1,
  },
  cardListContent: {
    flexGrow: 1,
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 14,
    gap: 8,
  },
  emptyBox: {
    paddingVertical: 22,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  emptyDropActive: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '500',
  },
  endDropLineWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 6,
    marginTop: 2,
    paddingHorizontal: 2,
  },
  endDropDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: DROP_BLUE,
    marginRight: -1,
  },
  endDropLine: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: DROP_BLUE,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 10,
  },
  composerInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 7,
    paddingHorizontal: 8,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonDisabled: {
    opacity: 0.35,
  },
  colorLegendWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorLegendBarDesktop: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    height: 34,
  },
  colorLegendSegmentDesktop: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderTopWidth: 3,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          userSelect: 'none',
          transition: 'background-color 120ms ease, opacity 120ms ease',
        } as object)
      : null),
  },
  colorLegendScrollMobile: {
    flex: 1,
    flexGrow: 1,
  },
  colorLegendRowMobile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 4,
  },
  colorLegendPillMobile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  colorLegendText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  colorLegendTextActive: {
    fontWeight: '700',
  },
  colorLegendCount: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  colorLegendActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  colorLegendActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  colorLegendSettingsBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorLegendEmptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  colorLegendSetupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    height: 30,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  colorLegendSetupText: {
    fontSize: 12,
    fontWeight: '600',
  },
  doneDateGroup: {
    gap: 6,
  },
  doneDateGroupSpaced: {
    marginTop: 10,
  },
  doneDateHeader: {
    paddingBottom: 5,
    paddingHorizontal: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  doneDateLabel: {
    fontSize: 12,
    fontWeight: '700',
    opacity: 0.82,
  },
  doneDateCards: {
    gap: 6,
  },
});
