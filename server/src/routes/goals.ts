import { zValidator } from '@hono/zod-validator';
import { and, asc, desc, eq, like } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import {
  focusSessions,
  habitLogs,
  habits,
  languages,
  vocabWords,
  yearlyAntiGoals,
  yearlyCheckins,
  yearlyGoals,
  yearlyPlans,
} from '../db/schema.js';
import { apiError } from '../i18n/index.js';
import { createId, nowIso } from '../lib/id.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';

const goalsRouter = new Hono<AppEnv>();
goalsRouter.use('*', requireAuth, requireFeature('goals'));

type StoredMilestone = { id: string; label: string; done: boolean };

function parseMilestones(raw: string | null | undefined): StoredMilestone[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (m): m is StoredMilestone =>
          Boolean(m) && typeof m.id === 'string' && typeof m.label === 'string',
      );
    }
  } catch {
    // ignore malformed json
  }
  return [];
}

function calcCleanDays(startedAtIso: string): number {
  const start = Date.parse(startedAtIso);
  if (Number.isNaN(start)) return 0;
  const diffMs = Date.now() - start;
  return Math.max(0, Math.floor(diffMs / 86_400_000));
}

function parseYearParam(raw: string): number | null {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 2020 || n > 2100) return null;
  return n;
}

async function ensurePlanForYear(userId: string, year: number) {
  const [existing] = await db
    .select()
    .from(yearlyPlans)
    .where(and(eq(yearlyPlans.userId, userId), eq(yearlyPlans.year, year)))
    .limit(1);
  if (existing) return existing;

  const ts = nowIso();
  const [created] = await db
    .insert(yearlyPlans)
    .values({
      id: createId(),
      userId,
      year,
      theme: '',
      createdAt: ts,
      updatedAt: ts,
    })
    .returning();
  return created;
}

// 1. List available years for user (ensures at least default target year exists)
goalsRouter.get('/years', async (c) => {
  const user = c.get('user');
  const existing = await db
    .select()
    .from(yearlyPlans)
    .where(eq(yearlyPlans.userId, user.id))
    .orderBy(desc(yearlyPlans.year));

  if (existing.length === 0) {
    const defaultYear = new Date().getFullYear();
    const created = await ensurePlanForYear(user.id, defaultYear);
    return c.json({ plans: [created] });
  }

  return c.json({ plans: existing });
});

