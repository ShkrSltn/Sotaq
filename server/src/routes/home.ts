import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';

import { db } from '../db/index.js';
import {
  habitLogs,
  habits,
  kanbanBoardColors,
  kanbanBoards,
  kanbanCards,
  kanbanColumns,
  languages,
  notePages,
  todoLists,
  todos,
  vocabWords,
} from '../db/schema.js';
import { type AppEnv, requireAuth } from '../middleware/auth.js';

const homeRouter = new Hono<AppEnv>();
homeRouter.use('*', requireAuth);

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

homeRouter.get('/', async (c) => {
  const user = c.get('user');
  const today = c.req.query('todayKey') || getTodayKey();
  const canTodos = c.req.query('todos') !== '0';
  const canKanban = c.req.query('kanban') !== '0';
  const canHabits = c.req.query('habits') !== '0';
  const canNotes = c.req.query('notes') !== '0';
  const canLanguage = c.req.query('language') !== '0';

  const planItems: Record<string, unknown>[] = [];
  const completedTodayItems: Record<string, unknown>[] = [];
  let overdueCount = 0;
  let todayCompletedTasks = 0;
  let todayTotalTasks = 0;
  let defaultTodoListId: string | null = null;

  if (canTodos) {
    const [lists, todoRows] = await Promise.all([
      db
        .select()
        .from(todoLists)
        .where(eq(todoLists.userId, user.id))
        .orderBy(asc(todoLists.position)),
      db
        .select()
        .from(todos)
        .where(eq(todos.userId, user.id))
        .orderBy(asc(todos.position), asc(todos.createdAt)),
    ]);

    defaultTodoListId = lists[0]?.id ?? null;
    const listMap = new Map(lists.map((l) => [l.id, l.title]));

    for (const t of todoRows) {
      const isDueTodayOrPast = Boolean(t.dueDate && t.dueDate <= today);
      if (!isDueTodayOrPast) continue;

      todayTotalTasks += 1;
      const isOverdue = !t.isDone && Boolean(t.dueDate && t.dueDate < today);
      if (isOverdue) overdueCount += 1;

      const item = {
        key: `todo:${t.id}`,
        id: t.id,
        kind: 'todo',
        title: t.title,
        isDone: t.isDone,
        dueDate: t.dueDate,
        isOverdue,
        metaLabel: t.listId ? (listMap.get(t.listId) ?? null) : null,
        accentColor: null,
      };

      if (t.isDone) {
        todayCompletedTasks += 1;
        completedTodayItems.push(item);
      } else {
        planItems.push(item);
      }
    }
  }

  if (canKanban) {
    const boards = await db
      .select()
      .from(kanbanBoards)
      .where(eq(kanbanBoards.userId, user.id));
    if (boards.length > 0) {
      const boardIds = boards.map((b) => b.id);
      const [cols, colors, cards] = await Promise.all([
        db.select().from(kanbanColumns).where(inArray(kanbanColumns.boardId, boardIds)),
        db.select().from(kanbanBoardColors).where(inArray(kanbanBoardColors.boardId, boardIds)),
        db.select().from(kanbanCards).where(inArray(kanbanCards.boardId, boardIds)),
      ]);
      const colMap = new Map(cols.map((col) => [col.id, col]));
      const colorMap = new Map(colors.map((cl) => [cl.id, cl]));

      for (const card of cards) {
        if (!card.dueDate || card.dueDate > today) continue;
        const col = colMap.get(card.columnId);
        const isDone = col?.isDoneColumn ?? false;
        const proj = card.colorId ? colorMap.get(card.colorId) : undefined;
        const isOverdue = !isDone && card.dueDate < today;
        todayTotalTasks += 1;
        if (isOverdue) overdueCount += 1;

        const item = {
          key: `kanban:${card.id}`,
          id: card.id,
          kind: 'kanban',
          title: card.title,
          isDone,
          dueDate: card.dueDate,
          isOverdue,
          metaLabel: proj?.name || col?.title || null,
          accentColor: proj?.color ?? null,
        };
        if (isDone) {
          todayCompletedTasks += 1;
          completedTodayItems.push(item);
        } else {
          planItems.push(item);
        }
      }
    }
  }

  let habitsOut: Record<string, unknown>[] = [];
  if (canHabits) {
    const [habitRows, logRows] = await Promise.all([
      db
        .select()
        .from(habits)
        .where(and(eq(habits.userId, user.id), eq(habits.archived, false)))
        .orderBy(asc(habits.position)),
      db.select().from(habitLogs).where(eq(habitLogs.userId, user.id)),
    ]);

    const datesByHabit = new Map<string, Set<string>>();
    for (const log of logRows) {
      const set = datesByHabit.get(log.habitId) ?? new Set<string>();
      set.add(log.dateKey);
      datesByHabit.set(log.habitId, set);
    }

    habitsOut = habitRows.map((h) => {
      const set = datesByHabit.get(h.id) ?? new Set<string>();
      return {
        id: h.id,
        title: h.title,
        color: h.color,
        icon: h.icon,
        doneToday: set.has(today),
        completedDates: Array.from(set),
      };
    });
  }

  let recentNotes: Record<string, unknown>[] = [];
  if (canNotes) {
    const pages = await db
      .select()
      .from(notePages)
      .where(eq(notePages.userId, user.id))
      .orderBy(desc(notePages.updatedAt))
      .limit(5);
    recentNotes = pages.map((p) => ({
      id: p.id,
      title: p.title,
      icon: p.icon,
      isFavorite: p.isFavorite,
      updatedAt: p.updatedAt,
    }));
  }

  let languageSummary: Record<string, unknown> | null = null;
  if (canLanguage) {
    const langs = await db
      .select()
      .from(languages)
      .where(eq(languages.userId, user.id))
      .orderBy(desc(languages.isDefault), asc(languages.position));
    const activeLang = langs[0];
    if (activeLang) {
      const words = await db
        .select()
        .from(vocabWords)
        .where(and(eq(vocabWords.userId, user.id), eq(vocabWords.languageId, activeLang.id)));
      const nowIsoStr = new Date().toISOString();
      const knownCount = words.filter((w) => w.status === 'known').length;
      const dueReviewCount = words.filter(
        (w) => w.status !== 'known' || (w.nextReviewAt && w.nextReviewAt <= nowIsoStr),
      ).length;

      languageSummary = {
        languageId: activeLang.id,
        languageName: activeLang.name,
        totalWords: words.length,
        knownCount,
        dueReviewCount,
      };
    }
  }

  return c.json({
    planItems,
    completedTodayItems,
    overdueCount,
    todayCompletedTasks,
    todayTotalTasks,
    defaultTodoListId,
    habits: habitsOut,
    recentNotes,
    languageSummary,
  });
});

export { homeRouter };
