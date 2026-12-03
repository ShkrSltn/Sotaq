import { zValidator } from '@hono/zod-validator';
import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { cinemaRooms, sessions, users } from '../db/schema.js';
import { apiError } from '../i18n/index.js';
import {
  type CinemaParticipantRole,
  generateInviteKey,
  generateRoomCode,
  getIceServersConfig,
  signCinemaToken,
  verifyCinemaToken,
} from '../lib/cinema-token.js';
import { createId, nowIso } from '../lib/id.js';
import { verifyAccessToken } from '../lib/jwt.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';
import {
  closeLiveRoom,
  getRoomLiveStats,
  notifyRoomSettingsUpdated,
} from '../ws/cinema-hub.js';

export const cinemaRouter = new Hono<AppEnv>();

async function resolveOptionalUser(authHeader: string | undefined) {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const payload = await verifyAccessToken(match[1]);
  if (!payload) return null;

  const [sessionRow] = await db
    .select({ id: sessions.id, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(and(eq(sessions.id, payload.sid), eq(sessions.userId, payload.sub)))
    .limit(1);

  if (!sessionRow || new Date(sessionRow.expiresAt).getTime() <= Date.now()) {
    return null;
  }

  const [userRow] = await db
    .select()
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!userRow || !userRow.isActive) return null;
  return userRow;
}

function formatRoomSummary(row: typeof cinemaRooms.$inferSelect) {
  const live = getRoomLiveStats(row.code);
  return {
    id: row.id,
    code: row.code,
    inviteKey: row.inviteKey,
    hostUserId: row.hostUserId,
    title: row.title,
    sourceType: row.sourceType,
    sourceUrl: row.sourceUrl,
    allowGuestControl: row.allowGuestControl,
    isActive: row.isActive,
    onlineCount: live.onlineCount,
    participants: live.participants,
    isPlaying: live.isPlaying,
    liveSourceType: live.sourceType,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// ============================================================================
// PUBLIC / GUEST-ACCESSIBLE ENDPOINTS (Room Preview, Join, ICE Servers)
// ============================================================================

cinemaRouter.get('/rooms/:code/info', async (c) => {
  const code = c.req.param('code').trim().toUpperCase();
  const inviteKey = c.req.query('key')?.trim() ?? '';
  const authUser = await resolveOptionalUser(c.req.header('authorization'));

  const [room] = await db
    .select()
    .from(cinemaRooms)
    .where(eq(cinemaRooms.code, code))
    .limit(1);

  if (!room || !room.isActive) {
    return apiError(c, 'Кинозал не найден или уже закрыт', 404);
  }

  // Guests must either present the inviteKey or be an authenticated Sotaq user
  const isOwnerOrAuth = Boolean(authUser);
  if (!isOwnerOrAuth && inviteKey !== room.inviteKey) {
    return apiError(c, 'Неверная ссылка-приглашение в кинозал', 403);
  }

  const [host] = await db
    .select({ displayName: users.displayName, username: users.username })
    .from(users)
    .where(eq(users.id, room.hostUserId))
    .limit(1);

  const live = getRoomLiveStats(room.code);

  return c.json({
    room: {
      id: room.id,
      code: room.code,
      title: room.title,
      hostName: host?.displayName || host?.username || 'Хост',
      isHost: authUser?.id === room.hostUserId,
      allowGuestControl: room.allowGuestControl,
      onlineCount: live.onlineCount,
      participants: live.participants,
    },
  });
});

const joinRoomSchema = z.object({
  inviteKey: z.string().max(120).optional(),
  displayName: z.string().trim().min(1).max(48).optional(),
  participantId: z.string().trim().min(4).max(64).optional(),
});

cinemaRouter.post('/rooms/:code/join', zValidator('json', joinRoomSchema), async (c) => {
  const code = c.req.param('code').trim().toUpperCase();
  const body = c.req.valid('json');
  const authUser = await resolveOptionalUser(c.req.header('authorization'));

  const [room] = await db
    .select()
    .from(cinemaRooms)
    .where(eq(cinemaRooms.code, code))
    .limit(1);

  if (!room || !room.isActive) {
    return apiError(c, 'Кинозал не найден или уже закрыт', 404);
  }

  let role: CinemaParticipantRole = 'guest';
  let displayName = body.displayName?.trim() || '';
  let participantId = body.participantId?.trim() || createId();
  let userId: string | null = null;

  if (authUser) {
    const live = getRoomLiveStats(room.code);
    const hostAlreadyOnline = live.participants.some((p) => p.role === 'host');
    const openedViaInviteLink = Boolean(body.inviteKey && body.inviteKey.trim() === room.inviteKey);

    if (authUser.id === room.hostUserId && !(openedViaInviteLink && hostAlreadyOnline)) {
      userId = authUser.id;
      participantId = `user_${authUser.id}`;
      displayName = authUser.displayName || authUser.username;
      role = 'host';
    } else if (authUser.id !== room.hostUserId) {
      userId = authUser.id;
      participantId = `user_${authUser.id}`;
      displayName = authUser.displayName || authUser.username;
      role = 'member';
    } else {
      // Host opened their own invite link in a second tab while already hosting -> join as Partner viewer
      participantId = body.participantId?.trim() || createId();
      displayName = body.displayName?.trim() || 'Партнёр';
      role = 'guest';
    }
  } else {
    if (!body.inviteKey || body.inviteKey.trim() !== room.inviteKey) {
      return apiError(c, 'Для входа гостем нужна актуальная ссылка-приглашение', 403);
    }
    role = 'guest';
    displayName = displayName || 'Партнёр';
  }

  const [host] = await db
    .select({ displayName: users.displayName, username: users.username })
    .from(users)
    .where(eq(users.id, room.hostUserId))
    .limit(1);

  const cinemaToken = await signCinemaToken({
    roomId: room.id,
    roomCode: room.code,
    participantId,
    displayName,
    role,
    userId,
  });

  return c.json({
    cinemaToken,
    participant: {
      participantId,
      displayName,
      role,
    },
    room: {
      id: room.id,
      code: room.code,
      inviteKey: role === 'host' ? room.inviteKey : body.inviteKey ?? '',
      title: room.title,
      hostName: host?.displayName || host?.username || 'Хост',
      allowGuestControl: room.allowGuestControl,
    },
    iceServers: getIceServersConfig(),
  });
});

cinemaRouter.get('/ice-servers', async (c) => {
  const authUser = await resolveOptionalUser(c.req.header('authorization'));
  const cinemaToken = c.req.query('cinemaToken')?.trim() ?? '';
  const cinemaClaims = cinemaToken ? await verifyCinemaToken(cinemaToken) : null;

  if (!authUser && !cinemaClaims) {
    return apiError(c, 'Требуется авторизация', 401);
  }

  return c.json({ iceServers: getIceServersConfig() });
});

// ============================================================================
// AUTHENTICATED HOST / LOBBY ENDPOINTS
// ============================================================================

cinemaRouter.get('/rooms', requireAuth, requireFeature('cinema'), async (c) => {
  const user = c.get('user');
  const rows = await db
    .select()
    .from(cinemaRooms)
    .where(and(eq(cinemaRooms.hostUserId, user.id), eq(cinemaRooms.isActive, true)))
    .orderBy(desc(cinemaRooms.updatedAt))
    .limit(20);

  return c.json({
    rooms: rows.map(formatRoomSummary),
  });
});

const createRoomSchema = z.object({
  title: z.string().trim().max(120).optional(),
  allowGuestControl: z.boolean().optional(),
});

cinemaRouter.post(
  '/rooms',
  requireAuth,
  requireFeature('cinema'),
  zValidator('json', createRoomSchema),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const ts = nowIso();

    let code = generateRoomCode(6);
    for (let attempt = 0; attempt < 6; attempt++) {
      const [dup] = await db
        .select({ id: cinemaRooms.id })
        .from(cinemaRooms)
        .where(eq(cinemaRooms.code, code))
        .limit(1);
      if (!dup) break;
      code = generateRoomCode(6);
    }

    const roomRow = {
      id: createId(),
      code,
      inviteKey: generateInviteKey(),
      hostUserId: user.id,
      title: body.title?.trim() || 'Вечер кино вдвоём',
      sourceType: 'none',
      sourceUrl: '',
      allowGuestControl: body.allowGuestControl ?? true,
      isActive: true,
      createdAt: ts,
      updatedAt: ts,
    };

    await db.insert(cinemaRooms).values(roomRow);

    return c.json({ room: formatRoomSummary(roomRow) }, 201);
  },
);

const updateRoomSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  allowGuestControl: z.boolean().optional(),
  regenerateInvite: z.boolean().optional(),
});

