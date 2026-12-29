import { zValidator } from '@hono/zod-validator';
import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { noteBlocks, notePages } from '../db/schema.js';
import { createId, nowIso } from '../lib/id.js';
import {
  blocksToDoc,
  docToText,
  type DocNode,
  emptyDoc,
  linkedPageIds,
  snippetAround,
} from '../lib/note-doc.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';
import { apiError, resolveLocale, t } from '../i18n/index.js';

const TRASH_DAYS = 30;
const SEARCH_LIMIT = 30;

const notesRouter = new Hono<AppEnv>();
notesRouter.use('*', requireAuth, requireFeature('notes'));

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Page fields for lists. The document itself is loaded separately: it can be large. */
const pageFields = {
  id: notePages.id,
  userId: notePages.userId,
  parentId: notePages.parentId,
  title: notePages.title,
  icon: notePages.icon,
  isFavorite: notePages.isFavorite,
  coverColor: notePages.coverColor,
  fullWidth: notePages.fullWidth,
  position: notePages.position,
  createdAt: notePages.createdAt,
  updatedAt: notePages.updatedAt,
};

async function assertPageOwner(pageId: string, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: notePages.id })
    .from(notePages)
    .where(and(eq(notePages.id, pageId), eq(notePages.userId, userId), isNull(notePages.deletedAt)))
    .limit(1);
  return Boolean(row);
}

/** First block of a page that app versions without the rich text editor can still open and save. */
const legacyParagraph = (pageId: string, content: string) => ({
  id: createId(),
  pageId,
  type: 'paragraph',
  content,
  position: 0,
  updatedAt: nowIso(),
});

async function loadLegacyDoc(pageId: string): Promise<DocNode> {
  const blocks = await db
    .select()
    .from(noteBlocks)
    .where(eq(noteBlocks.pageId, pageId))
    .orderBy(asc(noteBlocks.position));
  return blocksToDoc(blocks);
}

/** Puts a page at `index` among its new siblings and renumbers them. */
async function placePage(
  tx: Tx,
  userId: string,
  pageId: string,
  parentId: string | null,
  index?: number,
) {
  const siblings = await tx
    .select({ id: notePages.id, position: notePages.position })
    .from(notePages)
    .where(
      and(
        eq(notePages.userId, userId),
        parentId === null ? isNull(notePages.parentId) : eq(notePages.parentId, parentId),
        isNull(notePages.deletedAt),
        ne(notePages.id, pageId),
      ),
    )
    .orderBy(asc(notePages.position), asc(notePages.createdAt));

  const order: { id: string; position: number }[] = [...siblings];
  order.splice(Math.min(index ?? order.length, order.length), 0, { id: pageId, position: -1 });
  for (const [position, sibling] of order.entries()) {
    if (sibling.position !== position) {
      await tx.update(notePages).set({ position }).where(eq(notePages.id, sibling.id));
    }
  }
}

type TreeRow = { id: string; parentId: string | null; deletedAt: string | null };

