"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = void 0;
exports.createLogger = createLogger;
const pino_1 = __importDefault(require("pino"));
const env_1 = require("./env");
function createLogger() {
    const env = (0, env_1.getEnv)();
    return (0, pino_1.default)({
        level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
        redact: {
            paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'res.headers["set-cookie"]',
                'password',
                'passwordHash',
                'otp',
                'refreshToken',
                'refreshTokenHash',
                'accessToken',
                'mongodbUri',
                'MONGODB_URI',
                'REDIS_URL',
                'storageKey',
            ],
            censor: '[REDACTED]',
        },
        formatters: {
            level(label) {
                return { level: label };
            },
        },
        timestamp: pino_1.default.stdTimeFunctions.isoTime,
    });
}
exports.logger = createLogger();
//# sourceMappingURL=logger.js.map