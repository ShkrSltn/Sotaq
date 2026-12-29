import { zValidator } from '@hono/zod-validator';
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import {
  authLoginLogs,
  cinemaRooms,
  focusSessions,
  habits,
  kanbanBoards,
  languages,
  notePages,
  roadmaps,
  roleFeatures,
  sessions,
  todos,
  userFeatureOverrides,
  users,
} from '../db/schema.js';
import { isPrimaryAdminUsername } from '../lib/bootstrap-admin.js';
import { createId, nowIso } from '../lib/id.js';
import { hashPassword } from '../lib/password.js';
import {
  CONTROLLABLE_FEATURE_KEYS,
  type ControllableFeatureKey,
  getRoleFeatureMatrix,
  setUserFeatureOverrideRow,
} from '../lib/rbac.js';
import { type AppEnv, requireAdmin, requireAuth } from '../middleware/auth.js';
import { apiError, normalizeLocale } from '../i18n/index.js';

const adminRouter = new Hono<AppEnv>();

adminRouter.use('*', requireAuth, requireAdmin);

const controllableKeySchema = z.enum(
  CONTROLLABLE_FEATURE_KEYS as unknown as [ControllableFeatureKey, ...ControllableFeatureKey[]],
);

function formatUser(row: typeof users.$inferSelect) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: (row.role === 'admin' ? 'admin' : 'user') as 'admin' | 'user',
    locale: normalizeLocale(row.locale),
    isActive: row.isActive,
    isPrimaryAdmin: isPrimaryAdminUsername(row.username),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

adminRouter.get('/users', async (c) => {
  const [rows, successLogs, activeSessions] = await Promise.all([
    db.select().from(users).orderBy(asc(users.createdAt)),
    db
      .select({
        userId: authLoginLogs.userId,
        createdAt: authLoginLogs.createdAt,
      })
      .from(authLoginLogs)
      .where(eq(authLoginLogs.success, true))
      .orderBy(desc(authLoginLogs.createdAt)),
    db.select({ userId: sessions.userId, expiresAt: sessions.expiresAt }).from(sessions),
  ]);

  const nowMs = Date.now();
  const lastLoginByUser = new Map<string, string>();
  const loginCountByUser = new Map<string, number>();
  for (const log of successLogs) {
    if (!log.userId) continue;
    if (!lastLoginByUser.has(log.userId)) {
      lastLoginByUser.set(log.userId, log.createdAt);
    }
    loginCountByUser.set(log.userId, (loginCountByUser.get(log.userId) ?? 0) + 1);
  }

  const sessionsByUser = new Map<string, number>();
  for (const s of activeSessions) {
    if (new Date(s.expiresAt).getTime() > nowMs) {
      sessionsByUser.set(s.userId, (sessionsByUser.get(s.userId) ?? 0) + 1);
    }
  }

  return c.json({
    users: rows.map((row) => ({
      ...formatUser(row),
      lastLoginAt: lastLoginByUser.get(row.id) ?? null,
      loginCount: loginCountByUser.get(row.id) ?? 0,
      activeSessionCount: sessionsByUser.get(row.id) ?? 0,
    })),
  });
});

adminRouter.get('/login-logs', async (c) => {
  const rawLimit = Number(c.req.query('limit') ?? 100);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 100;

  const [logs, allUsers] = await Promise.all([
    db
      .select()
      .from(authLoginLogs)
      .orderBy(desc(authLoginLogs.createdAt))
      .limit(limit),
    db.select({ id: users.id, displayName: users.displayName, role: users.role }).from(users),
  ]);

  const userMap = new Map(allUsers.map((u) => [u.id, u]));

  return c.json({
    logs: logs.map((log) => {
      const u = log.userId ? userMap.get(log.userId) : undefined;
      return {
        id: log.id,
        userId: log.userId,
        username: log.username,
        displayName: u?.displayName ?? null,
        role: u ? (u.role === 'admin' ? 'admin' : 'user') : null,
        success: log.success,
        failureReason: log.failureReason,
        ipAddress: log.ipAddress,
        userAgent: log.userAgent,
        createdAt: log.createdAt,
      };
    }),
  });
});

