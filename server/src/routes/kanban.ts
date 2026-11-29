import { zValidator } from '@hono/zod-validator';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import {
  kanbanBoardColors,
  kanbanBoards,
  kanbanCards,
  kanbanCardSubtasks,
  kanbanColumns,
} from '../db/schema.js';
import { createId, nowIso } from '../lib/id.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';
import { apiError, resolveLocale, t, type AppLocale } from '../i18n/index.js';

const kanbanRouter = new Hono<AppEnv>();
kanbanRouter.use('*', requireAuth, requireFeature('kanban'));

const DEFAULT_BOARD_COLORS = [
  { name: 'Проект 1', color: '#4ADE80' },
  { name: 'Проект 2', color: '#60A5FA' },
  { name: 'Проект 3', color: '#2DD4BF' },
  { name: 'Другое', color: '#FBBF24' },
];

async function createBoardWithDefaults(
  userId: string,
  title: string,
  icon = 'kanban',
  locale: AppLocale = 'ru',
  accentColor: string | null = null,
) {
  const existing = await db.select().from(kanbanBoards).where(eq(kanbanBoards.userId, userId));
  const maxPos = existing.reduce((acc, b) => Math.max(acc, b.position), -1);
  const boardId = createId();
  const ts = nowIso();

  await db.transaction(async (tx) => {
    await tx.insert(kanbanBoards).values({
      id: boardId,
      userId,
      title,
      icon,
      accentColor,
      position: maxPos + 1,
      createdAt: ts,
      updatedAt: ts,
    });

    await tx.insert(kanbanColumns).values([
      {
        id: createId(),
        boardId,
        title: t(locale, 'Бэклог'),
        accent: '#6B7280',
        position: 0,
        isDoneColumn: false,
        createdAt: ts,
      },
      {
        id: createId(),
        boardId,
        title: t(locale, 'В работе'),
        accent: '#3B82F6',
        position: 1,
        isDoneColumn: false,
        createdAt: ts,
      },
      {
        id: createId(),
        boardId,
        title: t(locale, 'Готово'),
        accent: '#1E8E5A',
        position: 2,
        isDoneColumn: true,
        createdAt: ts,
      },
    ]);

    await tx.insert(kanbanBoardColors).values(
      DEFAULT_BOARD_COLORS.map((c, idx) => ({
        id: createId(),
        boardId,
        name: t(locale, c.name),
        color: c.color,
        position: idx,
        createdAt: ts,
      })),
    );
  });

  const [created] = await db.select().from(kanbanBoards).where(eq(kanbanBoards.id, boardId));
  return created;
}