/** The page and everything nested in it, as long as `follow` accepts the nested page. */
function collectSubtree(rows: TreeRow[], rootId: string, follow: (row: TreeRow) => boolean) {
  const byParent = new Map<string, TreeRow[]>();
  for (const row of rows) {
    if (row.parentId) byParent.set(row.parentId, [...(byParent.get(row.parentId) ?? []), row]);
  }
  const ids = new Set([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    for (const child of byParent.get(queue.pop()!) ?? []) {
      if (!ids.has(child.id) && follow(child)) {
        ids.add(child.id);
        queue.push(child.id);
      }
    }
  }
  return ids;
}

function loadTree(executor: Tx | typeof db, userId: string): Promise<TreeRow[]> {
  return executor
    .select({ id: notePages.id, parentId: notePages.parentId, deletedAt: notePages.deletedAt })
    .from(notePages)
    .where(eq(notePages.userId, userId));
}

async function ensureStarterPage(userId: string, locale: ReturnType<typeof resolveLocale>) {
  const [known] = await db
    .select({ id: notePages.id })
    .from(notePages)
    .where(eq(notePages.userId, userId))
    .limit(1);
  if (known) return;

  const ts = nowIso();
  const pageId = createId();
  await db.insert(notePages).values({
    id: pageId,
    userId,
    title: t(locale, 'Добро пожаловать в Тетрадь'),
    createdAt: ts,
    updatedAt: ts,
  });
  await db.insert(noteBlocks).values(
    legacyParagraph(
      pageId,
      t(locale, 'Пишите мысли, конспекты и планы. Нажмите / чтобы вставить блок.'),
    ),
  );
}

notesRouter.get('/pages', async (c) => {
  const user = c.get('user');
  await ensureStarterPage(user.id, resolveLocale(c.req.header('accept-language')));
  const pages = await db
    .select(pageFields)
    .from(notePages)
    .where(and(eq(notePages.userId, user.id), isNull(notePages.deletedAt)))
    .orderBy(asc(notePages.position), asc(notePages.createdAt));
  return c.json({ pages });
});

notesRouter.get('/search', async (c) => {
  const user = c.get('user');
  const q = (c.req.query('q') ?? '').trim();
  if (!q) return c.json({ pageIds: [], results: [] });

  const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const live = and(eq(notePages.userId, user.id), isNull(notePages.deletedAt));

  const [pages, blocks] = await Promise.all([
    db
      .select({
        id: notePages.id,
        title: notePages.title,
        text: notePages.contentText,
        updatedAt: notePages.updatedAt,
      })
      .from(notePages)
      .where(and(live, or(ilike(notePages.title, pattern), ilike(notePages.contentText, pattern))))
      .orderBy(desc(notePages.updatedAt)),
    // Pages that were not saved in the new editor yet
    db
      .select({
        id: notePages.id,
        title: notePages.title,
        content: noteBlocks.content,
        toggleBody: noteBlocks.toggleBody,
        updatedAt: notePages.updatedAt,
      })
      .from(noteBlocks)
      .innerJoin(notePages, eq(notePages.id, noteBlocks.pageId))
      .where(
        and(
          live,
          isNull(notePages.content),
          or(ilike(noteBlocks.content, pattern), ilike(noteBlocks.toggleBody, pattern)),
        ),
      )
      .orderBy(asc(noteBlocks.position)),
  ]);

  const found = new Map<string, { inTitle: boolean; snippet: string | null; updatedAt: string }>();
  const add = (id: string, title: string, text: string, updatedAt: string) => {
    const known = found.get(id);
    if (known?.snippet) return;
    found.set(id, {
      inTitle: title.toLowerCase().includes(q.toLowerCase()),
      snippet: snippetAround(text, q),
      updatedAt,
    });
  };
  for (const page of pages) add(page.id, page.title, page.text, page.updatedAt);
  for (const block of blocks) {
    add(block.id, block.title, `${block.content}\n${block.toggleBody}`, block.updatedAt);
  }

  const results = [...found]
    .sort(
      ([, a], [, b]) =>
        Number(b.inTitle) - Number(a.inTitle) || b.updatedAt.localeCompare(a.updatedAt),
    )
    .slice(0, SEARCH_LIMIT)
    .map(([pageId, { snippet }]) => ({ pageId, snippet }));

  return c.json({ pageIds: results.map((r) => r.pageId), results });
});

notesRouter.post(
  '/pages',
  zValidator(
    'json',
    z.object({
      /**
       * Generated by the client so that a new page opens without waiting for the server.
       * Only the rich text editor sends it: without it the page stays in the legacy block format.
       */
      id: z.string().regex(/^[\w-]{8,64}$/).optional(),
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
    const ts = nowIso();
    const id = body.id ?? createId();
    const parentId = body.parentId ?? null;

    const page = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(notePages)
        .values({
          id,
          userId: user.id,
          parentId,
          title: body.title ?? '',
          icon: body.icon ?? 'notes',
          coverColor: body.coverColor ?? null,
          content: body.id ? emptyDoc() : null,
          createdAt: ts,
          updatedAt: ts,
        })
        .onConflictDoNothing()
        .returning({ id: notePages.id });
      if (created) {
        await placePage(tx, user.id, id, parentId);
        if (!body.id) await tx.insert(noteBlocks).values(legacyParagraph(id, ''));
      }
      // A repeated request returns the page made by the first one
      const [row] = await tx
        .select(pageFields)
        .from(notePages)
        .where(and(eq(notePages.id, id), eq(notePages.userId, user.id)));
      return row;
    });
    if (!page) return apiError(c, 'Страница не найдена', 404);
    return c.json({ page }, 201);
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
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const patch = c.req.valid('json');
    const [updated] = await db
      .update(notePages)
      .set({
        ...patch,
        updatedAt: nowIso(),
        // The title is saved together with the text, so an editor open elsewhere must notice
        ...(patch.title !== undefined ? { revision: sql`${notePages.revision} + 1` } : null),
      })
      .where(and(eq(notePages.id, c.req.param('id')), eq(notePages.userId, user.id)))
      .returning(pageFields);

    if (!updated) return apiError(c, 'Страница не найдена', 404);
    return c.json({ page: updated });
  },
);

notesRouter.get('/pages/:id/content', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [page] = await db
    .select({
      title: notePages.title,
      content: notePages.content,
      revision: notePages.revision,
    })
    .from(notePages)
    .where(and(eq(notePages.id, id), eq(notePages.userId, user.id), isNull(notePages.deletedAt)))
    .limit(1);
  if (!page) return apiError(c, 'Страница не найдена', 404);
  return c.json({ ...page, content: page.content ?? (await loadLegacyDoc(id)) });
});

