import crypto from 'node:crypto';

import { zValidator } from '@hono/zod-validator';
import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { apiError, APP_LOCALES, normalizeLocale } from '../i18n/index.js';
import { authLoginLogs, sessions, userPagePrefs, users } from '../db/schema.js';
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
  getUserPagePrefsMap,
  saveUserPagePrefsMap,
  type UserPagePrefsMap,
} from '../lib/rbac.js';
import { type AppEnv, requireAuth } from '../middleware/auth.js';
import { createRateLimiter, getClientIp } from '../middleware/rate-limit.js';
const authRouter = new Hono<AppEnv>();

const loginRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'auth-login',
});

const refreshRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  keyPrefix: 'auth-refresh',
});

const registerRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyPrefix: 'auth-register',
  message: 'Слишком много попыток регистрации. Попробуйте позже.',
});

const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Логин должен быть от 3 до 32 символов')
  .max(32, 'Логин должен быть от 3 до 32 символов')
  .regex(/^[a-zA-Z0-9_.-]+$/, 'Логин может содержать только латиницу, цифры и _ . -');

const strongPasswordSchema = z
  .string()
  .min(8, 'Пароль должен быть не короче 8 символов')
  .max(128, 'Пароль слишком длинный');

type RegistrationMode = 'open' | 'invite' | 'closed';

function resolveRegistrationMode(): RegistrationMode {
  const raw = process.env.REGISTRATION_MODE?.trim().toLowerCase();
  if (raw === 'open' || raw === 'invite' || raw === 'closed') {
    return raw;
  }
  return 'invite';
}

function verifyInviteCode(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided.trim()).digest();
  const b = crypto.createHash('sha256').update(expected.trim()).digest();
  return crypto.timingSafeEqual(a, b);
}

function formatUser(row: typeof users.$inferSelect) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: (row.role === 'admin' ? 'admin' : 'user') as 'admin' | 'user',
    locale: normalizeLocale(row.locale),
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

authRouter.get('/config', (c) => {
  return c.json({ registrationMode: resolveRegistrationMode() });
});