// 2. Create a new year plan
goalsRouter.post(
  '/years',
  zValidator(
    'json',
    z.object({
      year: z.number().int().min(2020).max(2100),
      theme: z.string().max(240).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const existing = await ensurePlanForYear(user.id, body.year);
    if (body.theme !== undefined && body.theme !== existing.theme) {
      const [updated] = await db
        .update(yearlyPlans)
        .set({ theme: body.theme.trim(), updatedAt: nowIso() })
        .where(eq(yearlyPlans.id, existing.id))
        .returning();
      return c.json({ plan: updated }, 201);
    }
    return c.json({ plan: existing }, 201);
  },
);

// 3. Update year theme
goalsRouter.patch(
  '/years/:year',
  zValidator(
    'json',
    z.object({
      theme: z.string().max(240),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const year = parseYearParam(c.req.param('year'));
    if (!year) return apiError(c, 'Некорректный год', 400);
    const body = c.req.valid('json');
    const plan = await ensurePlanForYear(user.id, year);
    const [updated] = await db
      .update(yearlyPlans)
      .set({ theme: body.theme.trim(), updatedAt: nowIso() })
      .where(eq(yearlyPlans.id, plan.id))
      .returning();
    return c.json({ plan: updated });
  },
);

// 3b. Delete a year plan and all its data (only if user has > 1 year)
goalsRouter.delete('/years/:year', async (c) => {
  const user = c.get('user');
  const year = parseYearParam(c.req.param('year'));
  if (!year) return apiError(c, 'Некорректный год', 400);

  const allPlans = await db
    .select({ id: yearlyPlans.id, year: yearlyPlans.year })
    .from(yearlyPlans)
    .where(eq(yearlyPlans.userId, user.id));

  if (allPlans.length <= 1) {
    return apiError(c, 'Нельзя удалить единственный год', 400);
  }

  await db.transaction(async (tx) => {
    await tx
      .delete(yearlyGoals)
      .where(and(eq(yearlyGoals.userId, user.id), eq(yearlyGoals.year, year)));
    await tx
      .delete(yearlyAntiGoals)
      .where(and(eq(yearlyAntiGoals.userId, user.id), eq(yearlyAntiGoals.year, year)));
    await tx
      .delete(yearlyCheckins)
      .where(and(eq(yearlyCheckins.userId, user.id), eq(yearlyCheckins.year, year)));
    await tx
      .delete(yearlyPlans)
      .where(and(eq(yearlyPlans.userId, user.id), eq(yearlyPlans.year, year)));
  });

  return c.json({ ok: true });
});

// 4. Full year payload with live auto-linked progress from Habits / Languages / Focus
goalsRouter.get('/years/:year', async (c) => {
  const user = c.get('user');
  const year = parseYearParam(c.req.param('year'));
  if (!year) return apiError(c, 'Некорректный год', 400);

  const plan = await ensurePlanForYear(user.id, year);
  const yearPrefix = `${year}-%`;

  const [goalRows, antiRows, checkinRows, userHabits, userLanguages] = await Promise.all([
    db
      .select()
      .from(yearlyGoals)
      .where(and(eq(yearlyGoals.userId, user.id), eq(yearlyGoals.year, year)))
      .orderBy(asc(yearlyGoals.position), asc(yearlyGoals.createdAt)),
    db
      .select()
      .from(yearlyAntiGoals)
      .where(and(eq(yearlyAntiGoals.userId, user.id), eq(yearlyAntiGoals.year, year)))
      .orderBy(asc(yearlyAntiGoals.position), asc(yearlyAntiGoals.createdAt)),
    db
      .select()
      .from(yearlyCheckins)
      .where(and(eq(yearlyCheckins.userId, user.id), eq(yearlyCheckins.year, year)))
      .orderBy(desc(yearlyCheckins.weekNumber)),
    db
      .select({ id: habits.id, title: habits.title })
      .from(habits)
      .where(and(eq(habits.userId, user.id), eq(habits.archived, false)))
      .orderBy(asc(habits.position)),
    db
      .select({ id: languages.id, name: languages.name, code: languages.code })
      .from(languages)
      .where(eq(languages.userId, user.id))
      .orderBy(asc(languages.position)),
  ]);

  // Compute live auto-linked counts only when at least one goal uses that module
  const needsHabits = goalRows.some((g) => g.linkedModule === 'habits' && g.linkedRefId);
  const needsLang = goalRows.some((g) => g.linkedModule === 'language' && g.linkedRefId);
  const needsFocus = goalRows.some((g) => g.linkedModule === 'focus');

  const habitCountById = new Map<string, number>();
  const knownWordsByLangId = new Map<string, number>();
  let focusHoursYear = 0;

  await Promise.all([
    needsHabits
      ? db
          .select({ habitId: habitLogs.habitId })
          .from(habitLogs)
          .where(and(eq(habitLogs.userId, user.id), like(habitLogs.dateKey, yearPrefix)))
          .then((rows) => {
            for (const r of rows) {
              habitCountById.set(r.habitId, (habitCountById.get(r.habitId) ?? 0) + 1);
            }
          })
      : Promise.resolve(),
    needsLang
      ? db
          .select({ languageId: vocabWords.languageId })
          .from(vocabWords)
          .where(and(eq(vocabWords.userId, user.id), eq(vocabWords.status, 'known')))
          .then((rows) => {
            for (const r of rows) {
              knownWordsByLangId.set(
                r.languageId,
                (knownWordsByLangId.get(r.languageId) ?? 0) + 1,
              );
            }
          })
      : Promise.resolve(),
    needsFocus
      ? db
          .select({ elapsedSeconds: focusSessions.elapsedSeconds })
          .from(focusSessions)
          .where(
            and(
              eq(focusSessions.userId, user.id),
              eq(focusSessions.mode, 'focus'),
              like(focusSessions.endedAt, yearPrefix),
            ),
          )
          .then((rows) => {
            const totalSec = rows.reduce((sum, r) => sum + (r.elapsedSeconds || 0), 0);
            focusHoursYear = Math.round(totalSec / 3600);
          })
      : Promise.resolve(),
  ]);

  const enrichedGoals = goalRows.map((g) => {
    const milestones = parseMilestones(g.milestonesJson);
    let effectiveCurrent = g.currentValue;
    if (g.type === 'milestones') {
      effectiveCurrent = milestones.filter((m) => m.done).length;
    } else if (g.linkedModule === 'habits' && g.linkedRefId) {
      effectiveCurrent = habitCountById.get(g.linkedRefId) ?? 0;
    } else if (g.linkedModule === 'language' && g.linkedRefId) {
      effectiveCurrent = knownWordsByLangId.get(g.linkedRefId) ?? 0;
    } else if (g.linkedModule === 'focus') {
      effectiveCurrent = focusHoursYear;
    }

    return {
      id: g.id,
      year: g.year,
      title: g.title,
      type: g.type as 'counter' | 'milestones' | 'binary',
      currentValue: effectiveCurrent,
      targetValue: g.type === 'milestones' ? Math.max(1, milestones.length) : g.targetValue,
      unit: g.unit,
      milestones,
      done: g.done,
      linkedModule: (g.linkedModule as 'habits' | 'language' | 'focus' | null) ?? null,
      linkedRefId: g.linkedRefId ?? null,
      linkedLabel: g.linkedLabel,
      position: g.position,
      createdAt: g.createdAt,
      updatedAt: g.updatedAt,
    };
  });

  const enrichedAntiGoals = antiRows.map((a) => {
    const cleanDays = calcCleanDays(a.startedAt);
    return {
      id: a.id,
      year: a.year,
      rule: a.rule,
      startedAt: a.startedAt,
      cleanDays,
      bestStreakDays: Math.max(a.bestStreakDays, cleanDays),
      slipCount: a.slipCount,
      position: a.position,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    };
  });

  return c.json({
    plan,
    goals: enrichedGoals,
    antiGoals: enrichedAntiGoals,
    checkins: checkinRows,
    linkOptions: {
      habits: userHabits,
      languages: userLanguages,
    },
  });
});

// 5. Create Goal
const milestoneSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(200),
  done: z.boolean(),
});

goalsRouter.post(
  '/years/:year/goals',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(200),
      type: z.enum(['counter', 'milestones', 'binary']).default('counter'),
      currentValue: z.number().int().min(0).max(1_000_000).optional(),
      targetValue: z.number().int().min(1).max(1_000_000).optional(),
      unit: z.string().max(40).optional(),
      milestones: z.array(milestoneSchema).optional(),
      linkedModule: z.enum(['habits', 'language', 'focus']).nullable().optional(),
      linkedRefId: z.string().nullable().optional(),
      linkedLabel: z.string().max(120).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const year = parseYearParam(c.req.param('year'));
    if (!year) return apiError(c, 'Некорректный год', 400);
    await ensurePlanForYear(user.id, year);

    const body = c.req.valid('json');
    const existing = await db
      .select({ position: yearlyGoals.position })
      .from(yearlyGoals)
      .where(and(eq(yearlyGoals.userId, user.id), eq(yearlyGoals.year, year)));
    const maxPos = existing.reduce((acc, row) => Math.max(acc, row.position), -1);
    const ts = nowIso();

    const [created] = await db
      .insert(yearlyGoals)
      .values({
        id: createId(),
        userId: user.id,
        year,
        title: body.title,
        type: body.type,
        currentValue: body.currentValue ?? 0,
        targetValue: body.targetValue ?? (body.type === 'binary' ? 1 : 10),
        unit: (body.unit ?? '').trim(),
        milestonesJson: JSON.stringify(body.milestones ?? []),
        done: false,
        linkedModule: body.linkedModule ?? null,
        linkedRefId: body.linkedRefId ?? null,
        linkedLabel: (body.linkedLabel ?? '').trim(),
        position: maxPos + 1,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ goal: created }, 201);
  },
);

// 5b. Save the manual order of goals within a year
goalsRouter.put(
  '/years/:year/goals/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)).max(500) })),
  async (c) => {
    const user = c.get('user');
    const year = parseYearParam(c.req.param('year'));
    if (!year) return apiError(c, 'Некорректный год', 400);
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(yearlyGoals)
          .set({ position: i })
          .where(
            and(
              eq(yearlyGoals.id, orderedIds[i]),
              eq(yearlyGoals.userId, user.id),
              eq(yearlyGoals.year, year),
            ),
          );
      }
    });
    return c.json({ ok: true });
  },
);

