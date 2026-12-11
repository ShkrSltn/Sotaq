import { zValidator } from '@hono/zod-validator';
import { and, asc, eq, ilike, inArray, or } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { noteBlocks, notePages } from '../db/schema.js';
import { createId, nowIso } from '../lib/id.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';
import { apiError, resolveLocale, t } from '../i18n/index.js';

const notesRouter = new Hono<AppEnv>();
notesRouter.use('*', requireAuth, requireFeature('notes'));

async function assertPageOwner(pageId: string, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: notePages.id })
    .from(notePages)
    .where(and(eq(notePages.id, pageId), eq(notePages.userId, userId)))
    .limit(1);
  return Boolean(row);
}

async function ensureStarterNote(userId: string, locale: ReturnType<typeof resolveLocale> = 'ru') {
  const existing = await db
    .select()
    .from(notePages)
    .where(eq(notePages.userId, userId))
    .orderBy(asc(notePages.position), asc(notePages.createdAt));
  if (existing.length > 0) return existing;

  const pageId = createId();
  const ts = nowIso();
  const [created] = await db
    .insert(notePages)
    .values({
      id: pageId,
      userId,
      parentId: null,
      title: t(locale, 'Добро пожаловать в Заметки'),
      icon: 'sparkles',
      isFavorite: true,
      coverColor: 'ocean',
      fullWidth: false,
      position: 0,
      createdAt: ts,
      updatedAt: ts,
    })
    .returning();

  await db.insert(noteBlocks).values([
    {
      id: createId(),
      pageId,
      type: 'paragraph',
      content: t(locale, 'Пишите мысли, конспекты и планы. Наберите / чтобы вставить блок.'),
      checked: false,
      collapsed: false,
      toggleBody: '',
      indentLevel: 0,
      blockColor: null,
      linkedPageId: null,
      position: 0,
      updatedAt: ts,
    },
  ]);

  return [created];
}

notesRouter.get('/pages', async (c) => {
  const user = c.get('user');
  const pages = await ensureStarterNote(user.id, resolveLocale(c.req.header('accept-language')));
  return c.json({ pages });
});

notesRouter.get('/search', async (c) => {
  const user = c.get('user');
  const q = (c.req.query('q') ?? '').trim();
  if (!q) return c.json({ pageIds: [] });

  const pattern = `%${q}%`;
  const [matchedPages, userPages] = await Promise.all([
    db
      .select({ id: notePages.id })
      .from(notePages)
      .where(and(eq(notePages.userId, user.id), ilike(notePages.title, pattern))),
    db.select({ id: notePages.id }).from(notePages).where(eq(notePages.userId, user.id)),
  ]);

  const idSet = new Set(matchedPages.map((p) => p.id));
  const userPageIds = userPages.map((p) => p.id);

  if (userPageIds.length > 0) {
    const matchedBlocks = await db
      .select({ pageId: noteBlocks.pageId })
      .from(noteBlocks)
      .where(
        and(
          inArray(noteBlocks.pageId, userPageIds),
          or(ilike(noteBlocks.content, pattern), ilike(noteBlocks.toggleBody, pattern)),
        ),
      );

    for (const b of matchedBlocks) {
      idSet.add(b.pageId);
    }
  }

  return c.json({ pageIds: Array.from(idSet) });
});

