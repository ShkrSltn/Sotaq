import { zValidator } from '@hono/zod-validator';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import {
  kanbanBoardColors,
  kanbanBoards,
  kanbanCards,
  kanbanColumns,
  todoLists,
  todos,
} from '../db/schema.js';
import { nowIso } from '../lib/id.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';

const calendarRouter = new Hono<AppEnv>();
calendarRouter.use('*', requireAuth, requireFeature('calendar'));

calendarRouter.get('/bundle', async (c) => {
  const user = c.get('user');
  const includeTodos = c.req.query('todos') !== '0';
  const includeKanban = c.req.query('kanban') !== '0';

  const items: Record<string, unknown>[] = [];
  let listsOut: (typeof todoLists.$inferSelect)[] = [];
  let boardsOut: { id: string; title: string; icon: string }[] = [];

  if (includeTodos) {
    listsOut = await db
      .select()
      .from(todoLists)
      .where(eq(todoLists.userId, user.id))
      .orderBy(asc(todoLists.position));
    const listMap = new Map(listsOut.map((l) => [l.id, l]));

    const todoRows = await db
      .select()
      .from(todos)
      .where(eq(todos.userId, user.id))
      .orderBy(asc(todos.createdAt), asc(todos.id));

    for (const t of todoRows) {
      const list = t.listId ? listMap.get(t.listId) : undefined;
      items.push({
        key: `todo:${t.id}`,
        id: t.id,
        kind: 'todo',
        title: t.title,
        dueDate: t.dueDate,
        isDone: t.isDone,
        priority: t.priority,
        accentColor: '#6B7280',
        listId: t.listId,
        listName: list?.title ?? null,
        listIcon: list?.icon ?? null,
        createdAt: t.createdAt,
      });
    }
  }

  if (includeKanban) {
    const userBoards = await db
      .select()
      .from(kanbanBoards)
      .where(eq(kanbanBoards.userId, user.id))
      .orderBy(asc(kanbanBoards.position));
    boardsOut = userBoards.map((b) => ({ id: b.id, title: b.title, icon: b.icon }));

    if (userBoards.length > 0) {
      const boardIds = userBoards.map((b) => b.id);
      const boardMap = new Map(userBoards.map((b) => [b.id, b]));

      const [cols, colors, cards] = await Promise.all([
        db.select().from(kanbanColumns).where(inArray(kanbanColumns.boardId, boardIds)),
        db.select().from(kanbanBoardColors).where(inArray(kanbanBoardColors.boardId, boardIds)),
        db
          .select()
          .from(kanbanCards)
          .where(inArray(kanbanCards.boardId, boardIds))
          .orderBy(asc(kanbanCards.createdAt), asc(kanbanCards.id)),
      ]);

      const colMap = new Map(cols.map((col) => [col.id, col]));
      const colorMap = new Map(colors.map((cl) => [cl.id, cl]));

      for (const card of cards) {
        const board = boardMap.get(card.boardId);
        const col = colMap.get(card.columnId);
        const proj = card.colorId ? colorMap.get(card.colorId) : undefined;
        items.push({
          key: `kanban:${card.id}`,
          id: card.id,
          kind: 'kanban',
          title: card.title,
          dueDate: card.dueDate,
          isDone: col?.isDoneColumn ?? false,
          priority: card.priority,
          accentColor: proj?.color ?? '#6B7280',
          boardId: card.boardId,
          boardTitle: board?.title ?? '',
          boardIcon: board?.icon ?? 'kanban',
          columnId: card.columnId,
          columnTitle: col?.title ?? '',
          projectName: proj?.name || null,
          projectColor: proj?.color ?? null,
          createdAt: card.createdAt,
        });
      }
    }
  }

  return c.json({
    items,
    todoLists: listsOut,
    kanbanBoards: boardsOut,
  });
});

calendarRouter.patch(
  '/reschedule',
  zValidator(
    'json',
    z.object({
      kind: z.enum(['todo', 'kanban']),
      id: z.string().min(1),
      dueDate: z.string().nullable(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const { kind, id, dueDate } = c.req.valid('json');
    const ts = nowIso();

    if (kind === 'todo') {
      await db
        .update(todos)
        .set({ dueDate, updatedAt: ts })
        .where(and(eq(todos.id, id), eq(todos.userId, user.id)));
    } else {
      const [card] = await db.select().from(kanbanCards).where(eq(kanbanCards.id, id)).limit(1);
      if (card) {
        const [board] = await db
          .select()
          .from(kanbanBoards)
          .where(and(eq(kanbanBoards.id, card.boardId), eq(kanbanBoards.userId, user.id)))
          .limit(1);
        if (board) {
          await db
            .update(kanbanCards)
            .set({ dueDate, updatedAt: ts })
            .where(eq(kanbanCards.id, id));
        }
      }
    }

    return c.json({ ok: true });
  },
);

export { calendarRouter };