// 6. Update Goal (progress, milestones, title, target, done, links)
goalsRouter.patch(
  '/goals/:id',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(200).optional(),
      type: z.enum(['counter', 'milestones', 'binary']).optional(),
      currentValue: z.number().int().min(0).max(1_000_000).optional(),
      targetValue: z.number().int().min(1).max(1_000_000).optional(),
      unit: z.string().max(40).optional(),
      milestones: z.array(milestoneSchema).optional(),
      done: z.boolean().optional(),
      linkedModule: z.enum(['habits', 'language', 'focus']).nullable().optional(),
      linkedRefId: z.string().nullable().optional(),
      linkedLabel: z.string().max(120).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    const patch: Partial<typeof yearlyGoals.$inferInsert> = { updatedAt: nowIso() };
    if (body.title !== undefined) patch.title = body.title;
    if (body.type !== undefined) patch.type = body.type;
    if (body.currentValue !== undefined) patch.currentValue = body.currentValue;
    if (body.targetValue !== undefined) patch.targetValue = body.targetValue;
    if (body.unit !== undefined) patch.unit = body.unit.trim();
    if (body.milestones !== undefined) patch.milestonesJson = JSON.stringify(body.milestones);
    if (body.done !== undefined) patch.done = body.done;
    if (body.linkedModule !== undefined) patch.linkedModule = body.linkedModule;
    if (body.linkedRefId !== undefined) patch.linkedRefId = body.linkedRefId;
    if (body.linkedLabel !== undefined) patch.linkedLabel = body.linkedLabel.trim();

    const [updated] = await db
      .update(yearlyGoals)
      .set(patch)
      .where(and(eq(yearlyGoals.id, id), eq(yearlyGoals.userId, user.id)))
      .returning();

    if (!updated) return apiError(c, 'Цель не найдена', 404);
    return c.json({ goal: updated });
  },
);

