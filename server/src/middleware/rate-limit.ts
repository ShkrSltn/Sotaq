import type { Context, MiddlewareHandler } from 'hono';

import { apiError } from '../i18n/index.js';

type RateLimitOptions = {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message?: string;
};

type Bucket = {
  timestamps: number[];
};

export function getClientIp(c: Context): string {
  const forwarded = c.req.header('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = c.req.header('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function createRateLimiter(options: RateLimitOptions): MiddlewareHandler {
  const buckets = new Map<string, Bucket>();
  let lastSweep = Date.now();

  return async (c, next) => {
    const now = Date.now();
    const cutoff = now - options.windowMs;

    if (now - lastSweep > options.windowMs) {
      lastSweep = now;
      for (const [k, b] of buckets.entries()) {
        b.timestamps = b.timestamps.filter((t) => t > cutoff);
        if (b.timestamps.length === 0) {
          buckets.delete(k);
        }
      }
    }

    const key = `${options.keyPrefix}:${getClientIp(c)}`;
    const bucket = buckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

    if (bucket.timestamps.length >= options.max) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      const retryMin = Math.max(1, Math.ceil(retryAfterSec / 60));
      c.header('Retry-After', String(retryAfterSec));
      if (options.message) {
        return c.json({ error: options.message }, 429);
      }
      return apiError(c, 'Слишком много попыток. Попробуйте снова через {minutes} мин.', 429, {
        minutes: retryMin,
      });
    }

    bucket.timestamps.push(now);
    buckets.set(key, bucket);
    await next();
  };
}
