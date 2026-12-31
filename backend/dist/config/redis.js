"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDevMemoryRedis = createDevMemoryRedis;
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
let devFallbackClient = null;
let devFallbackLogged = false;
class DevMemoryRedis {
    store = new Map();
    getEntry(key) {
        const entry = this.store.get(key);
        if (!entry)
            return null;
        if (entry.expiresAtMs !== null && entry.expiresAtMs <= Date.now()) {
            this.store.delete(key);
            return null;
        }
        return entry;
    }
    ttlSeconds(key) {
        const entry = this.getEntry(key);
        if (!entry)
            return -2;
        if (entry.expiresAtMs === null)
            return -1;
        return Math.max(1, Math.ceil((entry.expiresAtMs - Date.now()) / 1000));
    }
    async ping() {
        return 'PONG';
    }
    async get(key) {
        const entry = this.getEntry(key);
        return entry && typeof entry.value === 'string' ? entry.value : null;
    }
    async set(key, value, mode, ttlSec) {
        const expiresAtMs = mode?.toUpperCase() === 'EX' && typeof ttlSec === 'number'
            ? Date.now() + ttlSec * 1000
            : null;
        this.store.set(key, { value: String(value), expiresAtMs });
        return 'OK';
    }
    async del(...keys) {
        let removed = 0;
        for (const k of keys) {
            if (this.store.delete(k))
                removed += 1;
        }
        return removed;
    }
    async expire(key, seconds) {
        const entry = this.getEntry(key);
        if (!entry)
            return 0;
        entry.expiresAtMs = Date.now() + seconds * 1000;
        return 1;
    }
    async incr(key) {
        const entry = this.getEntry(key);
        const current = entry && typeof entry.value === 'string' ? Number(entry.value) : 0;
        const next = (Number.isFinite(current) ? current : 0) + 1;
        this.store.set(key, { value: String(next), expiresAtMs: entry?.expiresAtMs ?? null });
        return next;
    }
    async hset(key, fieldOrMap, value) {
        const entry = this.getEntry(key);
        const hash = entry && typeof entry.value === 'object' ? { ...entry.value } : {};
        let added = 0;
        if (typeof fieldOrMap === 'string') {
            if (!(fieldOrMap in hash))
                added += 1;
            hash[fieldOrMap] = String(value ?? '');
        }
        else {
            for (const [k, v] of Object.entries(fieldOrMap)) {
                if (!(k in hash))
                    added += 1;
                hash[k] = String(v);
            }
        }
        this.store.set(key, { value: hash, expiresAtMs: entry?.expiresAtMs ?? null });
        return added;
    }
    async hgetall(key) {
        const entry = this.getEntry(key);
        if (!entry || typeof entry.value !== 'object')
            return {};
        return { ...entry.value };
    }
    async hincrby(key, field, increment) {
        const entry = this.getEntry(key);
        const hash = entry && typeof entry.value === 'object' ? { ...entry.value } : {};
        const next = (Number(hash[field] ?? 0) || 0) + increment;
        hash[field] = String(next);
        this.store.set(key, { value: hash, expiresAtMs: entry?.expiresAtMs ?? null });
        return next;
    }
    async eval(script, numKeys, ...rest) {
        const keys = rest.slice(0, numKeys).map(String);
        const args = rest.slice(numKeys);
        // Atomic OTP challenge consume script
        if (numKeys === 1 && script.includes("'consumed'")) {
            const chKey = keys[0];
            const entry = this.getEntry(chKey);
            if (!entry || typeof entry.value !== 'object' || entry.value.status !== 'active') {
                return 0;
            }
            entry.value.status = 'consumed';
            return 1;
        }
        // Rate-limit + cooldown + supersede active challenge script
        if (numKeys === 4 && script.includes('COOLDOWN')) {
            const [cdKey, targetRateKey, ipRateKey, activeKey] = keys;
            const maxSends = Number(args[0]);
            const ipMaxSends = Number(args[1]);
            const resendSec = Number(args[2]);
            const hourSec = Number(args[3]);
            const challengeId = String(args[4]);
            const expirySec = Number(args[5]);
            const chPrefix = String(args[6]);
            const cdTtl = this.ttlSeconds(cdKey);
            if (cdTtl > 0)
                return ['COOLDOWN', cdTtl];
            const pCount = Number((await this.get(targetRateKey)) ?? '0');
            if (pCount >= maxSends)
                return ['RATE_TARGET', Math.max(1, this.ttlSeconds(targetRateKey))];
            const ipCount = Number((await this.get(ipRateKey)) ?? '0');
            if (ipCount >= ipMaxSends)
                return ['RATE_IP', Math.max(1, this.ttlSeconds(ipRateKey))];
            await this.set(cdKey, '1', 'EX', resendSec);
            const np = await this.incr(targetRateKey);
            if (np === 1)
                await this.expire(targetRateKey, hourSec);
            const ni = await this.incr(ipRateKey);
            if (ni === 1)
                await this.expire(ipRateKey, hourSec);
            const oldId = (await this.get(activeKey)) ?? '';
            if (oldId) {
                const oldKey = `${chPrefix}${oldId}`;
                if (this.getEntry(oldKey)) {
                    await this.hset(oldKey, 'status', 'superseded');
                }
            }
            await this.set(activeKey, challengeId, 'EX', expirySec);
            return ['OK', oldId];
        }
        throw new Error('Unsupported Lua script in DevMemoryRedis');
    }
    async quit() {
        this.store.clear();
        return 'OK';
    }
    disconnect() {
        this.store.clear();
    }
}
function createDevMemoryRedis() {
    return new DevMemoryRedis();
}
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
        maxRetriesPerRequest: env.NODE_ENV === 'development' ? 0 : 2,
        retryStrategy(times) {
            if (env.NODE_ENV === 'development')
                return null;
            if (times > 5)
                return null; // bounded retries
            return Math.min(times * 250, 2000);
        },
    });
    redisClient.on('error', (err) => {
        if (env.NODE_ENV === 'development' && devFallbackClient)
            return;
        logger_1.logger.warn({ err: err.message.replace(/rediss?:\/\/\S+/gi, 'redis://[REDACTED]') }, 'Redis client warning');
    });
    return redisClient;
}
async function getConnectedRedis() {
    if (devFallbackClient)
        return devFallbackClient;
    const env = (0, env_1.getEnv)();
    const client = getRedisClient();
    try {
        if (client.status === 'ready')
            return client;
        if (client.status === 'wait' || client.status === 'close' || client.status === 'end') {
            await client.connect();
        }
        await client.ping();
        return client;
    }
    catch (err) {
        if (env.NODE_ENV === 'development') {
            try {
                client.disconnect();
            }
            catch {
                // ignore
            }
            redisClient = null;
            if (!devFallbackClient) {
                devFallbackClient = createDevMemoryRedis();
            }
            if (!devFallbackLogged) {
                devFallbackLogged = true;
                logger_1.logger.warn('Redis is not running locally; using in-memory OTP store (development mode only)');
            }
            return devFallbackClient;
        }
        throw err;
    }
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
    if (devFallbackClient) {
        devFallbackClient.disconnect();
        devFallbackClient = null;
    }
    devFallbackLogged = false;
}
function setRedisClientForTesting(client) {
    redisClient = client;
    devFallbackClient = null;
    devFallbackLogged = false;
}
//# sourceMappingURL=redis.js.map