// 7. Delete Goal
goalsRouter.delete('/goals/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [deleted] = await db
    .delete(yearlyGoals)
    .where(and(eq(yearlyGoals.id, id), eq(yearlyGoals.userId, user.id)))
    .returning();
  if (!deleted) return apiError(c, 'Цель не найдена', 404);
  return c.json({ ok: true });
});

// 8. Create Anti-Goal (auto-streak starts now)
goalsRouter.post(
  '/years/:year/anti-goals',
  zValidator('json', z.object({ rule: z.string().trim().min(1).max(240) })),
  async (c) => {
    const user = c.get('user');
    const year = parseYearParam(c.req.param('year'));
    if (!year) return apiError(c, 'Некорректный год', 400);
    await ensurePlanForYear(user.id, year);

    const body = c.req.valid('json');
    const existing = await db
      .select({ position: yearlyAntiGoals.position })
      .from(yearlyAntiGoals)
      .where(and(eq(yearlyAntiGoals.userId, user.id), eq(yearlyAntiGoals.year, year)));
    const maxPos = existing.reduce((acc, row) => Math.max(acc, row.position), -1);
    const ts = nowIso();

    const [created] = await db
      .insert(yearlyAntiGoals)
      .values({
        id: createId(),
        userId: user.id,
        year,
        rule: body.rule,
        startedAt: ts,
        bestStreakDays: 0,
        slipCount: 0,
        position: maxPos + 1,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ antiGoal: created }, 201);
  },
);

