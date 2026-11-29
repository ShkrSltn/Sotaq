import { zValidator } from '@hono/zod-validator';
import { count, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { sessions, userPagePrefs, users } from '../db/schema.js';
import { createId, nowIso } from '../lib/id.js';
import { REFRESH_TOKEN_TTL_MS, signAccessToken } from '../lib/jwt.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../lib/password.js';
import {
  buildDefaultPagePrefs,
  computeEffectiveFeatures,
  CONTROLLABLE_FEATURE_KEYS,
  ensureRoleFeatureDefaults,
  getUserPagePrefsMap,
  saveUserPagePrefsMap,
  type UserPagePrefsMap,
} from '../lib/rbac.js';
import { type AppEnv, requireAuth } from '../middleware/auth.js';

const authRouter = new Hono<AppEnv>();

const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Логин должен быть от 3 до 32 символов')
  .max(32, 'Логин должен быть от 3 до 32 символов')
  .regex(/^[a-zA-Z0-9_.-]+$/, 'Логин может содержать только латиницу, цифры и _ . -');

const passwordSchema = z.string().min(4, 'Пароль должен быть не короче 4 символов');

function formatUser(row: typeof users.$inferSelect) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: (row.role === 'admin' ? 'admin' : 'user') as 'admin' | 'user',
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function issueSessionTokens(userId: string, role: 'admin' | 'user') {
  const sessionId = createId();
  const refreshToken = generateOpaqueToken();
  const ts = nowIso();
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS).toISOString();

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt,
    createdAt: ts,
    lastActiveAt: ts,
  });

  const accessToken = await signAccessToken(userId, role, sessionId);
  return { accessToken, refreshToken, sessionId };
}

authRouter.get('/status', async (c) => {
  await ensureRoleFeatureDefaults();
  const [{ value }] = await db.select({ value: count() }).from(users);
  return c.json({
    userCount: Number(value),
    needsSetup: Number(value) === 0,
  });
});