cinemaRouter.patch(
  '/rooms/:code',
  requireAuth,
  requireFeature('cinema'),
  zValidator('json', updateRoomSchema),
  async (c) => {
    const user = c.get('user');
    const code = c.req.param('code').trim().toUpperCase();
    const body = c.req.valid('json');

    const [room] = await db
      .select()
      .from(cinemaRooms)
      .where(and(eq(cinemaRooms.code, code), eq(cinemaRooms.hostUserId, user.id)))
      .limit(1);

    if (!room) {
      return apiError(c, 'Кинозал не найден', 404);
    }

    const nextTitle = body.title ?? room.title;
    const nextAllowGuestControl = body.allowGuestControl ?? room.allowGuestControl;
    const nextInviteKey = body.regenerateInvite ? generateInviteKey() : room.inviteKey;
    const ts = nowIso();

    await db
      .update(cinemaRooms)
      .set({
        title: nextTitle,
        allowGuestControl: nextAllowGuestControl,
        inviteKey: nextInviteKey,
        updatedAt: ts,
      })
      .where(eq(cinemaRooms.id, room.id));

    notifyRoomSettingsUpdated(room.code, {
      title: nextTitle,
      allowGuestControl: nextAllowGuestControl,
    });

    return c.json({
      room: formatRoomSummary({
        ...room,
        title: nextTitle,
        allowGuestControl: nextAllowGuestControl,
        inviteKey: nextInviteKey,
        updatedAt: ts,
      }),
    });
  },
);

cinemaRouter.delete('/rooms/:code', requireAuth, requireFeature('cinema'), async (c) => {
  const user = c.get('user');
  const code = c.req.param('code').trim().toUpperCase();

  const [room] = await db
    .select()
    .from(cinemaRooms)
    .where(and(eq(cinemaRooms.code, code), eq(cinemaRooms.hostUserId, user.id)))
    .limit(1);

  if (!room) {
    return apiError(c, 'Кинозал не найден', 404);
  }

  await db
    .update(cinemaRooms)
    .set({ isActive: false, updatedAt: nowIso() })
    .where(eq(cinemaRooms.id, room.id));

  closeLiveRoom(room.code);

  return c.json({ ok: true });
});
