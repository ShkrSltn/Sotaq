import { zValidator } from '@hono/zod-validator';
import { and, asc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { habitLogs, habits } from '../db/schema.js';
import { createId, nowIso } from '../lib/id.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';
import { apiError } from '../i18n/index.js';

const habitsRouter = new Hono<AppEnv>();
habitsRouter.use('*', requireAuth, requireFeature('habits'));

habitsRouter.get('/', async (c) => {
  const user = c.get('user');
  const [habitRows, logRows] = await Promise.all([
    db
      .select()
      .from(habits)
      .where(and(eq(habits.userId, user.id), eq(habits.archived, false)))
      .orderBy(asc(habits.position), asc(habits.createdAt)),
    db.select().from(habitLogs).where(eq(habitLogs.userId, user.id)),
  ]);

  const logsByHabit = new Map<string, { completedDates: string[]; dateCounts: Record<string, number> }>();
  const targetByHabit = new Map<string, number>(
    habitRows.map((h) => [h.id, Math.max(1, h.targetPerDay ?? 1)]),
  );

  for (const log of logRows) {
    const entry = logsByHabit.get(log.habitId) ?? { completedDates: [], dateCounts: {} };
    const cnt = Math.max(1, log.count ?? 1);
    entry.dateCounts[log.dateKey] = cnt;
    const target = targetByHabit.get(log.habitId) ?? 1;
    if (cnt >= target) {
      entry.completedDates.push(log.dateKey);
    }
    logsByHabit.set(log.habitId, entry);
  }

  return c.json({
    habits: habitRows.map((h) => {
      const entry = logsByHabit.get(h.id);
      return {
        ...h,
        targetPerDay: Math.max(1, h.targetPerDay ?? 1),
        completedDates: entry?.completedDates ?? [],
        dateCounts: entry?.dateCounts ?? {},
      };
    }),
  });
});

habitsRouter.post(
  '/',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(120),
      description: z.string().max(1000).optional(),
      color: z.string().optional(),
      icon: z.string().optional(),
      targetPerWeek: z.number().int().min(1).max(7).optional(),
      targetPerDay: z.number().int().min(1).max(20).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const existing = await db.select().from(habits).where(eq(habits.userId, user.id));
    const maxPos = existing.reduce((acc, h) => Math.max(acc, h.position), -1);
    const ts = nowIso();

    const [created] = await db
      .insert(habits)
      .values({
        id: createId(),
        userId: user.id,
        title: body.title,
        description: (body.description ?? '').trim(),
        color: body.color ?? '#3B82F6',
        icon: body.icon ?? 'checkCircle',
        targetPerWeek: body.targetPerWeek ?? 7,
        targetPerDay: body.targetPerDay ?? 1,
        position: maxPos + 1,
        archived: false,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ habit: { ...created, completedDates: [], dateCounts: {} } }, 201);
  },
);

habitsRouter.patch(
  '/:id',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(120).optional(),
      description: z.string().max(1000).optional(),
      color: z.string().optional(),
      icon: z.string().optional(),
      targetPerWeek: z.number().int().min(1).max(7).optional(),
      targetPerDay: z.number().int().min(1).max(20).optional(),
      archived: z.boolean().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    const patch: Partial<typeof habits.$inferInsert> = { updatedAt: nowIso() };
    if (body.title !== undefined) patch.title = body.title;
    if (body.description !== undefined) patch.description = body.description.trim();
    if (body.color !== undefined) patch.color = body.color;
    if (body.icon !== undefined) patch.icon = body.icon;
    if (body.targetPerWeek !== undefined) patch.targetPerWeek = body.targetPerWeek;
    if (body.targetPerDay !== undefined) patch.targetPerDay = body.targetPerDay;
    if (body.archived !== undefined) patch.archived = body.archived;

    const [updated] = await db
      .update(habits)
      .set(patch)
      .where(and(eq(habits.id, id), eq(habits.userId, user.id)))
      .returning();

    if (!updated) return apiError(c, 'Привычка не найдена', 404);
    return c.json({ habit: updated });
  },
);

habitsRouter.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db.delete(habits).where(and(eq(habits.id, id), eq(habits.userId, user.id)));
  return c.json({ ok: true });
});

habitsRouter.put(
  '/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(habits)
          .set({ position: i })
          .where(and(eq(habits.id, orderedIds[i]), eq(habits.userId, user.id)));
      }
    });
    return c.json({ ok: true });
  },
);