authRouter.post(
  '/setup',
  zValidator(
    'json',
    z.object({
      username: usernameSchema,
      displayName: z.string().trim().min(1, 'Укажите имя').max(80),
      password: passwordSchema,
    }),
  ),
  async (c) => {
    const [{ value }] = await db.select({ value: count() }).from(users);
    if (Number(value) > 0) {
      return c.json({ error: 'Администратор уже создан. Войдите в аккаунт.' }, 409);
    }

    const { username, displayName, password } = c.req.valid('json');
    const normalized = username.toLowerCase();
    const { hash, salt } = await hashPassword(password);
    const id = createId();
    const ts = nowIso();

    await ensureRoleFeatureDefaults();

    const [created] = await db
      .insert(users)
      .values({
        id,
        username: normalized,
        displayName,
        passwordHash: hash,
        passwordSalt: salt,
        role: 'admin',
        isActive: true,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    const tokens = await issueSessionTokens(created.id, 'admin');
    const allowedFeatures = await computeEffectiveFeatures(created.id, 'admin');
    const pagePrefs = await getUserPagePrefsMap(created.id);

    return c.json(
      {
        user: formatUser(created),
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        allowedFeatures,
        pagePrefs,
      },
      201,
    );
  },
);

authRouter.post(
  '/login',
  zValidator(
    'json',
    z.object({
      username: z.string().trim().min(1),
      password: z.string().min(1),
    }),
  ),
  async (c) => {
    const { username, password } = c.req.valid('json');
    const normalized = username.toLowerCase();

    const rows = await db.select().from(users).where(eq(users.username, normalized)).limit(1);
    const row = rows[0];
    if (!row) {
      return c.json({ error: 'Неверный логин или пароль' }, 401);
    }
    if (!row.isActive) {
      return c.json({ error: 'Аккаунт отключён администратором' }, 403);
    }

    const valid = await verifyPassword(password, row.passwordHash, row.passwordSalt);
    if (!valid) {
      return c.json({ error: 'Неверный логин или пароль' }, 401);
    }

    const role = row.role === 'admin' ? 'admin' : 'user';
    const tokens = await issueSessionTokens(row.id, role);
    const allowedFeatures = await computeEffectiveFeatures(row.id, role);
    const pagePrefs = await getUserPagePrefsMap(row.id);

    return c.json({
      user: formatUser(row),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      allowedFeatures,
      pagePrefs,
    });
  },
);

authRouter.post(
  '/refresh',
  zValidator('json', z.object({ refreshToken: z.string().min(10) })),
  async (c) => {
    const { refreshToken } = c.req.valid('json');
    const hashed = hashToken(refreshToken);

    const sessionRows = await db
      .select()
      .from(sessions)
      .where(eq(sessions.refreshTokenHash, hashed))
      .limit(1);
    const session = sessionRows[0];

    if (!session || new Date(session.expiresAt).getTime() <= Date.now()) {
      if (session) {
        await db.delete(sessions).where(eq(sessions.id, session.id));
      }
      return c.json({ error: 'Сессия истекла, войдите заново' }, 401);
    }

    const userRows = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
    const userRow = userRows[0];
    if (!userRow || !userRow.isActive) {
      await db.delete(sessions).where(eq(sessions.id, session.id));
      return c.json({ error: 'Аккаунт недоступен' }, 401);
    }

    const nextRefresh = generateOpaqueToken();
    const ts = nowIso();
    const nextExpires = new Date(Date.now() + REFRESH_TOKEN_TTL_MS).toISOString();

    await db
      .update(sessions)
      .set({
        refreshTokenHash: hashToken(nextRefresh),
        expiresAt: nextExpires,
        lastActiveAt: ts,
      })
      .where(eq(sessions.id, session.id));

    const role = userRow.role === 'admin' ? 'admin' : 'user';
    const accessToken = await signAccessToken(userRow.id, role, session.id);

    return c.json({
      accessToken,
      refreshToken: nextRefresh,
    });
  },
);

authRouter.post(
  '/logout',
  zValidator('json', z.object({ refreshToken: z.string().optional() }).optional()),
  async (c) => {
    const body = c.req.valid('json');
    if (body?.refreshToken) {
      await db
        .delete(sessions)
        .where(eq(sessions.refreshTokenHash, hashToken(body.refreshToken)));
    }
    return c.json({ ok: true });
  },
);

authRouter.get('/me', requireAuth, async (c) => {
  const user = c.get('user');
  const allowedFeatures = await computeEffectiveFeatures(user.id, user.role);
  const pagePrefs = await getUserPagePrefsMap(user.id);
  return c.json({
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    allowedFeatures,
    pagePrefs,
  });
});

authRouter.get('/page-prefs', requireAuth, async (c) => {
  const user = c.get('user');
  const pagePrefs = await getUserPagePrefsMap(user.id);
  return c.json({ pagePrefs });
});

authRouter.put(
  '/page-prefs',
  requireAuth,
  zValidator(
    'json',
    z.object({
      pagePrefs: z.record(
        z.string(),
        z.object({
          enabled: z.boolean(),
          position: z.number().int().min(0),
        }),
      ),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const raw = c.req.valid('json').pagePrefs;
    const merged = buildDefaultPagePrefs();
    for (const key of CONTROLLABLE_FEATURE_KEYS) {
      if (raw[key]) {
        merged[key] = raw[key];
      }
    }
    await saveUserPagePrefsMap(user.id, merged as UserPagePrefsMap);
    return c.json({ pagePrefs: merged });
  },
);

authRouter.delete('/page-prefs', requireAuth, async (c) => {
  const user = c.get('user');
  await db.delete(userPagePrefs).where(eq(userPagePrefs.userId, user.id));
  return c.json({ pagePrefs: buildDefaultPagePrefs() });
});

export { authRouter };