async function assertBoardOwner(boardId: string, userId: string) {
  const rows = await db
    .select()
    .from(kanbanBoards)
    .where(and(eq(kanbanBoards.id, boardId), eq(kanbanBoards.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

kanbanRouter.get('/boards', async (c) => {
  const user = c.get('user');
  let boards = await db
    .select()
    .from(kanbanBoards)
    .where(eq(kanbanBoards.userId, user.id))
    .orderBy(asc(kanbanBoards.position), asc(kanbanBoards.createdAt));

  if (boards.length === 0) {
    const def = await createBoardWithDefaults(
      user.id,
      t(resolveLocale(c.req.header('accept-language')), 'Основная'),
      'kanban',
      resolveLocale(c.req.header('accept-language')),
    );
    boards = [def];
  }
  return c.json({ boards });
});

kanbanRouter.post(
  '/boards',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(80),
      icon: z.string().trim().min(1).max(40).optional(),
      accentColor: z.string().trim().max(20).nullable().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const board = await createBoardWithDefaults(
      user.id,
      body.title,
      body.icon ?? 'kanban',
      resolveLocale(c.req.header('accept-language')),
      body.accentColor ?? null,
    );
    return c.json({ board }, 201);
  },
);

kanbanRouter.patch(
  '/boards/:boardId',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(80).optional(),
      icon: z.string().trim().min(1).max(40).optional(),
      accentColor: z.string().trim().max(20).nullable().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const boardId = c.req.param('boardId');
    const body = c.req.valid('json');

    const patch: Partial<typeof kanbanBoards.$inferInsert> = { updatedAt: nowIso() };
    if (body.title !== undefined) patch.title = body.title;
    if (body.icon !== undefined) patch.icon = body.icon;
    if (body.accentColor !== undefined) patch.accentColor = body.accentColor;

    const [updated] = await db
      .update(kanbanBoards)
      .set(patch)
      .where(and(eq(kanbanBoards.id, boardId), eq(kanbanBoards.userId, user.id)))
      .returning();

    if (!updated) return apiError(c, 'Доска не найдена', 404);
    return c.json({ board: updated });
  },
);

kanbanRouter.delete('/boards/:boardId', async (c) => {
  const user = c.get('user');
  const boardId = c.req.param('boardId');
  await db
    .delete(kanbanBoards)
    .where(and(eq(kanbanBoards.id, boardId), eq(kanbanBoards.userId, user.id)));
  return c.json({ ok: true });
});

kanbanRouter.get('/boards/:boardId/data', async (c) => {
  const user = c.get('user');
  const boardId = c.req.param('boardId');
  const board = await assertBoardOwner(boardId, user.id);
  if (!board) return apiError(c, 'Доска не найдена', 404);

  const [columns, colors, cards] = await Promise.all([
    db
      .select()
      .from(kanbanColumns)
      .where(eq(kanbanColumns.boardId, boardId))
      .orderBy(asc(kanbanColumns.position)),
    db
      .select()
      .from(kanbanBoardColors)
      .where(eq(kanbanBoardColors.boardId, boardId))
      .orderBy(asc(kanbanBoardColors.position)),
    db
      .select()
      .from(kanbanCards)
      .where(eq(kanbanCards.boardId, boardId))
      .orderBy(asc(kanbanCards.position), asc(kanbanCards.createdAt)),
  ]);

  const cardIds = cards.map((card) => card.id);
  const subtasks =
    cardIds.length > 0
      ? await db
          .select()
          .from(kanbanCardSubtasks)
          .where(inArray(kanbanCardSubtasks.cardId, cardIds))
          .orderBy(asc(kanbanCardSubtasks.position))
      : [];

  const subtasksByCard = new Map<string, (typeof subtasks)[number][]>();
  for (const st of subtasks) {
    const arr = subtasksByCard.get(st.cardId) ?? [];
    arr.push(st);
    subtasksByCard.set(st.cardId, arr);
  }

  return c.json({
    board,
    columns,
    colors,
    cards: cards.map((card) => ({
      ...card,
      subtasks: subtasksByCard.get(card.id) ?? [],
    })),
  });
});

// --- Board Colors ---
kanbanRouter.post(
  '/boards/:boardId/colors',
  zValidator('json', z.object({ name: z.string().max(60), color: z.string().min(4).max(20) })),
  async (c) => {
    const user = c.get('user');
    const boardId = c.req.param('boardId');
    if (!(await assertBoardOwner(boardId, user.id))) return apiError(c, 'Нет доступа', 404);

    const existing = await db
      .select()
      .from(kanbanBoardColors)
      .where(eq(kanbanBoardColors.boardId, boardId));
    const maxPos = existing.reduce((acc, item) => Math.max(acc, item.position), -1);
    const body = c.req.valid('json');

    const [created] = await db
      .insert(kanbanBoardColors)
      .values({
        id: createId(),
        boardId,
        name: body.name.trim(),
        color: body.color,
        position: maxPos + 1,
        createdAt: nowIso(),
      })
      .returning();

    return c.json({ color: created }, 201);
  },
);

kanbanRouter.patch(
  '/colors/:colorId',
  zValidator(
    'json',
    z.object({
      name: z.string().max(60).optional(),
      color: z.string().min(4).max(20).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const colorId = c.req.param('colorId');
    const [existing] = await db
      .select()
      .from(kanbanBoardColors)
      .where(eq(kanbanBoardColors.id, colorId))
      .limit(1);
    if (!existing || !(await assertBoardOwner(existing.boardId, user.id))) {
      return apiError(c, 'Цвет не найден', 404);
    }

    const body = c.req.valid('json');
    const patch: Partial<typeof kanbanBoardColors.$inferInsert> = {};
    if (body.name !== undefined) patch.name = body.name.trim();
    if (body.color !== undefined) patch.color = body.color;

    const [updated] = await db
      .update(kanbanBoardColors)
      .set(patch)
      .where(eq(kanbanBoardColors.id, colorId))
      .returning();

    return c.json({ color: updated });
  },
);

kanbanRouter.delete('/colors/:colorId', async (c) => {
  const user = c.get('user');
  const colorId = c.req.param('colorId');
  const [existing] = await db
    .select()
    .from(kanbanBoardColors)
    .where(eq(kanbanBoardColors.id, colorId))
    .limit(1);
  if (!existing || !(await assertBoardOwner(existing.boardId, user.id))) {
    return apiError(c, 'Цвет не найден', 404);
  }
  await db.delete(kanbanBoardColors).where(eq(kanbanBoardColors.id, colorId));
  return c.json({ ok: true });
});

kanbanRouter.put(
  '/boards/:boardId/colors',
  zValidator(
    'json',
    z.object({
      drafts: z.array(
        z.object({
          id: z.string().optional(),
          name: z.string(),
          color: z.string(),
        }),
      ),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const boardId = c.req.param('boardId');
    if (!(await assertBoardOwner(boardId, user.id))) return apiError(c, 'Нет доступа', 404);

    const { drafts } = c.req.valid('json');
    const ts = nowIso();
    await db.transaction(async (tx) => {
      const existingRows = await tx
        .select({ id: kanbanBoardColors.id })
        .from(kanbanBoardColors)
        .where(eq(kanbanBoardColors.boardId, boardId));
      const existingIds = new Set(existingRows.map((r) => r.id));
      const keptIds = new Set<string>();

      for (let i = 0; i < drafts.length; i += 1) {
        const item = drafts[i];
        const cleanName = item.name.trim();
        const cleanColor = item.color.trim();
        if (item.id && existingIds.has(item.id)) {
          keptIds.add(item.id);
          await tx
            .update(kanbanBoardColors)
            .set({ name: cleanName, color: cleanColor, position: i })
            .where(and(eq(kanbanBoardColors.id, item.id), eq(kanbanBoardColors.boardId, boardId)));
        } else {
          const nextId = createId();
          keptIds.add(nextId);
          await tx.insert(kanbanBoardColors).values({
            id: nextId,
            boardId,
            name: cleanName,
            color: cleanColor,
            position: i,
            createdAt: ts,
          });
        }
      }

      for (const oldId of existingIds) {
        if (!keptIds.has(oldId)) {
          await tx
            .update(kanbanCards)
            .set({ colorId: null })
            .where(and(eq(kanbanCards.boardId, boardId), eq(kanbanCards.colorId, oldId)));
          await tx
            .delete(kanbanBoardColors)
            .where(and(eq(kanbanBoardColors.id, oldId), eq(kanbanBoardColors.boardId, boardId)));
        }
      }
    });

    const colors = await db
      .select()
      .from(kanbanBoardColors)
      .where(eq(kanbanBoardColors.boardId, boardId))
      .orderBy(asc(kanbanBoardColors.position), asc(kanbanBoardColors.createdAt));

    return c.json({ colors });
  },
);

// --- Columns ---
kanbanRouter.post(
  '/boards/:boardId/columns',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(80),
      accent: z.string().optional(),
      isDoneColumn: z.boolean().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const boardId = c.req.param('boardId');
    if (!(await assertBoardOwner(boardId, user.id))) return apiError(c, 'Нет доступа', 404);

    const existing = await db
      .select()
      .from(kanbanColumns)
      .where(eq(kanbanColumns.boardId, boardId));
    const maxPos = existing.reduce((acc, col) => Math.max(acc, col.position), -1);
    const body = c.req.valid('json');

    const [created] = await db
      .insert(kanbanColumns)
      .values({
        id: createId(),
        boardId,
        title: body.title,
        accent: body.accent ?? '#6B7280',
        position: maxPos + 1,
        isDoneColumn: body.isDoneColumn ?? false,
        createdAt: nowIso(),
      })
      .returning();

    return c.json({ column: created }, 201);
  },
);

kanbanRouter.patch(
  '/columns/:columnId',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(80).optional(),
      accent: z.string().optional(),
      isDoneColumn: z.boolean().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const columnId = c.req.param('columnId');
    const [existing] = await db
      .select()
      .from(kanbanColumns)
      .where(eq(kanbanColumns.id, columnId))
      .limit(1);
    if (!existing || !(await assertBoardOwner(existing.boardId, user.id))) {
      return apiError(c, 'Колонка не найдена', 404);
    }

    const body = c.req.valid('json');
    const patch: Partial<typeof kanbanColumns.$inferInsert> = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.accent !== undefined) patch.accent = body.accent;
    if (body.isDoneColumn !== undefined) patch.isDoneColumn = body.isDoneColumn;

    const [updated] = await db
      .update(kanbanColumns)
      .set(patch)
      .where(eq(kanbanColumns.id, columnId))
      .returning();

    return c.json({ column: updated });
  },
);

kanbanRouter.delete('/columns/:columnId', async (c) => {
  const user = c.get('user');
  const columnId = c.req.param('columnId');
  const [existing] = await db
    .select()
    .from(kanbanColumns)
    .where(eq(kanbanColumns.id, columnId))
    .limit(1);
  if (!existing || !(await assertBoardOwner(existing.boardId, user.id))) {
    return apiError(c, 'Колонка не найдена', 404);
  }
  await db.delete(kanbanColumns).where(eq(kanbanColumns.id, columnId));
  return c.json({ ok: true });
});

kanbanRouter.put(
  '/boards/:boardId/columns/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const boardId = c.req.param('boardId');
    if (!(await assertBoardOwner(boardId, user.id))) return apiError(c, 'Нет доступа', 404);
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(kanbanColumns)
          .set({ position: i })
          .where(and(eq(kanbanColumns.id, orderedIds[i]), eq(kanbanColumns.boardId, boardId)));
      }
    });
    return c.json({ ok: true });
  },
);

