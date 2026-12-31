"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRateLimiter = exports.globalRateLimiter = void 0;
exports.createMapsUserRateLimiter = createMapsUserRateLimiter;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
exports.globalRateLimiter = (0, express_rate_limit_1.default)({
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
exports.authRateLimiter = (0, express_rate_limit_1.default)({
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
function createMapsUserRateLimiter(maxPerMinute, scope) {
    return (0, express_rate_limit_1.default)({
        windowMs: 60 * 1000,
        max: maxPerMinute,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        keyGenerator: (req) => `${scope}:${req.auth?.userId ?? req.ip ?? 'anon'}`,
        message: {
            code: 'RATE_LIMITED',
            message: 'Too many map requests. Please slow down and retry shortly.',
            statusCode: 429,
        },
    });
}
//# sourceMappingURL=rateLimit.middleware.js.map