import { zValidator } from '@hono/zod-validator';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import {
  calendarEvents,
  kanbanBoardColors,
  kanbanBoards,
  kanbanCards,
  kanbanColumns,
  todoLists,
  todos,
} from '../db/schema.js';
import { createId, nowIso } from '../lib/id.js';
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

// ============================================================================
// CALENDAR EVENTS & BLOCKERS CRUD
// ============================================================================

const eventTypeSchema = z.enum(['event', 'blocker']);
const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format');

calendarRouter.get('/events', async (c) => {
  const user = c.get('user');
  const rows = await db
    .select()
    .from(calendarEvents)
    .where(eq(calendarEvents.userId, user.id))
    .orderBy(asc(calendarEvents.dateKey), asc(calendarEvents.startMinute));

  return c.json({ events: rows });
});

calendarRouter.post(
  '/events',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(140),
      description: z.string().trim().max(1000).optional(),
      eventType: eventTypeSchema.optional(),
      dateKey: dateKeySchema,
      startMinute: z.number().int().min(0).max(1425).optional(),
      endMinute: z.number().int().min(15).max(1440).optional(),
      isAllDay: z.boolean().optional(),
      color: z.string().trim().max(24).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const isAllDay = Boolean(body.isAllDay);
    const startMinute = isAllDay ? 0 : (body.startMinute ?? 540);
    const rawEnd = isAllDay ? 1440 : (body.endMinute ?? startMinute + 60);
    const endMinute = Math.min(1440, Math.max(startMinute + 15, rawEnd));

    const ts = nowIso();
    const [created] = await db
      .insert(calendarEvents)
      .values({
        id: createId(),
        userId: user.id,
        title: body.title,
        description: body.description ?? '',
        eventType: body.eventType ?? 'event',
        dateKey: body.dateKey,
        startMinute,
        endMinute,
        isAllDay,
        color: body.color ?? (body.eventType === 'blocker' ? '#F59E0B' : '#38BDF8'),
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ event: created }, 201);
  },
);

calendarRouter.patch(
  '/events/:id',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(140).optional(),
      description: z.string().trim().max(1000).optional(),
      eventType: eventTypeSchema.optional(),
      dateKey: dateKeySchema.optional(),
      startMinute: z.number().int().min(0).max(1425).optional(),
      endMinute: z.number().int().min(15).max(1440).optional(),
      isAllDay: z.boolean().optional(),
      color: z.string().trim().max(24).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    const [existing] = await db
      .select()
      .from(calendarEvents)
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, user.id)))
      .limit(1);

    if (!existing) {
      return c.json({ error: 'Событие не найдено' }, 404);
    }

    const nextAllDay = body.isAllDay ?? existing.isAllDay;
    const nextStart = nextAllDay ? 0 : (body.startMinute ?? existing.startMinute);
    const rawEnd = nextAllDay ? 1440 : (body.endMinute ?? existing.endMinute);
    const nextEnd = Math.min(1440, Math.max(nextStart + 15, rawEnd));

    const [updated] = await db
      .update(calendarEvents)
      .set({
        ...body,
        isAllDay: nextAllDay,
        startMinute: nextStart,
        endMinute: nextEnd,
        updatedAt: nowIso(),
      })
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, user.id)))
      .returning();

    return c.json({ event: updated });
  },
);

calendarRouter.delete('/events/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db
    .delete(calendarEvents)
    .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, user.id)));
  return c.json({ ok: true });
});

export { calendarRouter };
