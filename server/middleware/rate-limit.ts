/**
 * Rate Limiting Middleware (расширенный набор)
 *
 * Если REDIS_URL задан — используется RedisStore (для multi-instance).
 * Иначе — in-memory store (по умолчанию).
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
      logWarning(`[RateLimit] Redis configured but client unavailable, in-memory fallback (prefix: ${prefix})`);
      return undefined;
    }

    logInfo(`[RateLimit] Using RedisStore (prefix: ${prefix})`);

    return new RedisStore({
      sendCommand: (...args: string[]) => client.call(args[0], ...args.slice(1)) as any,
      prefix: `rl:${prefix}:`,
    });
  } catch {
    logWarning(`[RateLimit] Failed to create RedisStore, in-memory fallback (prefix: ${prefix})`);
    return undefined;
  }
}

/**
 * Rate limiting for auth routes.
 * 5 requests per 15 minutes per IP
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    error: "Too many authentication attempts from this IP, please try again after 15 minutes"
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('auth-strict'),
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
});

/**
 * Rate limiting for AI API routes.
 * 20 requests per minute per user
 */
export const aiRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 20,
  message: {
    error: "Too many AI requests, please slow down. You can make up to 20 requests per minute."
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('ai-user'),
  keyGenerator: (req) => {
    const userId = (req.user as any)?.id;
    if (userId) {
      return `user:${userId}`;
    }
    return 'unauthenticated';
  },
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
});

/**
 * General API rate limiting.
 * 100 requests per 15 minutes per IP
 */
export const generalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    error: "Too many requests from this IP, please try again later"
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('general'),
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
});

/**
 * Strict rate limiting for sensitive operations.
 * 3 requests per hour per IP
 */
export const strictRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: {
    error: "Too many attempts, please try again later"
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('strict'),
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
});

/**
 * Rate limiting for heavy operations.
 * 30 requests per 5 minutes per user
 */
export const heavyOperationRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 30,
  message: {
    error: "Too many heavy requests. Please wait a few minutes before trying again."
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('heavy'),
  keyGenerator: (req) => {
    const userId = (req.user as any)?.id;
    if (userId) {
      return `heavy:user:${userId}`;
    }
    return 'heavy:unauthenticated';
  },
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
});
