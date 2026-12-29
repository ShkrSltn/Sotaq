import crypto from 'node:crypto';

import { zValidator } from '@hono/zod-validator';
import { and, eq, lt, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { habits, kanbanBoards, noteImages, notePages, todoLists } from '../db/schema.js';
import { apiError } from '../i18n/index.js';
import { nowIso } from '../lib/id.js';
import { type AppEnv, requireAuth } from '../middleware/auth.js';

const UNUSED_FOR = 24 * 60 * 60 * 1000;

/** The type is read from the bytes, never taken from the client. */
function imageType(data: Buffer): string | null {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
  return null;
}

export const noteImagesRouter = new Hono<AppEnv>();

// No sign-in here: <img> cannot send a token. The long random id is what protects the image.
noteImagesRouter.get('/:id', async (c) => {
  const [image] = await db
    .select({ type: noteImages.type, data: noteImages.data })
    .from(noteImages)
    .where(eq(noteImages.id, c.req.param('id')))
    .limit(1);
  if (!image) return c.body(null, 404);
  return c.body(new Uint8Array(image.data), 200, {
    'Content-Type': image.type,
    'Cache-Control': 'private, max-age=31536000, immutable',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
});

noteImagesRouter.post(
  '/',
  requireAuth,
  zValidator('json', z.object({ data: z.string().min(1) })),
  async (c) => {
    const user = c.get('user');
    const data = Buffer.from(c.req.valid('json').data, 'base64');
    const type = imageType(data);
    if (!type) return apiError(c, 'Этот файл не похож на изображение', 400);

    // Images nothing has used for a day: replaced covers and icons, pages deleted for good
    const file = sql`'file:' || ${noteImages.id}`;
    await db.delete(noteImages).where(
      and(
        eq(noteImages.userId, user.id),
        lt(noteImages.createdAt, new Date(Date.now() - UNUSED_FOR).toISOString()),
        sql`not exists (
          select 1 from ${notePages}
          where ${notePages.userId} = ${user.id}
            and (${notePages.icon} = ${file} or split_part(${notePages.coverColor}, '#', 1) = ${file})
        )`,
        ...[habits, kanbanBoards, todoLists].map(
          (table) =>
            sql`not exists (select 1 from ${table} where ${table.userId} = ${user.id} and ${table.icon} = ${file})`,
        ),
      ),
    );

    const id = crypto.randomBytes(24).toString('base64url');
    await db.insert(noteImages).values({ id, userId: user.id, type, data, createdAt: nowIso() });
    return c.json({ id }, 201);
  },
);
