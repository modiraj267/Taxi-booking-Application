"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const pino_http_1 = __importDefault(require("pino-http"));
const env_1 = require("./config/env");
const logger_1 = require("./config/logger");
const swagger_1 = require("./config/swagger");
const error_middleware_1 = require("./middlewares/error.middleware");
const rateLimit_middleware_1 = require("./middlewares/rateLimit.middleware");
const routes_1 = require("./routes");
function createApp() {
    const env = (0, env_1.getEnv)();
    const app = (0, express_1.default)();
    app.disable('x-powered-by');
    app.use(error_middleware_1.requestIdMiddleware);
    app.use((0, pino_http_1.default)({
        logger: logger_1.logger,
        genReqId: (req) => req.requestId ?? 'unknown',
        autoLogging: env.NODE_ENV !== 'test',
    }));
    app.use((0, helmet_1.default)({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
        contentSecurityPolicy: (0, env_1.isSwaggerEnabled)(env) ? false : undefined,
    }));
    app.use((0, cors_1.default)({
        origin(origin, cb) {
            if (!origin)
                return cb(null, true);
            if ((0, env_1.getAllowedCorsOrigins)(env).includes(origin))
                return cb(null, true);
            return cb(new Error('Origin not allowed by CORS'));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-App-Type', 'X-Request-Id'],
    }));
    app.use(express_1.default.json({ limit: '256kb' }));
    app.use(rateLimit_middleware_1.globalRateLimiter);
    (0, swagger_1.mountSwagger)(app);
    app.use(env.API_PREFIX, (0, routes_1.buildApiRouter)());
    app.use(error_middleware_1.notFoundHandler);
    app.use(error_middleware_1.errorHandler);
    return app;
}
//# sourceMappingURL=app.js.map