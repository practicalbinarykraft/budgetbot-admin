/**
 * Rate Limiter Middleware
 *
 * Защита API от злоупотреблений и brute-force атак.
 *
 * Если REDIS_URL задан — используется RedisStore (общий для всех инстансов).
 * Иначе — используется in-memory store (по умолчанию).
 *
 * Limits:
 * - General API: 100 requests per minute
 * - Auth endpoints: 5 requests per minute (stricter)
 * - AI endpoints: 10 requests per minute (expensive)
 */

import rateLimit, { type Options } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { getRedisClient } from '../lib/redis';
import { features } from '../lib/env';
import { logInfo, logWarning } from '../lib/logger';

/**
 * Создать store для rate limiter.
 * Redis доступен — RedisStore. Иначе — MemoryStore (по умолчанию).
 */
function createStore(prefix: string): Options['store'] | undefined {
  if (!features.redis) {
    return undefined;
  }

  try {
    const client = getRedisClient();
    if (!client) {
      logWarning(`[RateLimiter] Redis configured but client unavailable, using in-memory (prefix: ${prefix})`);
      return undefined;
    }

    logInfo(`[RateLimiter] Using RedisStore (prefix: ${prefix})`);

    return new RedisStore({
      sendCommand: (...args: string[]) => client.call(args[0], ...args.slice(1)) as any,
      prefix: `rl:${prefix}:`,
    });
  } catch {
    logWarning(`[RateLimiter] Failed to create RedisStore, falling back to in-memory (prefix: ${prefix})`);
    return undefined;
  }
}

/**
 * General API rate limiter
 * 100 requests per minute per IP
 */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  message: {
    error: 'Too many requests, please try again later.',
    retryAfter: 60,
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('api'),
  skip: (req) => {
    return req.path === '/api/health';
  },
});

/**
 * Strict rate limiter for auth endpoints
 * 5 requests per minute per IP (prevents brute-force)
 */
export const authLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5,
  message: {
    error: 'Too many login attempts, please try again later.',
    retryAfter: 60,
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('auth'),
});

/**
 * Rate limiter for AI endpoints (expensive operations)
 * 10 requests per minute per IP
 */
export const aiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: {
    error: 'Too many AI requests, please try again later.',
    retryAfter: 60,
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('ai'),
});