notesRouter.post(
  '/pages',
  zValidator(
    'json',
    z.object({
      parentId: z.string().nullable().optional(),
      title: z.string().optional(),
      icon: z.string().optional(),
      coverColor: z.string().nullable().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    if (body.parentId && !(await assertPageOwner(body.parentId, user.id))) {
      return apiError(c, 'Родительская страница не найдена', 404);
    }
    const existing = await db.select().from(notePages).where(eq(notePages.userId, user.id));
    const maxPos = existing.reduce((acc, p) => Math.max(acc, p.position), -1);
    const ts = nowIso();
    const id = createId();

    const [created] = await db
      .insert(notePages)
      .values({
        id,
        userId: user.id,
        parentId: body.parentId ?? null,
        title: body.title ?? '',
        icon: body.icon ?? 'notes',
        isFavorite: false,
        coverColor: body.coverColor ?? null,
        fullWidth: false,
        position: maxPos + 1,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    await db.insert(noteBlocks).values({
      id: createId(),
      pageId: id,
      type: 'paragraph',
      content: '',
      checked: false,
      collapsed: false,
      toggleBody: '',
      indentLevel: 0,
      blockColor: null,
      linkedPageId: null,
      position: 0,
      updatedAt: ts,
    });

    return c.json({ page: created }, 201);
  },
);

notesRouter.patch(
  '/pages/:id',
  zValidator(
    'json',
    z.object({
      title: z.string().optional(),
      icon: z.string().optional(),
      isFavorite: z.boolean().optional(),
      coverColor: z.string().nullable().optional(),
      fullWidth: z.boolean().optional(),
      parentId: z.string().nullable().optional(),
      position: z.number().int().min(0).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    const patch: Partial<typeof notePages.$inferInsert> = { updatedAt: nowIso() };
    if (body.title !== undefined) patch.title = body.title;
    if (body.icon !== undefined) patch.icon = body.icon;
    if (body.isFavorite !== undefined) patch.isFavorite = body.isFavorite;
    if (body.coverColor !== undefined) patch.coverColor = body.coverColor;
    if (body.fullWidth !== undefined) patch.fullWidth = body.fullWidth;
    if (body.parentId !== undefined) {
      if (body.parentId !== null) {
        if (body.parentId === id || !(await assertPageOwner(body.parentId, user.id))) {
          return apiError(c, 'Родительская страница не найдена', 400);
        }
      }
      patch.parentId = body.parentId;
    }
    if (body.position !== undefined) patch.position = body.position;

    const [updated] = await db
      .update(notePages)
      .set(patch)
      .where(and(eq(notePages.id, id), eq(notePages.userId, user.id)))
      .returning();

    if (!updated) return apiError(c, 'Страница не найдена', 404);
    return c.json({ page: updated });
  },
);

notesRouter.post('/pages/:id/duplicate', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [src] = await db
    .select()
    .from(notePages)
    .where(and(eq(notePages.id, id), eq(notePages.userId, user.id)))
    .limit(1);
  if (!src) return apiError(c, 'Страница не найдена', 404);

  const srcBlocks = await db
    .select()
    .from(noteBlocks)
    .where(eq(noteBlocks.pageId, id))
    .orderBy(asc(noteBlocks.position));

  const newId = createId();
  const ts = nowIso();
  const [created] = await db
    .insert(notePages)
    .values({
      id: newId,
      userId: user.id,
      parentId: src.parentId,
      title: src.title
        ? t(resolveLocale(c.req.header('accept-language')), '{title} (копия)', { title: src.title })
        : t(resolveLocale(c.req.header('accept-language')), 'Копия'),
      icon: src.icon,
      isFavorite: false,
      coverColor: src.coverColor,
      fullWidth: src.fullWidth,
      position: src.position + 1,
      createdAt: ts,
      updatedAt: ts,
    })
    .returning();

  if (srcBlocks.length > 0) {
    await db.insert(noteBlocks).values(
      srcBlocks.map((b, idx) => ({
        id: createId(),
        pageId: newId,
        type: b.type,
        content: b.content,
        checked: b.checked,
        collapsed: b.collapsed,
        toggleBody: b.toggleBody,
        indentLevel: b.indentLevel,
        blockColor: b.blockColor,
        linkedPageId: null,
        position: idx,
        updatedAt: ts,
      })),
    );
  }

  return c.json({ page: created }, 201);
});

notesRouter.put(
  '/pages/:id/move',
  zValidator(
    'json',
    z.object({
      targetParentId: z.string().nullable(),
      targetIndex: z.number().int().min(0).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const { targetParentId, targetIndex } = c.req.valid('json');

    if (targetParentId !== null) {
      if (targetParentId === id || !(await assertPageOwner(targetParentId, user.id))) {
        return apiError(c, 'Целевая страница не найдена', 400);
      }
    }

    await db
      .update(notePages)
      .set({
        parentId: targetParentId,
        position: targetIndex ?? 0,
        updatedAt: nowIso(),
      })
      .where(and(eq(notePages.id, id), eq(notePages.userId, user.id)));

    return c.json({ ok: true });
  },
);

notesRouter.delete('/pages/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const all = await db.select().from(notePages).where(eq(notePages.userId, user.id));
  const toDelete = new Set<string>([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of all) {
      if (p.parentId && toDelete.has(p.parentId) && !toDelete.has(p.id)) {
        toDelete.add(p.id);
        changed = true;
      }
    }
  }
  await db.transaction(async (tx) => {
    for (const pid of toDelete) {
      await tx.delete(notePages).where(and(eq(notePages.id, pid), eq(notePages.userId, user.id)));
    }
  });
  return c.json({ ok: true });
});

notesRouter.get('/pages/:id/blocks', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [page] = await db
    .select()
    .from(notePages)
    .where(and(eq(notePages.id, id), eq(notePages.userId, user.id)))
    .limit(1);
  if (!page) return apiError(c, 'Страница не найдена', 404);

  const blocks = await db
    .select()
    .from(noteBlocks)
    .where(eq(noteBlocks.pageId, id))
    .orderBy(asc(noteBlocks.position));

  return c.json({ blocks });
});

notesRouter.put(
  '/pages/:id/blocks',
  zValidator(
    'json',
    z.object({
      blocks: z.array(
        z.object({
          id: z.string().min(1),
          type: z.string(),
          content: z.string(),
          checked: z.boolean(),
          collapsed: z.boolean(),
          toggleBody: z.string(),
          indentLevel: z.number().int().min(0).max(4).default(0),
          blockColor: z.string().nullable().optional(),
          linkedPageId: z.string().nullable().optional(),
          position: z.number().int().min(0),
        }),
      ),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const [page] = await db
      .select()
      .from(notePages)
      .where(and(eq(notePages.id, id), eq(notePages.userId, user.id)))
      .limit(1);
    if (!page) return apiError(c, 'Страница не найдена', 404);

    const { blocks } = c.req.valid('json');
    const linkedIds = Array.from(
      new Set(blocks.map((b) => b.linkedPageId).filter((v): v is string => Boolean(v))),
    );
    for (const lid of linkedIds) {
      if (!(await assertPageOwner(lid, user.id))) {
        return apiError(c, 'Связанная страница не найдена', 400);
      }
    }
    const ts = nowIso();

    await db.transaction(async (tx) => {
      await tx.delete(noteBlocks).where(eq(noteBlocks.pageId, id));
      if (blocks.length > 0) {
        await tx.insert(noteBlocks).values(
          blocks.map((b, idx) => ({
            id: b.id,
            pageId: id,
            type: b.type,
            content: b.content,
            checked: b.checked,
            collapsed: b.collapsed,
            toggleBody: b.toggleBody,
            indentLevel: b.indentLevel,
            blockColor: b.blockColor ?? null,
            linkedPageId: b.linkedPageId ?? null,
            position: idx,
            updatedAt: ts,
          })),
        );
      }
      await tx.update(notePages).set({ updatedAt: ts }).where(eq(notePages.id, id));
    });

    return c.json({ ok: true });
  },
);

export { notesRouter };