// --- Cards ---
kanbanRouter.post(
  '/boards/:boardId/cards',
  zValidator(
    'json',
    z.object({
      columnId: z.string().min(1),
      title: z.string().trim().min(1).max(300),
      description: z.string().optional(),
      priority: z.enum(['high', 'medium', 'low']).optional(),
      dueDate: z.string().nullable().optional(),
      colorId: z.string().nullable().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const boardId = c.req.param('boardId');
    if (!(await assertBoardOwner(boardId, user.id))) return apiError(c, 'Нет доступа', 404);

    const body = c.req.valid('json');
    const [col] = await db
      .select()
      .from(kanbanColumns)
      .where(and(eq(kanbanColumns.id, body.columnId), eq(kanbanColumns.boardId, boardId)))
      .limit(1);
    if (!col) return apiError(c, 'Колонка не найдена', 404);

    if (body.colorId) {
      const [clr] = await db
        .select({ id: kanbanBoardColors.id })
        .from(kanbanBoardColors)
        .where(and(eq(kanbanBoardColors.id, body.colorId), eq(kanbanBoardColors.boardId, boardId)))
        .limit(1);
      if (!clr) return apiError(c, 'Цвет доски не найден', 404);
    }

    const existing = await db
      .select()
      .from(kanbanCards)
      .where(eq(kanbanCards.columnId, body.columnId));
    const maxPos = existing.reduce((acc, card) => Math.max(acc, card.position), -1);
    const ts = nowIso();

    const [created] = await db
      .insert(kanbanCards)
      .values({
        id: createId(),
        boardId,
        columnId: body.columnId,
        title: body.title,
        description: body.description ?? '',
        priority: body.priority ?? 'medium',
        dueDate: body.dueDate ?? null,
        colorId: body.colorId ?? null,
        completedAt: col.isDoneColumn ? ts : null,
        position: maxPos + 1,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ card: { ...created, subtasks: [] } }, 201);
  },
);

kanbanRouter.patch(
  '/cards/:cardId',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(300).optional(),
      description: z.string().optional(),
      priority: z.enum(['high', 'medium', 'low']).optional(),
      dueDate: z.string().nullable().optional(),
      colorId: z.string().nullable().optional(),
      columnId: z.string().min(1).optional(),
      position: z.number().int().min(0).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const cardId = c.req.param('cardId');
    const [existing] = await db
      .select()
      .from(kanbanCards)
      .where(eq(kanbanCards.id, cardId))
      .limit(1);
    if (!existing || !(await assertBoardOwner(existing.boardId, user.id))) {
      return apiError(c, 'Карточка не найдена', 404);
    }

    const body = c.req.valid('json');
    const ts = nowIso();
    const patch: Partial<typeof kanbanCards.$inferInsert> = { updatedAt: ts };
    if (body.title !== undefined) patch.title = body.title;
    if (body.description !== undefined) patch.description = body.description;
    if (body.priority !== undefined) patch.priority = body.priority;
    if (body.dueDate !== undefined) patch.dueDate = body.dueDate;
    if (body.colorId !== undefined) {
      if (body.colorId !== null) {
        const [clr] = await db
          .select({ id: kanbanBoardColors.id })
          .from(kanbanBoardColors)
          .where(
            and(
              eq(kanbanBoardColors.id, body.colorId),
              eq(kanbanBoardColors.boardId, existing.boardId),
            ),
          )
          .limit(1);
        if (!clr) return apiError(c, 'Цвет доски не найден', 404);
      }
      patch.colorId = body.colorId;
    }
    if (body.position !== undefined) patch.position = body.position;

    if (body.columnId !== undefined && body.columnId !== existing.columnId) {
      const [targetCol] = await db
        .select()
        .from(kanbanColumns)
        .where(
          and(
            eq(kanbanColumns.id, body.columnId),
            eq(kanbanColumns.boardId, existing.boardId),
          ),
        )
        .limit(1);
      if (!targetCol) return apiError(c, 'Целевая колонка не найдена', 404);
      patch.columnId = body.columnId;
      patch.completedAt = targetCol.isDoneColumn ? existing.completedAt ?? ts : null;
    }

    const [updated] = await db
      .update(kanbanCards)
      .set(patch)
      .where(eq(kanbanCards.id, cardId))
      .returning();

    return c.json({ card: updated });
  },
);

kanbanRouter.delete('/cards/:cardId', async (c) => {
  const user = c.get('user');
  const cardId = c.req.param('cardId');
  const [existing] = await db
    .select()
    .from(kanbanCards)
    .where(eq(kanbanCards.id, cardId))
    .limit(1);
  if (!existing || !(await assertBoardOwner(existing.boardId, user.id))) {
    return apiError(c, 'Карточка не найдена', 404);
  }
  await db.delete(kanbanCards).where(eq(kanbanCards.id, cardId));
  return c.json({ ok: true });
});

kanbanRouter.put(
  '/columns/:columnId/cards/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const columnId = c.req.param('columnId');
    const [col] = await db
      .select()
      .from(kanbanColumns)
      .where(eq(kanbanColumns.id, columnId))
      .limit(1);
    if (!col || !(await assertBoardOwner(col.boardId, user.id))) {
      return apiError(c, 'Колонка не найдена', 404);
    }

    const { orderedIds } = c.req.valid('json');
    const ts = nowIso();
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        const cardId = orderedIds[i];
        const [card] = await tx
          .select()
          .from(kanbanCards)
          .where(and(eq(kanbanCards.id, cardId), eq(kanbanCards.boardId, col.boardId)))
          .limit(1);
        if (!card) continue;

        const nextCompletedAt =
          card.columnId !== columnId
            ? col.isDoneColumn
              ? card.completedAt ?? ts
              : null
            : card.completedAt;

        await tx
          .update(kanbanCards)
          .set({
            columnId,
            position: i,
            completedAt: nextCompletedAt,
            updatedAt: ts,
          })
          .where(eq(kanbanCards.id, cardId));
      }
    });
    return c.json({ ok: true });
  },
);