habitsRouter.post(
  '/:id/toggle-log',
  zValidator(
    'json',
    z.object({
      dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      delta: z.number().int().min(-20).max(20).optional(),
      count: z.number().int().min(0).max(20).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const habitId = c.req.param('id');
    const { dateKey, delta, count: explicitCount } = c.req.valid('json');

    const [habit] = await db
      .select()
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, user.id)))
      .limit(1);
    if (!habit) return apiError(c, 'Привычка не найдена', 404);

    const targetPerDay = Math.max(1, habit.targetPerDay ?? 1);
    const existing = await db
      .select()
      .from(habitLogs)
      .where(and(eq(habitLogs.habitId, habitId), eq(habitLogs.dateKey, dateKey)))
      .limit(1);

    const prevCount = existing.length > 0 ? Math.max(1, existing[0].count ?? 1) : 0;
    let nextCount: number;
    if (explicitCount !== undefined) {
      nextCount = Math.max(0, Math.min(targetPerDay, explicitCount));
    } else if (delta !== undefined) {
      nextCount = Math.max(0, Math.min(targetPerDay, prevCount + delta));
    } else {
      // Default tap cycles 0 -> 1 -> ... -> targetPerDay -> 0
      nextCount = prevCount >= targetPerDay ? 0 : prevCount + 1;
    }

    if (nextCount <= 0) {
      if (existing.length > 0) {
        await db.delete(habitLogs).where(eq(habitLogs.id, existing[0].id));
      }
      return c.json({ completed: false, count: 0, targetPerDay });
    }

    if (existing.length > 0) {
      await db
        .update(habitLogs)
        .set({ count: nextCount })
        .where(eq(habitLogs.id, existing[0].id));
    } else {
      await db.insert(habitLogs).values({
        id: createId(),
        habitId,
        userId: user.id,
        dateKey,
        count: nextCount,
        createdAt: nowIso(),
      });
    }
    return c.json({
      completed: nextCount >= targetPerDay,
      count: nextCount,
      targetPerDay,
    });
  },
);

habitsRouter.post(
  '/set-all-for-date',
  zValidator(
    'json',
    z.object({
      dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      completed: z.boolean(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const { dateKey, completed } = c.req.valid('json');

    if (!completed) {
      await db
        .delete(habitLogs)
        .where(and(eq(habitLogs.userId, user.id), eq(habitLogs.dateKey, dateKey)));
      return c.json({ ok: true });
    }

    const activeHabits = await db
      .select()
      .from(habits)
      .where(and(eq(habits.userId, user.id), eq(habits.archived, false)));

    const ts = nowIso();
    if (activeHabits.length > 0) {
      await db.transaction(async (tx) => {
        for (const h of activeHabits) {
          const target = Math.max(1, h.targetPerDay ?? 1);
          await tx
            .insert(habitLogs)
            .values({
              id: createId(),
              habitId: h.id,
              userId: user.id,
              dateKey,
              count: target,
              createdAt: ts,
            })
            .onConflictDoUpdate({
              target: [habitLogs.habitId, habitLogs.dateKey],
              set: { count: target },
            });
        }
      });
    }
    return c.json({ ok: true });
  },
);

habitsRouter.post(
  '/restore-snapshot',
  zValidator(
    'json',
    z.object({
      habits: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          description: z.string().default(''),
          color: z.string(),
          icon: z.string(),
          targetPerWeek: z.number().int(),
          targetPerDay: z.number().int().min(1).max(20).optional().default(1),
          position: z.number().int(),
          archived: z.boolean(),
          createdAt: z.string(),
          updatedAt: z.string(),
        }),
      ),
      logs: z.array(
        z.object({
          id: z.string(),
          habitId: z.string(),
          dateKey: z.string(),
          count: z.number().int().min(1).max(20).optional().default(1),
          createdAt: z.string(),
        }),
      ),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const snap = c.req.valid('json');
    await db.transaction(async (tx) => {
      await tx.delete(habitLogs).where(eq(habitLogs.userId, user.id));
      await tx.delete(habits).where(eq(habits.userId, user.id));

      if (snap.habits.length > 0) {
        await tx.insert(habits).values(
          snap.habits.map((h) => ({
            id: h.id,
            userId: user.id,
            title: h.title,
            description: h.description,
            color: h.color,
            icon: h.icon,
            targetPerWeek: h.targetPerWeek,
            targetPerDay: h.targetPerDay ?? 1,
            position: h.position,
            archived: h.archived,
            createdAt: h.createdAt,
            updatedAt: h.updatedAt,
          })),
        );
      }
      if (snap.logs.length > 0) {
        await tx.insert(habitLogs).values(
          snap.logs.map((l) => ({
            id: l.id,
            habitId: l.habitId,
            userId: user.id,
            dateKey: l.dateKey,
            count: l.count ?? 1,
            createdAt: l.createdAt,
          })),
        );
      }
    });
    return c.json({ ok: true });
  },
);

export { habitsRouter };
