import { zValidator } from '@hono/zod-validator';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { todoLists, todos } from '../db/schema.js';
import { createId, nowIso } from '../lib/id.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';
import { apiError, resolveLocale, t } from '../i18n/index.js';

const todosRouter = new Hono<AppEnv>();
todosRouter.use('*', requireAuth, requireFeature('todos'));

async function ensureDefaultList(userId: string, locale: ReturnType<typeof resolveLocale> = 'ru') {
  const existing = await db
    .select()
    .from(todoLists)
    .where(eq(todoLists.userId, userId))
    .orderBy(asc(todoLists.position));

  if (existing.length > 0) {
    return existing;
  }

  const ts = nowIso();
  const [created] = await db
    .insert(todoLists)
    .values({
      id: createId(),
      userId,
      title: t(locale, 'Личное'),
      icon: 'home',
      position: 0,
      createdAt: ts,
    })
    .returning();

  return [created];
}

todosRouter.get('/', async (c) => {
  const user = c.get('user');
  const lists = await ensureDefaultList(user.id, resolveLocale(c.req.header('accept-language')));
  const items = await db
    .select()
    .from(todos)
    .where(eq(todos.userId, user.id))
    .orderBy(desc(todos.isPinned), desc(todos.updatedAt), asc(todos.position));

  return c.json({ lists, todos: items });
});

todosRouter.post(
  '/lists',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(80),
      icon: z.string().trim().min(1).max(40).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const existing = await db.select().from(todoLists).where(eq(todoLists.userId, user.id));
    const maxPos = existing.reduce((acc, item) => Math.max(acc, item.position), -1);

    const [created] = await db
      .insert(todoLists)
      .values({
        id: createId(),
        userId: user.id,
        title: body.title,
        icon: body.icon ?? 'list',
        position: maxPos + 1,
        createdAt: nowIso(),
      })
      .returning();

    return c.json({ list: created }, 201);
  },
);

todosRouter.patch(
  '/lists/:id',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(80).optional(),
      icon: z.string().trim().min(1).max(40).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    const patch: Partial<typeof todoLists.$inferInsert> = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.icon !== undefined) patch.icon = body.icon;

    const [updated] = await db
      .update(todoLists)
      .set(patch)
      .where(and(eq(todoLists.id, id), eq(todoLists.userId, user.id)))
      .returning();

    if (!updated) return apiError(c, 'Список не найден', 404);
    return c.json({ list: updated });
  },
);

todosRouter.delete('/lists/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db.delete(todoLists).where(and(eq(todoLists.id, id), eq(todoLists.userId, user.id)));
  return c.json({ ok: true });
});

todosRouter.put(
  '/lists/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(todoLists)
          .set({ position: i })
          .where(and(eq(todoLists.id, orderedIds[i]), eq(todoLists.userId, user.id)));
      }
    });
    return c.json({ ok: true });
  },
);

