import { and, eq } from 'drizzle-orm';
import type { MiddlewareHandler } from 'hono';

import { db } from '../db/index.js';
import { sessions, users } from '../db/schema.js';
import { verifyAccessToken } from '../lib/jwt.js';
import { computeEffectiveFeatures, type ControllableFeatureKey } from '../lib/rbac.js';

export type AuthUser = {
  id: string;
  username: string;
  displayName: string;
  role: 'admin' | 'user';
  isActive: boolean;
  sessionId: string;
  createdAt: string;
  updatedAt: string;
};

export type AppEnv = {
  Variables: {
    user: AuthUser;
  };
};

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const header = c.req.header('authorization') ?? '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return c.json({ error: 'Требуется авторизация' }, 401);
  }

  const payload = await verifyAccessToken(match[1]);
  if (!payload) {
    return c.json({ error: 'Недействительный или истёкший токен' }, 401);
  }

  const [sessionRow] = await db
    .select({ id: sessions.id, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(and(eq(sessions.id, payload.sid), eq(sessions.userId, payload.sub)))
    .limit(1);

  if (!sessionRow || new Date(sessionRow.expiresAt).getTime() <= Date.now()) {
    return c.json({ error: 'Сессия завершена, войдите заново' }, 401);
  }

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  const row = rows[0];
  if (!row || !row.isActive) {
    return c.json({ error: 'Аккаунт не найден или отключён' }, 401);
  }

  c.set('user', {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: row.role === 'admin' ? 'admin' : 'user',
    isActive: row.isActive,
    sessionId: payload.sid,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });

  await next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = c.get('user');
  if (!user || user.role !== 'admin') {
    return c.json({ error: 'Доступ только для администратора' }, 403);
  }
  await next();
};

export function requireFeature(featureKey: ControllableFeatureKey): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      return c.json({ error: 'Требуется авторизация' }, 401);
    }
    if (user.role === 'admin') {
      await next();
      return;
    }
    const allowed = await computeEffectiveFeatures(user.id, user.role);
    if (!allowed[featureKey]) {
      return c.json({ error: 'Доступ к этому разделу отключён администратором' }, 403);
    }
    await next();
  };
}
