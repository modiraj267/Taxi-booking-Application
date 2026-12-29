import Redis from 'ioredis';
import { getEnv } from './env';
import { logger } from './logger';

let redisClient: Redis | null = null;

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
    maxRetriesPerRequest: 2,
    retryStrategy(times) {
      if (times > 5) return null; // bounded retries
      return Math.min(times * 250, 2000);
    },
  });
  redisClient.on('error', (err) => {
    logger.warn({ err: err.message.replace(/rediss?:\/\/\S+/gi, 'redis://[REDACTED]') }, 'Redis client warning');
  });
  return redisClient;
}

export async function getConnectedRedis(): Promise<Redis> {
  const client = getRedisClient();
  if (client.status === 'ready') return client;
  if (client.status === 'wait' || client.status === 'close' || client.status === 'end') {
    await client.connect();
  }
  await client.ping();
  return client;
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
}

export function setRedisClientForTesting(client: Redis | null): void {
  redisClient = client;
}
