"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRedisPrefix = getRedisPrefix;
exports.getRedisClient = getRedisClient;
exports.getConnectedRedis = getConnectedRedis;
exports.checkRedisHealth = checkRedisHealth;
exports.disconnectRedis = disconnectRedis;
exports.setRedisClientForTesting = setRedisClientForTesting;
const ioredis_1 = __importDefault(require("ioredis"));
const env_1 = require("./env");
const logger_1 = require("./logger");
let redisClient = null;
function getRedisPrefix() {
    return (0, env_1.getEnv)().REDIS_KEY_PREFIX;
}
function getRedisClient() {
    if (redisClient)
        return redisClient;
    const env = (0, env_1.getEnv)();
    redisClient = new ioredis_1.default(env.REDIS_URL, {
        lazyConnect: true,
        enableReadyCheck: true,
        connectTimeout: env.REDIS_CONNECT_TIMEOUT_MS,
        maxRetriesPerRequest: 2,
        retryStrategy(times) {
            if (times > 5)
                return null; // bounded retries
            return Math.min(times * 250, 2000);
        },
    });
    redisClient.on('error', (err) => {
        logger_1.logger.warn({ err: err.message.replace(/rediss?:\/\/\S+/gi, 'redis://[REDACTED]') }, 'Redis client warning');
    });
    return redisClient;
}
async function getConnectedRedis() {
    const client = getRedisClient();
    if (client.status === 'ready')
        return client;
    if (client.status === 'wait' || client.status === 'close' || client.status === 'end') {
        await client.connect();
    }
    await client.ping();
    return client;
}
async function checkRedisHealth() {
    const start = Date.now();
    try {
        const client = await getConnectedRedis();
        const pong = await client.ping();
        return pong === 'PONG' ? { status: 'up', latencyMs: Date.now() - start } : { status: 'down' };
    }
    catch {
        return { status: 'down' };
    }
}
async function disconnectRedis() {
    if (redisClient) {
        try {
            await redisClient.quit();
        }
        catch {
            redisClient.disconnect();
        }
        redisClient = null;
    }
}
function setRedisClientForTesting(client) {
    redisClient = client;
}
//# sourceMappingURL=redis.js.map