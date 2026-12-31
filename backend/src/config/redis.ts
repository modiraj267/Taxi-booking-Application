import Redis from 'ioredis';
import { getEnv } from './env';
import { logger } from './logger';

let redisClient: Redis | null = null;
let devFallbackClient: Redis | null = null;
let devFallbackLogged = false;

interface MemoryEntry {
  value: string | Record<string, string>;
  expiresAtMs: number | null;
}

class DevMemoryRedis {
  private readonly store = new Map<string, MemoryEntry>();

  private getEntry(key: string): MemoryEntry | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAtMs !== null && entry.expiresAtMs <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }

  private ttlSeconds(key: string): number {
    const entry = this.getEntry(key);
    if (!entry) return -2;
    if (entry.expiresAtMs === null) return -1;
    return Math.max(1, Math.ceil((entry.expiresAtMs - Date.now()) / 1000));
  }

  async ping(): Promise<'PONG'> {
    return 'PONG';
  }

  async get(key: string): Promise<string | null> {
    const entry = this.getEntry(key);
    return entry && typeof entry.value === 'string' ? entry.value : null;
  }

  async set(key: string, value: string, mode?: string, ttlSec?: number): Promise<'OK'> {
    const expiresAtMs =
      mode?.toUpperCase() === 'EX' && typeof ttlSec === 'number'
        ? Date.now() + ttlSec * 1000
        : null;
    this.store.set(key, { value: String(value), expiresAtMs });
    return 'OK';
  }

  async del(...keys: string[]): Promise<number> {
    let removed = 0;
    for (const k of keys) {
      if (this.store.delete(k)) removed += 1;
    }
    return removed;
  }

  async expire(key: string, seconds: number): Promise<number> {
    const entry = this.getEntry(key);
    if (!entry) return 0;
    entry.expiresAtMs = Date.now() + seconds * 1000;
    return 1;
  }

  async incr(key: string): Promise<number> {
    const entry = this.getEntry(key);
    const current = entry && typeof entry.value === 'string' ? Number(entry.value) : 0;
    const next = (Number.isFinite(current) ? current : 0) + 1;
    this.store.set(key, { value: String(next), expiresAtMs: entry?.expiresAtMs ?? null });
    return next;
  }

  async hset(key: string, fieldOrMap: string | Record<string, string>, value?: string): Promise<number> {
    const entry = this.getEntry(key);
    const hash: Record<string, string> =
      entry && typeof entry.value === 'object' ? { ...entry.value } : {};
    let added = 0;
    if (typeof fieldOrMap === 'string') {
      if (!(fieldOrMap in hash)) added += 1;
      hash[fieldOrMap] = String(value ?? '');
    } else {
      for (const [k, v] of Object.entries(fieldOrMap)) {
        if (!(k in hash)) added += 1;
        hash[k] = String(v);
      }
    }
    this.store.set(key, { value: hash, expiresAtMs: entry?.expiresAtMs ?? null });
    return added;
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    const entry = this.getEntry(key);
    if (!entry || typeof entry.value !== 'object') return {};
    return { ...entry.value };
  }

  async hincrby(key: string, field: string, increment: number): Promise<number> {
    const entry = this.getEntry(key);
    const hash: Record<string, string> =
      entry && typeof entry.value === 'object' ? { ...entry.value } : {};
    const next = (Number(hash[field] ?? 0) || 0) + increment;
    hash[field] = String(next);
    this.store.set(key, { value: hash, expiresAtMs: entry?.expiresAtMs ?? null });
    return next;
  }

  async eval(script: string, numKeys: number, ...rest: Array<string | number>): Promise<unknown> {
    const keys = rest.slice(0, numKeys).map(String);
    const args = rest.slice(numKeys);

    // Atomic OTP challenge consume script
    if (numKeys === 1 && script.includes("'consumed'")) {
      const chKey = keys[0]!;
      const entry = this.getEntry(chKey);
      if (!entry || typeof entry.value !== 'object' || entry.value.status !== 'active') {
        return 0;
      }
      entry.value.status = 'consumed';
      return 1;
    }

    // Rate-limit + cooldown + supersede active challenge script
    if (numKeys === 4 && script.includes('COOLDOWN')) {
      const [cdKey, targetRateKey, ipRateKey, activeKey] = keys as [string, string, string, string];
      const maxSends = Number(args[0]);
      const ipMaxSends = Number(args[1]);
      const resendSec = Number(args[2]);
      const hourSec = Number(args[3]);
      const challengeId = String(args[4]);
      const expirySec = Number(args[5]);
      const chPrefix = String(args[6]);

      const cdTtl = this.ttlSeconds(cdKey);
      if (cdTtl > 0) return ['COOLDOWN', cdTtl];

      const pCount = Number((await this.get(targetRateKey)) ?? '0');
      if (pCount >= maxSends) return ['RATE_TARGET', Math.max(1, this.ttlSeconds(targetRateKey))];

      const ipCount = Number((await this.get(ipRateKey)) ?? '0');
      if (ipCount >= ipMaxSends) return ['RATE_IP', Math.max(1, this.ttlSeconds(ipRateKey))];

      await this.set(cdKey, '1', 'EX', resendSec);
      const np = await this.incr(targetRateKey);
      if (np === 1) await this.expire(targetRateKey, hourSec);
      const ni = await this.incr(ipRateKey);
      if (ni === 1) await this.expire(ipRateKey, hourSec);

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

  async quit(): Promise<'OK'> {
    this.store.clear();
    return 'OK';
  }

  disconnect(): void {
    this.store.clear();
  }
}

export function createDevMemoryRedis(): Redis {
  return new DevMemoryRedis() as unknown as Redis;
}

export function getRedisPrefix(): string {
  return getEnv().REDIS_KEY_PREFIX;
}

export function getRedisClient(): Redis {
  if (redisClient) return redisClient;
  const env = getEnv();
  redisClient = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    enableReadyCheck: true,
    connectTimeout: env.REDIS_CONNECT_TIMEOUT_MS,
    maxRetriesPerRequest: env.NODE_ENV === 'development' ? 0 : 2,
    retryStrategy(times) {
      if (env.NODE_ENV === 'development') return null;
      if (times > 5) return null; // bounded retries
      return Math.min(times * 250, 2000);
    },
  });
  redisClient.on('error', (err) => {
    if (env.NODE_ENV === 'development' && devFallbackClient) return;
    logger.warn({ err: err.message.replace(/rediss?:\/\/\S+/gi, 'redis://[REDACTED]') }, 'Redis client warning');
  });
  return redisClient;
}