// 8b. Save the manual order of rules within a year
goalsRouter.put(
  '/years/:year/anti-goals/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)).max(500) })),
  async (c) => {
    const user = c.get('user');
    const year = parseYearParam(c.req.param('year'));
    if (!year) return apiError(c, 'Некорректный год', 400);
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(yearlyAntiGoals)
          .set({ position: i })
          .where(
            and(
              eq(yearlyAntiGoals.id, orderedIds[i]),
              eq(yearlyAntiGoals.userId, user.id),
              eq(yearlyAntiGoals.year, year),
            ),
          );
      }
    });
    return c.json({ ok: true });
  },
);

// 9. Slip (reset auto-streak, preserve best record)
goalsRouter.post('/anti-goals/:id/slip', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [row] = await db
    .select()
    .from(yearlyAntiGoals)
    .where(and(eq(yearlyAntiGoals.id, id), eq(yearlyAntiGoals.userId, user.id)))
    .limit(1);
  if (!row) return apiError(c, 'Правило не найдено', 404);

  const currentStreak = calcCleanDays(row.startedAt);
  const nextBest = Math.max(row.bestStreakDays, currentStreak);
  const ts = nowIso();

  const [updated] = await db
    .update(yearlyAntiGoals)
    .set({
      startedAt: ts,
      bestStreakDays: nextBest,
      slipCount: row.slipCount + 1,
      updatedAt: ts,
    })
    .where(eq(yearlyAntiGoals.id, row.id))
    .returning();

  return c.json({ antiGoal: updated });
});

// 10. Delete Anti-Goal
goalsRouter.delete('/anti-goals/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [deleted] = await db
    .delete(yearlyAntiGoals)
    .where(and(eq(yearlyAntiGoals.id, id), eq(yearlyAntiGoals.userId, user.id)))
    .returning();
  if (!deleted) return apiError(c, 'Правило не найдено', 404);
  return c.json({ ok: true });
});

// 11. Upsert Weekly Check-in
goalsRouter.put(
  '/years/:year/checkins',
  zValidator(
    'json',
    z.object({
      weekNumber: z.number().int().min(1).max(53),
      dateRange: z.string().max(60).optional(),
      rating: z.number().int().min(1).max(5),
      win: z.string().max(1000).optional(),
      adjustment: z.string().max(1000).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const year = parseYearParam(c.req.param('year'));
    if (!year) return apiError(c, 'Некорректный год', 400);
    await ensurePlanForYear(user.id, year);

    const body = c.req.valid('json');
    const ts = nowIso();

    const [existing] = await db
      .select()
      .from(yearlyCheckins)
      .where(
        and(
          eq(yearlyCheckins.userId, user.id),
          eq(yearlyCheckins.year, year),
          eq(yearlyCheckins.weekNumber, body.weekNumber),
        ),
      )
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(yearlyCheckins)
        .set({
          dateRange: (body.dateRange ?? existing.dateRange).trim(),
          rating: body.rating,
          win: (body.win ?? '').trim(),
          adjustment: (body.adjustment ?? '').trim(),
          updatedAt: ts,
        })
        .where(eq(yearlyCheckins.id, existing.id))
        .returning();
      return c.json({ checkin: updated });
    }

    const [created] = await db
      .insert(yearlyCheckins)
      .values({
        id: createId(),
        userId: user.id,
        year,
        weekNumber: body.weekNumber,
        dateRange: (body.dateRange ?? '').trim(),
        rating: body.rating,
        win: (body.win ?? '').trim(),
        adjustment: (body.adjustment ?? '').trim(),
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ checkin: created }, 201);
  },
);

// 12. Delete Weekly Check-in
goalsRouter.delete('/checkins/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [deleted] = await db
    .delete(yearlyCheckins)
    .where(and(eq(yearlyCheckins.id, id), eq(yearlyCheckins.userId, user.id)))
    .returning();
  if (!deleted) return apiError(c, 'Запись не найдена', 404);
  return c.json({ ok: true });
});

export { goalsRouter };
