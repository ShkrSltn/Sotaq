import crypto from 'node:crypto';
import { sign, verify } from 'hono/jwt';

const DEV_FALLBACK_SECRET = 'sotaq_local_dev_jwt_secret_please_replace_in_prod_9f8a7c6b';
const JWT_SECRET = process.env.JWT_SECRET?.trim() || DEV_FALLBACK_SECRET;

const CINEMA_TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export type CinemaParticipantRole = 'host' | 'member' | 'guest';

export type CinemaTokenPayload = {
  typ: 'cinema';
  roomId: string;
  roomCode: string;
  participantId: string;
  displayName: string;
  role: CinemaParticipantRole;
  userId: string | null;
  exp: number;
};

export async function signCinemaToken(input: {
  roomId: string;
  roomCode: string;
  participantId: string;
  displayName: string;
  role: CinemaParticipantRole;
  userId: string | null;
}): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  return sign(
    {
      typ: 'cinema',
      roomId: input.roomId,
      roomCode: input.roomCode,
      participantId: input.participantId,
      displayName: input.displayName,
      role: input.role,
      userId: input.userId,
      iat: nowSec,
      exp: nowSec + CINEMA_TOKEN_TTL_SECONDS,
    },
    JWT_SECRET,
    'HS256',
  );
}

export async function verifyCinemaToken(token: string): Promise<CinemaTokenPayload | null> {
  try {
    const payload = await verify(token, JWT_SECRET, 'HS256');
    if (
      payload.typ === 'cinema' &&
      typeof payload.roomId === 'string' &&
      typeof payload.roomCode === 'string' &&
      typeof payload.participantId === 'string' &&
      typeof payload.displayName === 'string' &&
      (payload.role === 'host' || payload.role === 'member' || payload.role === 'guest')
    ) {
      return {
        typ: 'cinema',
        roomId: payload.roomId,
        roomCode: payload.roomCode,
        participantId: payload.participantId,
        displayName: payload.displayName,
        role: payload.role,
        userId: typeof payload.userId === 'string' ? payload.userId : null,
        exp: Number(payload.exp ?? 0),
      };
    }
    return null;
  } catch {
    return null;
  }
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return out;
}

export function generateInviteKey(): string {
  return crypto.randomBytes(12).toString('base64url');
}

export type IceServerEntry = {
  urls: string | string[];
  username?: string;
  credential?: string;
};

export function getIceServersConfig(): IceServerEntry[] {
  const servers: IceServerEntry[] = [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun.cloudflare.com:3478',
      ],
    },
  ];

  const turnUrlsRaw = process.env.TURN_URLS?.trim();
  const turnUsername = process.env.TURN_USERNAME?.trim();
  const turnCredential = process.env.TURN_CREDENTIAL?.trim();

  if (turnUrlsRaw) {
    const urls = turnUrlsRaw
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      const entry: IceServerEntry = { urls };
      if (turnUsername) entry.username = turnUsername;
      if (turnCredential) entry.credential = turnCredential;
      servers.push(entry);
    }
  }

  return servers;
}