adminRouter.post(
  '/users',
  zValidator(
    'json',
    z.object({
      username: z
        .string()
        .trim()
        .min(3)
        .max(32)
        .regex(/^[a-zA-Z0-9_.-]+$/),
      displayName: z.string().trim().min(1).max(80),
      password: z.string().min(8, 'Пароль должен быть не короче 8 символов').max(128),
      role: z.enum(['admin', 'user']).default('user'),
    }),
  ),
  async (c) => {
    const body = c.req.valid('json');
    const normalized = body.username.toLowerCase();

    const dup = await db.select().from(users).where(eq(users.username, normalized)).limit(1);
    if (dup.length > 0) {
      return apiError(c, 'Пользователь с таким логином уже существует', 409);
    }

    const { hash, salt } = await hashPassword(body.password);
    const ts = nowIso();
    const [created] = await db
      .insert(users)
      .values({
        id: createId(),
        username: normalized,
        displayName: body.displayName,
        passwordHash: hash,
        passwordSalt: salt,
        role: body.role,
        isActive: true,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ user: formatUser(created) }, 201);
  },
);

adminRouter.patch(
  '/users/:id',
  zValidator(
    'json',
    z.object({
      displayName: z.string().trim().min(1).max(80).optional(),
      role: z.enum(['admin', 'user']).optional(),
      isActive: z.boolean().optional(),
      newPassword: z.string().min(8, 'Пароль должен быть не короче 8 символов').max(128).optional(),
    }),
  ),
  async (c) => {
    const targetId = c.req.param('id');
    const actor = c.get('user');
    const body = c.req.valid('json');

    const rows = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
    const existing = rows[0];
    if (!existing) {
      return apiError(c, 'Пользователь не найден', 404);
    }

    const isPrimary = isPrimaryAdminUsername(existing.username);
    if (isPrimary && body.role === 'user') {
      return apiError(c, 'Нельзя снять роль администратора с основного аккаунта', 403);
    }
    if (isPrimary && body.isActive === false) {
      return apiError(c, 'Нельзя отключить основного администратора', 403);
    }

    if (targetId === actor.id && body.isActive === false) {
      return apiError(c, 'Нельзя отключить собственный аккаунт', 400);
    }
    if (targetId === actor.id && body.role === 'user') {
      return apiError(c, 'Нельзя снять роль администратора с самого себя', 400);
    }

    if (existing.role === 'admin' && (body.role === 'user' || body.isActive === false)) {
      const [{ value: activeAdminCount }] = await db
        .select({ value: count() })
        .from(users)
        .where(and(eq(users.role, 'admin'), eq(users.isActive, true)));
      if (Number(activeAdminCount) <= 1) {
        return apiError(c, 'В системе должен оставаться хотя бы один активный администратор', 400);
      }
    }

    const patch: Partial<typeof users.$inferInsert> = {
      updatedAt: nowIso(),
    };
    if (body.displayName !== undefined) patch.displayName = body.displayName;
    if (body.role !== undefined) patch.role = body.role;
    if (body.isActive !== undefined) patch.isActive = body.isActive;
    if (body.newPassword) {
      const { hash, salt } = await hashPassword(body.newPassword);
      patch.passwordHash = hash;
      patch.passwordSalt = salt;
    }

    const [updated] = await db
      .update(users)
      .set(patch)
      .where(eq(users.id, targetId))
      .returning();

    return c.json({ user: formatUser(updated) });
  },
);

adminRouter.delete('/users/:id', async (c) => {
  const targetId = c.req.param('id');
  const actor = c.get('user');
  if (targetId === actor.id) {
    return apiError(c, 'Нельзя удалить собственный аккаунт', 400);
  }
  const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!target) {
    return c.json({ ok: true });
  }
  if (isPrimaryAdminUsername(target.username)) {
    return apiError(c, 'Нельзя удалить основного администратора', 403);
  }
  if (target.role === 'admin') {
    const [{ value: activeAdminCount }] = await db
      .select({ value: count() })
      .from(users)
      .where(and(eq(users.role, 'admin'), eq(users.isActive, true)));
    if (Number(activeAdminCount) <= 1) {
      return apiError(c, 'Нельзя удалить последнего администратора', 400);
    }
  }
  await db.delete(users).where(eq(users.id, targetId));
  return c.json({ ok: true });
});