const docNode: z.ZodType<DocNode> = z.lazy(() =>
  z.object({
    type: z.string().min(1).max(40),
    attrs: z.record(z.string(), z.unknown()).optional(),
    content: z.array(docNode).optional(),
    // Postgres JSON cannot store the null character
    text: z.string().transform((text) => text.replaceAll('\0', '')).optional(),
    marks: z
      .array(
        z.object({
          type: z.string().min(1).max(40),
          attrs: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .optional(),
  }),
);

notesRouter.put(
  '/pages/:id/content',
  zValidator(
    'json',
    z.object({
      baseRevision: z.number().int().min(0),
      title: z.string().max(500),
      content: docNode.refine((doc) => doc.type === 'doc'),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const { baseRevision, title, content } = c.req.valid('json');

    // A link to a page deleted for good is fine, a link to someone else's page is not
    const links = linkedPageIds(content);
    if (links.length > 0) {
      const [foreign] = await db
        .select({ id: notePages.id })
        .from(notePages)
        .where(and(inArray(notePages.id, links), ne(notePages.userId, user.id)))
        .limit(1);
      if (foreign) return apiError(c, 'Связанная страница не найдена', 400);
    }

    const own = and(eq(notePages.id, id), eq(notePages.userId, user.id));
    const updatedAt = nowIso();
    const [saved] = await db
      .update(notePages)
      .set({
        title,
        content,
        contentText: docToText(content),
        revision: baseRevision + 1,
        updatedAt,
      })
      .where(and(own, eq(notePages.revision, baseRevision)))
      .returning({ revision: notePages.revision });
    if (saved) return c.json({ revision: saved.revision, updatedAt });

    const [current] = await db
      .select({
        revision: notePages.revision,
        updatedAt: notePages.updatedAt,
        same: sql<boolean>`${notePages.content} = ${JSON.stringify(content)}::jsonb and ${notePages.title} = ${title}`,
      })
      .from(notePages)
      .where(own);
    if (!current) return apiError(c, 'Страница не найдена', 404);
    // The previous attempt was saved, only its answer got lost
    if (current.same) return c.json({ revision: current.revision, updatedAt: current.updatedAt });
    return apiError(c, 'Страница изменена на другом устройстве', 409);
  },
);

notesRouter.post('/pages/:id/duplicate', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const locale = resolveLocale(c.req.header('accept-language'));
  const [src] = await db
    .select()
    .from(notePages)
    .where(and(eq(notePages.id, id), eq(notePages.userId, user.id), isNull(notePages.deletedAt)))
    .limit(1);
  if (!src) return apiError(c, 'Страница не найдена', 404);

  const newId = createId();
  const ts = nowIso();
  const page = await db.transaction(async (tx) => {
    await tx.insert(notePages).values({
      id: newId,
      userId: user.id,
      parentId: src.parentId,
      title: src.title ? t(locale, '{title} (копия)', { title: src.title }) : t(locale, 'Копия'),
      icon: src.icon,
      coverColor: src.coverColor,
      fullWidth: src.fullWidth,
      content: src.content,
      contentText: src.contentText,
      createdAt: ts,
      updatedAt: ts,
    });
    if (!src.content) {
      const blocks = await tx.select().from(noteBlocks).where(eq(noteBlocks.pageId, id));
      if (blocks.length > 0) {
        await tx
          .insert(noteBlocks)
          .values(blocks.map((b) => ({ ...b, id: createId(), pageId: newId, updatedAt: ts })));
      }
    }
    const siblings = await tx
      .select({ id: notePages.id })
      .from(notePages)
      .where(
        and(
          eq(notePages.userId, user.id),
          src.parentId === null ? isNull(notePages.parentId) : eq(notePages.parentId, src.parentId),
          isNull(notePages.deletedAt),
          ne(notePages.id, newId),
        ),
      )
      .orderBy(asc(notePages.position), asc(notePages.createdAt));
    await placePage(tx, user.id, newId, src.parentId, siblings.findIndex((p) => p.id === id) + 1);
    const [row] = await tx.select(pageFields).from(notePages).where(eq(notePages.id, newId));
    return row;
  });

  return c.json({ page }, 201);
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

    const outcome = await db.transaction(async (tx) => {
      const rows = await loadTree(tx, user.id);
      const isLive = (pageId: string) => rows.some((r) => r.id === pageId && !r.deletedAt);
      if (!isLive(id)) return 'missing' as const;
      if (targetParentId !== null) {
        if (!isLive(targetParentId)) return 'no-target' as const;
        if (collectSubtree(rows, id, () => true).has(targetParentId)) return 'cycle' as const;
      }
      await tx.update(notePages).set({ parentId: targetParentId }).where(eq(notePages.id, id));
      await placePage(tx, user.id, id, targetParentId, targetIndex);
      return 'moved' as const;
    });

    if (outcome === 'missing') return apiError(c, 'Страница не найдена', 404);
    if (outcome === 'no-target') return apiError(c, 'Целевая страница не найдена', 400);
    if (outcome === 'cycle') return apiError(c, 'Нельзя перенести страницу внутрь неё самой', 400);
    return c.json({ ok: true });
  },
);

/** Moves the page and its nested pages to the trash. Pages of one deletion share `deletedAt`. */
notesRouter.delete('/pages/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db.transaction(async (tx) => {
    const rows = await loadTree(tx, user.id);
    if (!rows.some((r) => r.id === id && !r.deletedAt)) return;
    const ids = collectSubtree(rows, id, (row) => !row.deletedAt);
    await tx
      .update(notePages)
      .set({ deletedAt: nowIso() })
      .where(and(eq(notePages.userId, user.id), inArray(notePages.id, [...ids])));
  });
  return c.json({ ok: true });
});

notesRouter.post('/pages/:id/restore', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const restored = await db.transaction(async (tx) => {
    const rows = await loadTree(tx, user.id);
    const root = rows.find((r) => r.id === id);
    if (!root) return false;
    if (!root.deletedAt) return true;
    const ids = collectSubtree(rows, id, (row) => row.deletedAt === root.deletedAt);
    await tx.update(notePages).set({ deletedAt: null }).where(inArray(notePages.id, [...ids]));
    const parentAlive = rows.some((r) => r.id === root.parentId && !r.deletedAt);
    if (root.parentId && !parentAlive) {
      await tx.update(notePages).set({ parentId: null }).where(eq(notePages.id, id));
      await placePage(tx, user.id, id, null);
    }
    return true;
  });
  if (!restored) return apiError(c, 'Страница не найдена', 404);
  return c.json({ ok: true });
});

