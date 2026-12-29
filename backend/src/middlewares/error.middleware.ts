import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../config/logger';
import { ApiError } from '../utils/errors';
import { redactMessage } from '../utils/formatters';

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.headers['x-request-id'];
  const id =
    typeof incoming === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(incoming)
      ? incoming
      : crypto.randomUUID();
  req.requestId = id;
  res.setHeader('x-request-id', id);
  next();
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    code: 'NOT_FOUND',
    message: `Route not found: ${req.method} ${req.path}`,
    statusCode: 404,
    requestId: req.requestId,
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.requestId;
  const timestamp = new Date().toISOString();

  if (err instanceof ApiError) {
    if (err.retryAfterSeconds) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
    }
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      statusCode: err.statusCode,
      ...(err.retryAfterSeconds !== undefined ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
      ...(err.details !== undefined ? { details: err.details } : {}),
      requestId,
      timestamp,
      path: req.originalUrl,
    });
    return;
  }

  if (err instanceof ZodError) {
    const first = err.issues[0];
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: first ? `${first.path.join('.') || 'body'}: ${first.message}` : 'Validation failed',
      statusCode: 400,
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      requestId,
      timestamp,
      path: req.originalUrl,
    });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err && (err as { code?: number }).code === 11000) {
    res.status(409).json({
      code: 'CONFLICT',
      message: 'A record with this unique value already exists.',
      statusCode: 409,
      requestId,
      timestamp,
      path: req.originalUrl,
    });
    return;
  }

  logger.error({ requestId, path: req.originalUrl, err: redactMessage(err) }, 'Unhandled API error');
  res.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'An unexpected server error occurred.',
    statusCode: 500,
    requestId,
    timestamp,
    path: req.originalUrl,
  });
}
