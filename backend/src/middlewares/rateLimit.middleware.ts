import type { Request } from 'express';
import rateLimit from 'express-rate-limit';

export const globalRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please slow down.',
    statusCode: 429,
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    code: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Please retry shortly.',
    statusCode: 429,
  },
});

export function createMapsUserRateLimiter(maxPerMinute: number, scope: string) {
  return rateLimit({
    windowMs: 60 * 1000,
    max: maxPerMinute,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req: Request) => `${scope}:${req.auth?.userId ?? req.ip ?? 'anon'}`,
    message: {
      code: 'RATE_LIMITED',
      message: 'Too many map requests. Please slow down and retry shortly.',
      statusCode: 429,
    },
  });
}
