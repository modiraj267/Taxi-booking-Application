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

function userOrIpKey(req: Request): string {
  return req.auth?.userId ? `u:${req.auth.userId}` : `ip:${req.ip ?? 'unknown'}`;
}

export function createMapsRateLimiter(maxPerMinute = 30) {
  return rateLimit({
    windowMs: 60 * 1000,
    max: maxPerMinute,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: userOrIpKey,
    message: {
      code: 'RATE_LIMITED',
      message: 'Too many map requests. Please wait a moment and try again.',
      statusCode: 429,
    },
  });
}

export const mapsRateLimiter = createMapsRateLimiter(30);
export const mapsPlaceDetailsRateLimiter = createMapsRateLimiter(60);