adminRouter.get('/role-features', async (c) => {
  const matrix = await getRoleFeatureMatrix();
  return c.json({ matrix });
});

adminRouter.put(
  '/role-features',
  zValidator(
    'json',
    z.object({
      role: z.enum(['admin', 'user']),
      featureKey: controllableKeySchema,
      enabled: z.boolean(),
    }),
  ),
  async (c) => {
    const { role, featureKey, enabled } = c.req.valid('json');
    await db
      .insert(roleFeatures)
      .values({ role, featureKey, enabled })
      .onConflictDoUpdate({
        target: [roleFeatures.role, roleFeatures.featureKey],
        set: { enabled },
      });
    const matrix = await getRoleFeatureMatrix();
    return c.json({ matrix });
  },
);

adminRouter.get('/users/:id/overrides', async (c) => {
  const targetId = c.req.param('id');
  const rows = await db
    .select()
    .from(userFeatureOverrides)
    .where(eq(userFeatureOverrides.userId, targetId));

  const overrides: Partial<Record<ControllableFeatureKey, boolean>> = {};
  for (const row of rows) {
    if (CONTROLLABLE_FEATURE_KEYS.includes(row.featureKey as ControllableFeatureKey)) {
      overrides[row.featureKey as ControllableFeatureKey] = row.enabled;
    }
  }
  return c.json({ overrides });
});

adminRouter.put(
  '/users/:id/overrides',
  zValidator(
    'json',
    z.object({
      featureKey: controllableKeySchema,
      state: z.enum(['inherit', 'allow', 'deny']),
    }),
  ),
  async (c) => {
    const targetId = c.req.param('id');
    const { featureKey, state } = c.req.valid('json');
    await setUserFeatureOverrideRow(targetId, featureKey, state);
    return c.json({ ok: true });
  },
);

adminRouter.get('/users/:id/module-counts', async (c) => {
  const targetId = c.req.param('id');
  const [
    [boardsCnt],
    [todosCnt],
    [habitsCnt],
    [focusCnt],
    [notesCnt],
    [langsCnt],
    [roadmapsCnt],
    [cinemaCnt],
  ] = await Promise.all([
    db.select({ value: count() }).from(kanbanBoards).where(eq(kanbanBoards.userId, targetId)),
    db.select({ value: count() }).from(todos).where(eq(todos.userId, targetId)),
    db.select({ value: count() }).from(habits).where(eq(habits.userId, targetId)),
    db.select({ value: count() }).from(focusSessions).where(eq(focusSessions.userId, targetId)),
    db
      .select({ value: count() })
      .from(notePages)
      .where(and(eq(notePages.userId, targetId), isNull(notePages.deletedAt))),
    db.select({ value: count() }).from(languages).where(eq(languages.userId, targetId)),
    db.select({ value: count() }).from(roadmaps).where(eq(roadmaps.userId, targetId)),
    db.select({ value: count() }).from(cinemaRooms).where(eq(cinemaRooms.hostUserId, targetId)),
  ]);

  return c.json({
    counts: {
      calendar: { count: Number(todosCnt?.value ?? 0), label: 'задач' },
      kanban: { count: Number(boardsCnt?.value ?? 0), label: 'досок' },
      todos: { count: Number(todosCnt?.value ?? 0), label: 'задач' },
      habits: { count: Number(habitsCnt?.value ?? 0), label: 'привычек' },
      focus: { count: Number(focusCnt?.value ?? 0), label: 'сессий' },
      notes: { count: Number(notesCnt?.value ?? 0), label: 'страниц' },
      language: { count: Number(langsCnt?.value ?? 0), label: 'языков' },
      roadmap: { count: Number(roadmapsCnt?.value ?? 0), label: 'карт' },
      cinema: { count: Number(cinemaCnt?.value ?? 0), label: 'залов' },
    },
  });
});

export { adminRouter };
