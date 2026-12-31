"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthController = void 0;
const database_1 = require("../config/database");
const env_1 = require("../config/env");
const redis_1 = require("../config/redis");
exports.healthController = {
    live(_req, res) {
        res.status(200).json({
            status: 'ok',
            service: 'taxi-backend',
            scope: 'auth-to-home',
            env: (0, env_1.getEnv)().NODE_ENV,
            timestamp: new Date().toISOString(),
        });
    },
    async ready(_req, res) {
        const [mongodb, redis] = await Promise.all([(0, database_1.checkMongoHealth)(), (0, redis_1.checkRedisHealth)()]);
        const ready = mongodb.status === 'up' && redis.status === 'up';
        res.status(ready ? 200 : 503).json({
            status: ready ? 'ready' : 'degraded',
            mongodb: mongodb.status,
            redis: redis.status,
            mongoLatencyMs: mongodb.latencyMs,
            redisLatencyMs: redis.latencyMs,
            timestamp: new Date().toISOString(),
        });
    },
};
//# sourceMappingURL=health.controller.js.map