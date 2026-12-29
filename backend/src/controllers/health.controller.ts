import type { Request, Response } from 'express';
import { checkMongoHealth } from '../config/database';
import { getEnv } from '../config/env';
import { checkRedisHealth } from '../config/redis';

export const healthController = {
  live(_req: Request, res: Response) {
    res.status(200).json({
      status: 'ok',
      service: 'taxi-backend',
      scope: 'auth-to-home',
      env: getEnv().NODE_ENV,
      timestamp: new Date().toISOString(),
    });
  },

  async ready(_req: Request, res: Response) {
    const [mongodb, redis] = await Promise.all([checkMongoHealth(), checkRedisHealth()]);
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