kanbanRouter.post(
  '/cards/:cardId/move',
  zValidator(
    'json',
    z.object({
      targetColumnId: z.string().min(1),
      targetIndex: z.number().int().min(0).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const cardId = c.req.param('cardId');
    const [card] = await db.select().from(kanbanCards).where(eq(kanbanCards.id, cardId)).limit(1);
    if (!card || !(await assertBoardOwner(card.boardId, user.id))) {
      return apiError(c, 'Карточка не найдена', 404);
    }

    const { targetColumnId, targetIndex } = c.req.valid('json');
    const [targetCol] = await db
      .select()
      .from(kanbanColumns)
      .where(and(eq(kanbanColumns.id, targetColumnId), eq(kanbanColumns.boardId, card.boardId)))
      .limit(1);
    if (!targetCol) return apiError(c, 'Целевая колонка не найдена', 404);

    const ts = nowIso();
    const sourceColumnId = card.columnId;
    const nextCompletedAt = targetCol.isDoneColumn
      ? sourceColumnId === targetColumnId
        ? card.completedAt ?? ts
        : ts
      : null;

    await db.transaction(async (tx) => {
      const targetCards = await tx
        .select({ id: kanbanCards.id })
        .from(kanbanCards)
        .where(eq(kanbanCards.columnId, targetColumnId))
        .orderBy(asc(kanbanCards.position), asc(kanbanCards.createdAt));

      const orderedIds = targetCards.map((r) => r.id).filter((id) => id !== cardId);
      const insertAt =
        targetIndex === undefined
          ? orderedIds.length
          : Math.max(0, Math.min(targetIndex, orderedIds.length));
      orderedIds.splice(insertAt, 0, cardId);

      for (let i = 0; i < orderedIds.length; i += 1) {
        if (orderedIds[i] === cardId) {
          await tx
            .update(kanbanCards)
            .set({
              columnId: targetColumnId,
              position: i,
              completedAt: nextCompletedAt,
              updatedAt: ts,
            })
            .where(eq(kanbanCards.id, cardId));
        } else {
          await tx
            .update(kanbanCards)
            .set({ position: i })
            .where(eq(kanbanCards.id, orderedIds[i]));
        }
      }

      if (sourceColumnId !== targetColumnId) {
        const sourceCards = await tx
          .select({ id: kanbanCards.id })
          .from(kanbanCards)
          .where(eq(kanbanCards.columnId, sourceColumnId))
          .orderBy(asc(kanbanCards.position), asc(kanbanCards.createdAt));
        for (let i = 0; i < sourceCards.length; i += 1) {
          await tx
            .update(kanbanCards)
            .set({ position: i })
            .where(eq(kanbanCards.id, sourceCards[i].id));
        }
      }
    });

    return c.json({ ok: true });
  },
);

// --- Subtasks ---
kanbanRouter.post(
  '/cards/:cardId/subtasks',
  zValidator('json', z.object({ title: z.string().trim().min(1).max(200) })),
  async (c) => {
    const user = c.get('user');
    const cardId = c.req.param('cardId');
    const [card] = await db.select().from(kanbanCards).where(eq(kanbanCards.id, cardId)).limit(1);
    if (!card || !(await assertBoardOwner(card.boardId, user.id))) {
      return apiError(c, 'Карточка не найдена', 404);
    }

    const existing = await db
      .select()
      .from(kanbanCardSubtasks)
      .where(eq(kanbanCardSubtasks.cardId, cardId));
    const maxPos = existing.reduce((acc, st) => Math.max(acc, st.position), -1);
    const { title } = c.req.valid('json');

    const [created] = await db
      .insert(kanbanCardSubtasks)
      .values({
        id: createId(),
        cardId,
        title,
        isDone: false,
        position: maxPos + 1,
      })
      .returning();

    return c.json({ subtask: created }, 201);
  },
);

kanbanRouter.patch(
  '/subtasks/:subtaskId',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(200).optional(),
      isDone: z.boolean().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const subtaskId = c.req.param('subtaskId');
    const [st] = await db
      .select()
      .from(kanbanCardSubtasks)
      .where(eq(kanbanCardSubtasks.id, subtaskId))
      .limit(1);
    if (!st) return apiError(c, 'Подзадача не найдена', 404);

    const [card] = await db
      .select()
      .from(kanbanCards)
      .where(eq(kanbanCards.id, st.cardId))
      .limit(1);
    if (!card || !(await assertBoardOwner(card.boardId, user.id))) {
      return apiError(c, 'Нет доступа', 404);
    }

    const body = c.req.valid('json');
    const patch: Partial<typeof kanbanCardSubtasks.$inferInsert> = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.isDone !== undefined) patch.isDone = body.isDone;

    const [updated] = await db
      .update(kanbanCardSubtasks)
      .set(patch)
      .where(eq(kanbanCardSubtasks.id, subtaskId))
      .returning();

    return c.json({ subtask: updated });
  },
);