notesRouter.get('/trash', async (c) => {
  const user = c.get('user');
  const cutoff = new Date(Date.now() - TRASH_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await db
    .delete(notePages)
    .where(and(eq(notePages.userId, user.id), lt(notePages.deletedAt, cutoff)));

  const rows = await db
    .select({ ...pageFields, deletedAt: notePages.deletedAt })
    .from(notePages)
    .where(and(eq(notePages.userId, user.id), isNotNull(notePages.deletedAt)))
    .orderBy(desc(notePages.deletedAt));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const pages = rows
    .filter((row) => byId.get(row.parentId ?? '')?.deletedAt !== row.deletedAt)
    .map((row) => ({
      ...row,
      nestedCount: collectSubtree(rows, row.id, (r) => r.deletedAt === row.deletedAt).size - 1,
    }));
  return c.json({ pages, keepDays: TRASH_DAYS });
});

notesRouter.delete('/trash/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db.transaction(async (tx) => {
    const rows = await loadTree(tx, user.id);
    const root = rows.find((r) => r.id === id);
    if (!root?.deletedAt) return;
    const ids = collectSubtree(rows, id, (row) => row.deletedAt === root.deletedAt);
    await tx
      .delete(notePages)
      .where(and(eq(notePages.userId, user.id), inArray(notePages.id, [...ids])));
  });
  return c.json({ ok: true });
});

// Legacy block API: kept for app versions released before the rich text editor.
notesRouter.get('/pages/:id/blocks', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [page] = await db
    .select({ id: notePages.id })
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

    const outcome = await db.transaction(async (tx) => {
      const [page] = await tx
        .select({ converted: sql<boolean>`${notePages.content} is not null` })
        .from(notePages)
        .where(and(eq(notePages.id, id), eq(notePages.userId, user.id)))
        .for('update');
      if (!page) return 'missing' as const;
      if (page.converted) return 'converted' as const;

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
      await tx
        .update(notePages)
        .set({ updatedAt: ts, revision: sql`${notePages.revision} + 1` })
        .where(eq(notePages.id, id));
      return 'saved' as const;
    });

    if (outcome === 'missing') return apiError(c, 'Страница не найдена', 404);
    if (outcome === 'converted') return apiError(c, 'Страница изменена на другом устройстве', 409);

    return c.json({ ok: true });
  },
);

export { notesRouter };