authRouter.post(
  '/register',
  registerRateLimit,
  zValidator(
    'json',
    z.object({
      username: usernameSchema,
      displayName: z.string().trim().min(1, 'Укажите имя').max(80),
      password: strongPasswordSchema,
      inviteCode: z.string().trim().optional(),
      locale: z.enum(APP_LOCALES).optional(),
    }),
  ),
  async (c) => {
    const mode = resolveRegistrationMode();
    if (mode === 'closed') {
      return apiError(c, 'Регистрация закрыта', 403);
    }

    const body = c.req.valid('json');

    if (mode === 'invite') {
      const expectedCode = process.env.INVITE_CODE?.trim() ?? '';
      if (!expectedCode) {
        return apiError(c, 'Регистрация временно недоступна (не настроен код приглашения)', 503);
      }
      if (!body.inviteCode || !verifyInviteCode(body.inviteCode, expectedCode)) {
        return apiError(c, 'Неверный код приглашения', 403);
      }
    }

    const normalized = body.username.toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.username, normalized)).limit(1);
    if (existing.length > 0) {
      return apiError(c, 'Этот логин уже занят', 409);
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
        role: 'user',
        locale: normalizeLocale(body.locale),
        isActive: true,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    const tokens = await issueSessionTokens(created.id, 'user');
    const allowedFeatures = await computeEffectiveFeatures(created.id, 'user');
    const pagePrefs = await getUserPagePrefsMap(created.id);

    await recordLoginEvent({
      userId: created.id,
      username: created.username,
      success: true,
      ipAddress: getClientIp(c),
      userAgent: c.req.header('user-agent') ?? '',
    });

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

async function recordLoginEvent(params: {
  userId: string | null;
  username: string;
  success: boolean;
  failureReason?: string | null;
  ipAddress: string;
  userAgent: string;
}) {
  try {
    await db.insert(authLoginLogs).values({
      id: createId(),
      userId: params.userId,
      username: params.username.slice(0, 64),
      success: params.success,
      failureReason: params.failureReason ?? null,
      ipAddress: params.ipAddress.slice(0, 64),
      userAgent: params.userAgent.slice(0, 240),
      createdAt: nowIso(),
    });
  } catch {
    // Audit logging must never break auth flow
  }
}

authRouter.post(
  '/login',
  loginRateLimit,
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
    const ipAddress = getClientIp(c);
    const userAgent = c.req.header('user-agent') ?? '';

    const rows = await db.select().from(users).where(eq(users.username, normalized)).limit(1);
    const row = rows[0];
    if (!row) {
      await recordLoginEvent({
        userId: null,
        username: normalized,
        success: false,
        failureReason: 'unknown_user',
        ipAddress,
        userAgent,
      });
      return apiError(c, 'Неверный логин или пароль', 401);
    }
    if (!row.isActive) {
      await recordLoginEvent({
        userId: row.id,
        username: row.username,
        success: false,
        failureReason: 'account_disabled',
        ipAddress,
        userAgent,
      });
      return apiError(c, 'Аккаунт отключён администратором', 403);
    }

    const valid = await verifyPassword(password, row.passwordHash, row.passwordSalt);
    if (!valid) {
      await recordLoginEvent({
        userId: row.id,
        username: row.username,
        success: false,
        failureReason: 'invalid_password',
        ipAddress,
        userAgent,
      });
      return apiError(c, 'Неверный логин или пароль', 401);
    }

    const role = row.role === 'admin' ? 'admin' : 'user';
    const tokens = await issueSessionTokens(row.id, role);
    const allowedFeatures = await computeEffectiveFeatures(row.id, role);
    const pagePrefs = await getUserPagePrefsMap(row.id);

    await recordLoginEvent({
      userId: row.id,
      username: row.username,
      success: true,
      ipAddress,
      userAgent,
    });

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
  refreshRateLimit,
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
      return apiError(c, 'Сессия истекла, войдите заново', 401);
    }

    const userRows = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
    const userRow = userRows[0];
    if (!userRow || !userRow.isActive) {
      await db.delete(sessions).where(eq(sessions.id, session.id));
      return apiError(c, 'Аккаунт недоступен', 401);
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

authRouter.post('/logout-all', requireAuth, async (c) => {
  const user = c.get('user');
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  return c.json({ ok: true });
});

authRouter.post(
  '/change-password',
  requireAuth,
  zValidator(
    'json',
    z.object({
      currentPassword: z.string().min(1),
      newPassword: strongPasswordSchema,
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const { currentPassword, newPassword } = c.req.valid('json');

    const [row] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    if (!row) {
      return apiError(c, 'Пользователь не найден', 404);
    }

    const valid = await verifyPassword(currentPassword, row.passwordHash, row.passwordSalt);
    if (!valid) {
      return apiError(c, 'Текущий пароль указан неверно', 400);
    }

    const { hash, salt } = await hashPassword(newPassword);
    await db
      .update(users)
      .set({ passwordHash: hash, passwordSalt: salt, updatedAt: nowIso() })
      .where(eq(users.id, user.id));

    // Revoke all other active sessions on password change
    await db
      .delete(sessions)
      .where(and(eq(sessions.userId, user.id), ne(sessions.id, user.sessionId)));

    return c.json({ ok: true });
  },
);

authRouter.patch(
  '/locale',
  requireAuth,
  zValidator(
    'json',
    z.object({
      locale: z.enum(APP_LOCALES),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const { locale } = c.req.valid('json');
    const [updated] = await db
      .update(users)
      .set({ locale, updatedAt: nowIso() })
      .where(eq(users.id, user.id))
      .returning();
    if (!updated) {
      return apiError(c, 'Пользователь не найден', 404);
    }
    return c.json({ user: formatUser(updated) });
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
      locale: user.locale,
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