export async function getConnectedRedis(): Promise<Redis> {
  if (devFallbackClient) return devFallbackClient;

  const env = getEnv();
  const client = getRedisClient();
  try {
    if (client.status === 'ready') return client;
    if (client.status === 'wait' || client.status === 'close' || client.status === 'end') {
      await client.connect();
    }
    await client.ping();
    return client;
  } catch (err) {
    if (env.NODE_ENV === 'development') {
      try {
        client.disconnect();
      } catch {
        // ignore
      }
      redisClient = null;
      if (!devFallbackClient) {
        devFallbackClient = createDevMemoryRedis();
      }
      if (!devFallbackLogged) {
        devFallbackLogged = true;
        logger.warn('Redis is not running locally; using in-memory OTP store (development mode only)');
      }
      return devFallbackClient;
    }
    throw err;
  }
}

export async function checkRedisHealth(): Promise<{ status: 'up' | 'down'; latencyMs?: number }> {
  const start = Date.now();
  try {
    const client = await getConnectedRedis();
    const pong = await client.ping();
    return pong === 'PONG' ? { status: 'up', latencyMs: Date.now() - start } : { status: 'down' };
  } catch {
    return { status: 'down' };
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch {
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

export function setRedisClientForTesting(client: Redis | null): void {
  redisClient = client;
  devFallbackClient = null;
  devFallbackLogged = false;
}
