import type { ApiErrorCode } from '../types';

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode;
  public readonly retryAfterSeconds?: number;
  public readonly details?: unknown;

  constructor(
    statusCode: number,
    code: ApiErrorCode,
    message: string,
    options?: { retryAfterSeconds?: number; details?: unknown },
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.details = options?.details;
  }
}

export function badRequest(code: ApiErrorCode, message: string, details?: unknown): ApiError {
  return new ApiError(400, code, message, { details });
}

export function unauthorized(code: ApiErrorCode, message: string): ApiError {
  return new ApiError(401, code, message);
}

export function forbidden(code: ApiErrorCode, message: string): ApiError {
  return new ApiError(403, code, message);
}

export function notFound(code: ApiErrorCode, message: string): ApiError {
  return new ApiError(404, code, message);
}

export function conflict(code: ApiErrorCode, message: string): ApiError {
  return new ApiError(409, code, message);
}

export function gone(code: ApiErrorCode, message: string): ApiError {
  return new ApiError(410, code, message);
}

export function tooManyRequests(code: ApiErrorCode, message: string, retryAfterSeconds?: number): ApiError {
  return new ApiError(429, code, message, { retryAfterSeconds });
}

export function unprocessableEntity(code: ApiErrorCode, message: string, details?: unknown): ApiError {
  return new ApiError(422, code, message, { details });
}

export function badGateway(code: ApiErrorCode, message: string): ApiError {
  return new ApiError(502, code, message);
}

export function serviceUnavailable(code: ApiErrorCode, message: string): ApiError {
  return new ApiError(503, code, message);
}
