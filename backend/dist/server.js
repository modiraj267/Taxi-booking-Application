"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const rides_routes_1 = require("./routes/rides.routes");
const node_http_1 = __importDefault(require("node:http"));
const app_1 = require("./app");
const database_1 = require("./config/database");
const env_1 = require("./config/env");
const logger_1 = require("./config/logger");
const redis_1 = require("./config/redis");
const otp_service_1 = require("./services/otp.service");
async function bootstrap() {
    const env = (0, env_1.getEnv)();
    otp_service_1.otpService.sweepExpiredInbox();
    const app = (0, app_1.createApp)();
    const server = node_http_1.default.createServer(app);
    const sockets = (0, rides_routes_1.attachDispatch)(server);
    server.requestTimeout = env.REQUEST_TIMEOUT_MS;
    try {
        await (0, database_1.connectMongo)();
    }
    catch (err) {
        logger_1.logger.warn({ err: err instanceof Error ? err.message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[REDACTED]') : String(err) }, 'MongoDB initial connection failed; /health/ready will report degraded');
    }
    try {
        await (0, redis_1.getConnectedRedis)();
        logger_1.logger.info('Redis connected');
    }
    catch {
        logger_1.logger.warn('Redis initial connection failed; OTP routes fail closed until Redis is running');
    }
    server.listen(env.PORT, env.HOST, () => {
        logger_1.logger.info({
            host: env.HOST,
            port: env.PORT,
            apiPrefix: env.API_PREFIX,
            swagger: (0, env_1.isSwaggerEnabled)(env) ? `http://localhost:${env.PORT}/docs` : 'disabled',
        }, 'Taxi Express + MongoDB backend started');
    });
    const shutdown = async (signal) => {
        logger_1.logger.info({ signal }, 'Shutting down gracefully');
        sockets.disconnectSockets(true);
        server.close(async () => {
            await Promise.allSettled([(0, database_1.disconnectMongo)(), (0, redis_1.disconnectRedis)()]);
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 8000).unref();
    };
    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
}
bootstrap().catch((err) => {
    logger_1.logger.fatal({ err: err instanceof Error ? err.message : String(err) }, 'Fatal startup error');
    process.exit(1);
});
//# sourceMappingURL=server.js.map