kanbanRouter.delete('/subtasks/:subtaskId', async (c) => {
  const user = c.get('user');
  const subtaskId = c.req.param('subtaskId');
  const [st] = await db
    .select()
    .from(kanbanCardSubtasks)
    .where(eq(kanbanCardSubtasks.id, subtaskId))
    .limit(1);
  if (!st) return c.json({ ok: true });
  const [card] = await db
    .select()
    .from(kanbanCards)
    .where(eq(kanbanCards.id, st.cardId))
    .limit(1);
  if (!card || !(await assertBoardOwner(card.boardId, user.id))) {
    return apiError(c, 'Нет доступа', 404);
  }
  await db.delete(kanbanCardSubtasks).where(eq(kanbanCardSubtasks.id, subtaskId));
  return c.json({ ok: true });
});

kanbanRouter.put(
  '/cards/:cardId/subtasks/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const cardId = c.req.param('cardId');
    const [card] = await db.select().from(kanbanCards).where(eq(kanbanCards.id, cardId)).limit(1);
    if (!card || !(await assertBoardOwner(card.boardId, user.id))) {
      return apiError(c, 'Нет доступа', 404);
    }
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(kanbanCardSubtasks)
          .set({ position: i })
          .where(
            and(eq(kanbanCardSubtasks.id, orderedIds[i]), eq(kanbanCardSubtasks.cardId, cardId)),
          );
      }
    });
    return c.json({ ok: true });
  },
);

