import { zValidator } from '@hono/zod-validator';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import {
  focusSessions,
  focusSettings,
  kanbanBoards,
  kanbanCards,
  kanbanColumns,
  todoLists,
  todos,
} from '../db/schema.js';
import { createId, nowIso } from '../lib/id.js';
import { resolveLocale, t as translate, tStored } from '../i18n/index.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';

const focusRouter = new Hono<AppEnv>();
focusRouter.use('*', requireAuth, requireFeature('focus'));

const DEFAULT_SETTINGS = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  dailyGoalMinutes: 100,
  soundEnabled: true,
  autoStartBreaks: false,
};

focusRouter.get('/settings', async (c) => {
  const user = c.get('user');
  const rows = await db
    .select()
    .from(focusSettings)
    .where(eq(focusSettings.userId, user.id))
    .limit(1);

  const row = rows[0];
  return c.json({
    settings: row
      ? {
          focusMinutes: row.focusMinutes,
          shortBreakMinutes: row.shortBreakMinutes,
          longBreakMinutes: row.longBreakMinutes,
          dailyGoalMinutes: row.dailyGoalMinutes,
          soundEnabled: row.soundEnabled,
          autoStartBreaks: row.autoStartBreaks,
        }
      : DEFAULT_SETTINGS,
  });
});

focusRouter.put(
  '/settings',
  zValidator(
    'json',
    z.object({
      focusMinutes: z.number().int().min(1).max(180).optional(),
      shortBreakMinutes: z.number().int().min(1).max(60).optional(),
      longBreakMinutes: z.number().int().min(1).max(90).optional(),
      dailyGoalMinutes: z.number().int().min(10).max(600).optional(),
      soundEnabled: z.boolean().optional(),
      autoStartBreaks: z.boolean().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const existingRows = await db
      .select()
      .from(focusSettings)
      .where(eq(focusSettings.userId, user.id))
      .limit(1);
    const current = existingRows[0] ?? DEFAULT_SETTINGS;

    const next = {
      focusMinutes: body.focusMinutes ?? current.focusMinutes,
      shortBreakMinutes: body.shortBreakMinutes ?? current.shortBreakMinutes,
      longBreakMinutes: body.longBreakMinutes ?? current.longBreakMinutes,
      dailyGoalMinutes: body.dailyGoalMinutes ?? current.dailyGoalMinutes,
      soundEnabled: body.soundEnabled ?? current.soundEnabled,
      autoStartBreaks: body.autoStartBreaks ?? current.autoStartBreaks,
    };

    await db
      .insert(focusSettings)
      .values({
        userId: user.id,
        ...next,
        updatedAt: nowIso(),
      })
      .onConflictDoUpdate({
        target: focusSettings.userId,
        set: {
          ...next,
          updatedAt: nowIso(),
        },
      });

    return c.json({ settings: next });
  },
);

focusRouter.get('/sessions', async (c) => {
  const user = c.get('user');
  const rows = await db
    .select()
    .from(focusSessions)
    .where(eq(focusSessions.userId, user.id))
    .orderBy(desc(focusSessions.endedAt))
    .limit(500);
  return c.json({ sessions: rows });
});

focusRouter.post(
  '/sessions',
  zValidator(
    'json',
    z.object({
      mode: z.enum(['focus', 'short_break', 'long_break']),
      durationSeconds: z.number().int().min(0),
      elapsedSeconds: z.number().int().min(0),
      completed: z.boolean(),
      linkedType: z.enum(['todo', 'kanban_card']).nullable().optional(),
      linkedId: z.string().nullable().optional(),
      linkedTitle: z.string().optional(),
      startedAt: z.string().optional(),
      endedAt: z.string().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const ts = nowIso();

    const [created] = await db
      .insert(focusSessions)
      .values({
        id: createId(),
        userId: user.id,
        mode: body.mode,
        durationSeconds: body.durationSeconds,
        elapsedSeconds: body.elapsedSeconds,
        completed: body.completed,
        linkedType: body.linkedType ?? null,
        linkedId: body.linkedId ?? null,
        linkedTitle: body.linkedTitle ?? '',
        startedAt: body.startedAt ?? ts,
        endedAt: body.endedAt ?? ts,
      })
      .returning();

    return c.json({ session: created }, 201);
  },
);

focusRouter.delete('/sessions/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db
    .delete(focusSessions)
    .where(and(eq(focusSessions.id, id), eq(focusSessions.userId, user.id)));
  return c.json({ ok: true });
});

focusRouter.get('/linkable-targets', async (c) => {
  const user = c.get('user');
  const locale = resolveLocale(c.req.header('accept-language'));
  const targets: { type: 'todo' | 'kanban_card'; id: string; title: string; subtitle: string }[] =
    [];

  const [lists, activeTodos, boards] = await Promise.all([
    db.select().from(todoLists).where(eq(todoLists.userId, user.id)),
    db
      .select()
      .from(todos)
      .where(and(eq(todos.userId, user.id), eq(todos.isDone, false)))
      .orderBy(asc(todos.position))
      .limit(80),
    db.select().from(kanbanBoards).where(eq(kanbanBoards.userId, user.id)),
  ]);

  const listMap = new Map(lists.map((l) => [l.id, l.title]));
  for (const t of activeTodos) {
    targets.push({
      type: 'todo',
      id: t.id,
      title: t.title,
      subtitle: t.listId
        ? translate(locale, 'Задачи · {name}', {
            name: tStored(locale, listMap.get(t.listId) ?? ''),
          })
        : translate(locale, 'Задачи'),
    });
  }

  if (boards.length > 0) {
    const boardIds = boards.map((b) => b.id);
    const boardMap = new Map(boards.map((b) => [b.id, b.title]));
    const [cols, cards] = await Promise.all([
      db.select().from(kanbanColumns).where(inArray(kanbanColumns.boardId, boardIds)),
      db
        .select()
        .from(kanbanCards)
        .where(inArray(kanbanCards.boardId, boardIds))
        .orderBy(asc(kanbanCards.position))
        .limit(80),
    ]);
    const colMap = new Map(cols.map((col) => [col.id, col]));
    for (const card of cards) {
      const col = colMap.get(card.columnId);
      if (col?.isDoneColumn) continue;
      targets.push({
        type: 'kanban_card',
        id: card.id,
        title: card.title,
        subtitle: translate(locale, '{board} · {column}', {
          board: tStored(locale, boardMap.get(card.boardId) ?? translate(locale, 'Доска')),
          column: tStored(locale, col?.title ?? ''),
        }),
      });
    }
  }

  return c.json({ targets });
});

export { focusRouter };