todosRouter.post(
  '/items',
  zValidator(
    'json',
    z
      .object({
        title: z.string().trim().max(300).optional().default(''),
        listId: z.string().nullable().optional(),
        notes: z.string().optional().default(''),
        isPinned: z.boolean().optional(),
        isArchived: z.boolean().optional(),
        color: z.string().trim().max(30).optional(),
        priority: z.enum(['high', 'medium', 'low']).optional(),
        dueDate: z.string().nullable().optional(),
      })
      .refine((v) => v.title.trim().length > 0 || v.notes.trim().length > 0, {
        message: 'Note cannot be empty',
      }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    if (body.listId) {
      const [list] = await db
        .select({ id: todoLists.id })
        .from(todoLists)
        .where(and(eq(todoLists.id, body.listId), eq(todoLists.userId, user.id)))
        .limit(1);
      if (!list) return apiError(c, 'Список не найден', 404);
    }
    const existing = await db.select().from(todos).where(eq(todos.userId, user.id));
    const maxPos = existing.reduce((acc, item) => Math.max(acc, item.position), -1);
    const ts = nowIso();

    const [created] = await db
      .insert(todos)
      .values({
        id: createId(),
        userId: user.id,
        listId: body.listId ?? null,
        title: body.title,
        notes: body.notes ?? '',
        isDone: false,
        isPinned: body.isPinned ?? false,
        isArchived: body.isArchived ?? false,
        color: body.color ?? 'default',
        priority: body.priority ?? 'medium',
        dueDate: body.dueDate ?? null,
        position: maxPos + 1,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ todo: created }, 201);
  },
);

todosRouter.patch(
  '/items/:id',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().max(300).optional(),
      listId: z.string().nullable().optional(),
      notes: z.string().optional(),
      isDone: z.boolean().optional(),
      isPinned: z.boolean().optional(),
      isArchived: z.boolean().optional(),
      color: z.string().trim().max(30).optional(),
      priority: z.enum(['high', 'medium', 'low']).optional(),
      dueDate: z.string().nullable().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    const patch: Partial<typeof todos.$inferInsert> = { updatedAt: nowIso() };
    if (body.title !== undefined) patch.title = body.title;
    if (body.listId !== undefined) {
      if (body.listId !== null) {
        const [list] = await db
          .select({ id: todoLists.id })
          .from(todoLists)
          .where(and(eq(todoLists.id, body.listId), eq(todoLists.userId, user.id)))
          .limit(1);
        if (!list) return apiError(c, 'Список не найден', 404);
      }
      patch.listId = body.listId;
    }
    if (body.notes !== undefined) patch.notes = body.notes;
    if (body.isDone !== undefined) patch.isDone = body.isDone;
    if (body.isPinned !== undefined) patch.isPinned = body.isPinned;
    if (body.isArchived !== undefined) patch.isArchived = body.isArchived;
    if (body.color !== undefined) patch.color = body.color;
    if (body.priority !== undefined) patch.priority = body.priority;
    if (body.dueDate !== undefined) patch.dueDate = body.dueDate;

    const [updated] = await db
      .update(todos)
      .set(patch)
      .where(and(eq(todos.id, id), eq(todos.userId, user.id)))
      .returning();

    if (!updated) return apiError(c, 'Задача не найдена', 404);
    return c.json({ todo: updated });
  },
);

todosRouter.delete('/items/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db.delete(todos).where(and(eq(todos.id, id), eq(todos.userId, user.id)));
  return c.json({ ok: true });
});

todosRouter.put(
  '/items/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(todos)
          .set({ position: i })
          .where(and(eq(todos.id, orderedIds[i]), eq(todos.userId, user.id)));
      }
    });
    return c.json({ ok: true });
  },
);

todosRouter.post(
  '/clear-completed',
  zValidator('json', z.object({ listId: z.string().nullable().optional() }).optional()),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    if (body?.listId) {
      await db
        .delete(todos)
        .where(
          and(eq(todos.userId, user.id), eq(todos.isDone, true), eq(todos.listId, body.listId)),
        );
    } else if (body && body.listId === null) {
      await db
        .delete(todos)
        .where(and(eq(todos.userId, user.id), eq(todos.isDone, true), isNull(todos.listId)));
    } else {
      await db.delete(todos).where(and(eq(todos.userId, user.id), eq(todos.isDone, true)));
    }
    return c.json({ ok: true });
  },
);

todosRouter.post(
  '/restore-snapshot',
  zValidator(
    'json',
    z.object({
      lists: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          icon: z.string().default('list'),
          position: z.number().int(),
          createdAt: z.string(),
        }),
      ),
      todos: z.array(
        z.object({
          id: z.string(),
          listId: z.string().nullable(),
          title: z.string(),
          notes: z.string(),
          isDone: z.boolean(),
          priority: z.string(),
          dueDate: z.string().nullable(),
          position: z.number().int(),
          createdAt: z.string(),
          updatedAt: z.string(),
        }),
      ),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const snap = c.req.valid('json');
    await db.transaction(async (tx) => {
      await tx.delete(todos).where(eq(todos.userId, user.id));
      await tx.delete(todoLists).where(eq(todoLists.userId, user.id));

      if (snap.lists.length > 0) {
        await tx.insert(todoLists).values(
          snap.lists.map((l) => ({
            id: l.id,
            userId: user.id,
            title: l.title,
            icon: l.icon,
            position: l.position,
            createdAt: l.createdAt,
          })),
        );
      }
      if (snap.todos.length > 0) {
        await tx.insert(todos).values(
          snap.todos.map((t) => ({
            id: t.id,
            userId: user.id,
            listId: t.listId,
            title: t.title,
            notes: t.notes,
            isDone: t.isDone,
            priority: t.priority,
            dueDate: t.dueDate,
            position: t.position,
            createdAt: t.createdAt,
            updatedAt: t.updatedAt,
          })),
        );
      }
    });
    return c.json({ ok: true });
  },
);

export { todosRouter };
