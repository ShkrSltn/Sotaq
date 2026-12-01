import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';

import { db } from '../db/index.js';
import {
  analyzedSentences,
  calendarEvents,
  habitLogs,
  habits,
  kanbanBoardColors,
  kanbanBoards,
  kanbanCards,
  kanbanColumns,
  languages,
  notePages,
  roadmapNodes,
  roadmaps,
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

function addDaysToKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

homeRouter.get('/', async (c) => {
  const user = c.get('user');
  const today = c.req.query('todayKey') || getTodayKey();
  const weekEnd = addDaysToKey(today, 7);

  const canTodos = c.req.query('todos') !== '0';
  const canKanban = c.req.query('kanban') !== '0';
  const canHabits = c.req.query('habits') !== '0';
  const canNotes = c.req.query('notes') !== '0';
  const canLanguage = c.req.query('language') !== '0';
  const canCalendar = c.req.query('calendar') !== '0';
  const canRoadmap = c.req.query('roadmap') !== '0';

  const planItems: Record<string, unknown>[] = [];
  const completedTodayItems: Record<string, unknown>[] = [];
  let overdueCount = 0;
  let todayCompletedTasks = 0;
  let todayTotalTasks = 0;
  let defaultTodoListId: string | null = null;

  let totalActiveTodos = 0;
  let nextTodoItem: { id: string; title: string } | null = null;

  let calendarTodayCount = 0;
  let calendarUpcomingWeekCount = 0;
  let calendarNextTitle: string | null = null;

  if (canTodos || canCalendar) {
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
      if (!t.isDone) {
        totalActiveTodos += 1;
        if (!nextTodoItem) {
          nextTodoItem = { id: t.id, title: t.title };
        }
      }

      if (t.dueDate && !t.isDone) {
        if (t.dueDate <= today) {
          calendarTodayCount += 1;
          if (!calendarNextTitle) calendarNextTitle = t.title;
        } else if (t.dueDate <= weekEnd) {
          calendarUpcomingWeekCount += 1;
          if (!calendarNextTitle) calendarNextTitle = t.title;
        }
      }

      if (!canTodos) continue;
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
        // Prefer a due-today todo as the quick next todo
        nextTodoItem = { id: t.id, title: t.title };
      }
    }
  }

  let kanbanSummary: {
    boardCount: number;
    activeBoardName: string | null;
    activeCardsCount: number;
    dueTodayCount: number;
  } | null = null;

  if (canKanban || canCalendar) {
    const boards = await db
      .select()
      .from(kanbanBoards)
      .where(eq(kanbanBoards.userId, user.id))
      .orderBy(asc(kanbanBoards.position), asc(kanbanBoards.createdAt));

    if (boards.length > 0) {
      const boardIds = boards.map((b) => b.id);
      const [cols, colors, cards] = await Promise.all([
        db.select().from(kanbanColumns).where(inArray(kanbanColumns.boardId, boardIds)),
        db.select().from(kanbanBoardColors).where(inArray(kanbanBoardColors.boardId, boardIds)),
        db.select().from(kanbanCards).where(inArray(kanbanCards.boardId, boardIds)),
      ]);
      const colMap = new Map(cols.map((col) => [col.id, col]));
      const colorMap = new Map(colors.map((cl) => [cl.id, cl]));

      let activeCardsCount = 0;
      let dueTodayCount = 0;

      for (const card of cards) {
        const col = colMap.get(card.columnId);
        const isDone = col?.isDoneColumn ?? false;
        if (!isDone) {
          activeCardsCount += 1;
        }

        if (card.dueDate && !isDone) {
          if (card.dueDate <= today) {
            dueTodayCount += 1;
            calendarTodayCount += 1;
            if (!calendarNextTitle) calendarNextTitle = card.title;
          } else if (card.dueDate <= weekEnd) {
            calendarUpcomingWeekCount += 1;
            if (!calendarNextTitle) calendarNextTitle = card.title;
          }
        }

        if (!canKanban || !card.dueDate || card.dueDate > today) continue;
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

      if (canKanban) {
        kanbanSummary = {
          boardCount: boards.length,
          activeBoardName: boards[0]?.title ?? null,
          activeCardsCount,
          dueTodayCount,
        };
      }
    } else if (canKanban) {
      kanbanSummary = {
        boardCount: 0,
        activeBoardName: null,
        activeCardsCount: 0,
        dueTodayCount: 0,
      };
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
  let totalNotesCount = 0;
  if (canNotes) {
    const pages = await db
      .select()
      .from(notePages)
      .where(eq(notePages.userId, user.id))
      .orderBy(desc(notePages.updatedAt));
    totalNotesCount = pages.length;
    recentNotes = pages.slice(0, 5).map((p) => ({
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
      const [words, sentRows] = await Promise.all([
        db
          .select()
          .from(vocabWords)
          .where(and(eq(vocabWords.userId, user.id), eq(vocabWords.languageId, activeLang.id))),
        db
          .select({ id: analyzedSentences.id })
          .from(analyzedSentences)
          .where(
            and(
              eq(analyzedSentences.userId, user.id),
              eq(analyzedSentences.languageId, activeLang.id),
            ),
          ),
      ]);
      const nowIsoStr = new Date().toISOString();
      const knownCount = words.filter((w) => w.status === 'known').length;
      const dueReviewCount = words.filter(
        (w) => w.status !== 'known' || (w.nextReviewAt && w.nextReviewAt <= nowIsoStr),
      ).length;

      languageSummary = {
        languageId: activeLang.id,
        languageName: activeLang.name,
        languageCode: activeLang.code,
        totalWords: words.length,
        knownCount,
        dueReviewCount,
        sentenceCount: sentRows.length,
      };
    }
  }

  let roadmapSummary: {
    roadmapCount: number;
    activeTitle: string | null;
    metricLabel: string;
    progressPct: number;
    totalNodes: number;
    doneNodes: number;
    nextStepTitle: string | null;
  } | null = null;

  if (canRoadmap) {
    const maps = await db
      .select()
      .from(roadmaps)
      .where(eq(roadmaps.userId, user.id))
      .orderBy(asc(roadmaps.position), asc(roadmaps.createdAt));

    const activeMap = maps[0];
    if (activeMap) {
      const nodes = await db
        .select()
        .from(roadmapNodes)
        .where(and(eq(roadmapNodes.userId, user.id), eq(roadmapNodes.roadmapId, activeMap.id)))
        .orderBy(asc(roadmapNodes.position), asc(roadmapNodes.createdAt));

      const totalNodes = nodes.length;
      const doneNodes = nodes.filter((n) => n.status === 'done').length;
      const progressPct = totalNodes > 0 ? Math.round((doneNodes / totalNodes) * 100) : 0;
      const nextStep =
        nodes.find((n) => n.status === 'in_progress') ??
        nodes.find((n) => n.status === 'todo') ??
        null;
      const metricLabel =
        activeMap.startValue || activeMap.targetValue
          ? [activeMap.currentValue || activeMap.startValue, activeMap.targetValue]
              .filter(Boolean)
              .join(' → ')
          : '';

      roadmapSummary = {
        roadmapCount: maps.length,
        activeTitle: activeMap.title,
        metricLabel,
        progressPct,
        totalNodes,
        doneNodes,
        nextStepTitle: nextStep?.title ?? null,
      };
    } else {
      roadmapSummary = {
        roadmapCount: 0,
        activeTitle: null,
        metricLabel: '',
        progressPct: 0,
        totalNodes: 0,
        doneNodes: 0,
        nextStepTitle: null,
      };
    }
  }

  if (canCalendar) {
    const calEvts = await db
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.userId, user.id))
      .orderBy(asc(calendarEvents.dateKey), asc(calendarEvents.startMinute));
    for (const ev of calEvts) {
      if (ev.dateKey === today) {
        calendarTodayCount += 1;
        if (!calendarNextTitle) calendarNextTitle = ev.title;
      } else if (ev.dateKey > today && ev.dateKey <= weekEnd) {
        calendarUpcomingWeekCount += 1;
        if (!calendarNextTitle) calendarNextTitle = ev.title;
      }
    }
  }

  return c.json({
    planItems,
    completedTodayItems,
    overdueCount,
    todayCompletedTasks,
    todayTotalTasks,
    defaultTodoListId,
    totalActiveTodos,
    nextTodoItem,
    kanbanSummary,
    calendarSummary: canCalendar
      ? {
          todayCount: calendarTodayCount,
          upcomingWeekCount: calendarUpcomingWeekCount,
          nextTitle: calendarNextTitle,
        }
      : null,
    habits: habitsOut,
    recentNotes,
    totalNotesCount,
    languageSummary,
    roadmapSummary,
  });
});

export { homeRouter };
