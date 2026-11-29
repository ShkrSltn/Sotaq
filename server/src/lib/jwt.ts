import { sign, verify } from 'hono/jwt';

const JWT_SECRET =
  process.env.JWT_SECRET ?? 'sotaq_local_dev_jwt_secret_please_replace_in_prod_9f8a7c6b';

const ACCESS_TOKEN_TTL_SECONDS = 60 * 15; // 15 minutes
export const REFRESH_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export type AccessTokenPayload = {
  sub: string;
  role: 'admin' | 'user';
  sid: string;
  exp: number;
};

export async function signAccessToken(userId: string, role: 'admin' | 'user', sessionId: string) {
  const nowSec = Math.floor(Date.now() / 1000);
  return sign(
    {
      sub: userId,
      role,
      sid: sessionId,
      iat: nowSec,
      exp: nowSec + ACCESS_TOKEN_TTL_SECONDS,
    },
    JWT_SECRET,
    'HS256',
  );
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const payload = await verify(token, JWT_SECRET, 'HS256');
    if (
      typeof payload.sub === 'string' &&
      (payload.role === 'admin' || payload.role === 'user') &&
      typeof payload.sid === 'string'
    ) {
      return {
        sub: payload.sub,
        role: payload.role,
        sid: payload.sid,
        exp: Number(payload.exp ?? 0),
      };
    }
    return null;
  } catch {
    return null;
  }
}
