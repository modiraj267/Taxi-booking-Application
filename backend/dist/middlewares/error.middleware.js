"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestIdMiddleware = requestIdMiddleware;
exports.notFoundHandler = notFoundHandler;
exports.errorHandler = errorHandler;
const node_crypto_1 = __importDefault(require("node:crypto"));
const zod_1 = require("zod");
const logger_1 = require("../config/logger");
const errors_1 = require("../utils/errors");
const formatters_1 = require("../utils/formatters");
function requestIdMiddleware(req, res, next) {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(incoming)
        ? incoming
        : node_crypto_1.default.randomUUID();
    req.requestId = id;
    res.setHeader('x-request-id', id);
    next();
}
function notFoundHandler(req, res) {
    res.status(404).json({
        code: 'NOT_FOUND',
        message: `Route not found: ${req.method} ${req.path}`,
        statusCode: 404,
        requestId: req.requestId,
        timestamp: new Date().toISOString(),
        path: req.originalUrl,
    });
}
function errorHandler(err, req, res, _next) {
    const requestId = req.requestId;
    const timestamp = new Date().toISOString();
    if (err instanceof errors_1.ApiError) {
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
    if (err instanceof zod_1.ZodError) {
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
    if (err && typeof err === 'object' && 'code' in err && err.code === 11000) {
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
    logger_1.logger.error({ requestId, path: req.originalUrl, err: (0, formatters_1.redactMessage)(err) }, 'Unhandled API error');
    res.status(500).json({
        code: 'INTERNAL_ERROR',
        message: 'An unexpected server error occurred.',
        statusCode: 500,
        requestId,
        timestamp,
        path: req.originalUrl,
    });
}
//# sourceMappingURL=error.middleware.js.map