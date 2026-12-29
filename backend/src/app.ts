import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { getAllowedCorsOrigins, getEnv, isSwaggerEnabled } from './config/env';
import { logger } from './config/logger';
import { mountSwagger } from './config/swagger';
import {
  errorHandler,
  notFoundHandler,
  requestIdMiddleware,
} from './middlewares/error.middleware';
import { globalRateLimiter } from './middlewares/rateLimit.middleware';
import { buildApiRouter } from './routes';

export function createApp() {
  const env = getEnv();
  const app = express();

  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req as express.Request).requestId ?? 'unknown',
      autoLogging: env.NODE_ENV !== 'test',
    }),
  );
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: isSwaggerEnabled(env) ? false : undefined,
    }),
  );
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin) return cb(null, true);
        if (getAllowedCorsOrigins(env).includes(origin)) return cb(null, true);
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-App-Type', 'X-Request-Id'],
    }),
  );
  app.use(express.json({ limit: '256kb' }));
  app.use(globalRateLimiter);

  mountSwagger(app);
  app.use(env.API_PREFIX, buildApiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