kanbanRouter.post(
  '/boards/:boardId/restore-snapshot',
  zValidator(
    'json',
    z.object({
      columns: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          accent: z.string(),
          position: z.number().int(),
          isDoneColumn: z.boolean(),
          createdAt: z.string(),
        }),
      ),
      colors: z
        .array(
          z.object({
            id: z.string(),
            name: z.string(),
            color: z.string(),
            position: z.number().int(),
            createdAt: z.string(),
          }),
        )
        .optional(),
      cards: z.array(
        z.object({
          id: z.string(),
          columnId: z.string(),
          title: z.string(),
          description: z.string(),
          priority: z.string(),
          dueDate: z.string().nullable(),
          colorId: z.string().nullable().optional(),
          completedAt: z.string().nullable().optional(),
          position: z.number().int(),
          createdAt: z.string(),
          updatedAt: z.string(),
          subtasks: z.array(
            z.object({
              id: z.string(),
              title: z.string(),
              isDone: z.boolean(),
              position: z.number().int(),
            }),
          ),
        }),
      ),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const boardId = c.req.param('boardId');
    if (!(await assertBoardOwner(boardId, user.id))) return apiError(c, 'Нет доступа', 404);
    const snap = c.req.valid('json');

    await db.transaction(async (tx) => {
      await tx.delete(kanbanCards).where(eq(kanbanCards.boardId, boardId));
      await tx.delete(kanbanColumns).where(eq(kanbanColumns.boardId, boardId));
      if (snap.colors) {
        await tx.delete(kanbanBoardColors).where(eq(kanbanBoardColors.boardId, boardId));
        if (snap.colors.length > 0) {
          await tx.insert(kanbanBoardColors).values(
            snap.colors.map((cl) => ({
              id: cl.id,
              boardId,
              name: cl.name,
              color: cl.color,
              position: cl.position,
              createdAt: cl.createdAt,
            })),
          );
        }
      }
      if (snap.columns.length > 0) {
        await tx.insert(kanbanColumns).values(
          snap.columns.map((col) => ({
            id: col.id,
            boardId,
            title: col.title,
            accent: col.accent,
            position: col.position,
            isDoneColumn: col.isDoneColumn,
            createdAt: col.createdAt,
          })),
        );
      }
      if (snap.cards.length > 0) {
        await tx.insert(kanbanCards).values(
          snap.cards.map((card) => ({
            id: card.id,
            boardId,
            columnId: card.columnId,
            title: card.title,
            description: card.description,
            priority: card.priority,
            dueDate: card.dueDate,
            colorId: card.colorId ?? null,
            completedAt: card.completedAt ?? null,
            position: card.position,
            createdAt: card.createdAt,
            updatedAt: card.updatedAt,
          })),
        );
        const allSubtasks = snap.cards.flatMap((card) =>
          card.subtasks.map((st) => ({
            id: st.id,
            cardId: card.id,
            title: st.title,
            isDone: st.isDone,
            position: st.position,
          })),
        );
        if (allSubtasks.length > 0) {
          await tx.insert(kanbanCardSubtasks).values(allSubtasks);
        }
      }
    });

    return c.json({ ok: true });
  },
);

export { kanbanRouter };
