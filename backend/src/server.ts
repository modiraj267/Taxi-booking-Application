import http from 'node:http';
import { createApp } from './app';
import { connectMongo, disconnectMongo } from './config/database';
import { getEnv, isSwaggerEnabled } from './config/env';
import { logger } from './config/logger';
import { disconnectRedis, getConnectedRedis } from './config/redis';
import { attachSocketServer, closeSocketServer } from './realtime/socket';
import { otpService } from './services/otp.service';

async function bootstrap() {
  const env = getEnv();
  otpService.sweepExpiredInbox();

  const app = createApp();
  const server = http.createServer(app);
  server.requestTimeout = env.REQUEST_TIMEOUT_MS;
  attachSocketServer(server);

  try {
    await connectMongo();
  } catch (err) {
    logger.warn(
      { err: err instanceof Error ? err.message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[REDACTED]') : String(err) },
      'MongoDB initial connection failed; /health/ready will report degraded',
    );
  }

  try {
    await getConnectedRedis();
    logger.info('Redis connected');
  } catch {
    logger.warn('Redis initial connection failed; OTP routes fail closed until Redis is running');
  }

  server.listen(env.PORT, env.HOST, () => {
    logger.info(
      {
        host: env.HOST,
        port: env.PORT,
        apiPrefix: env.API_PREFIX,
        swagger: isSwaggerEnabled(env) ? `http://localhost:${env.PORT}/docs` : 'disabled',
      },
      'Taxi Express + MongoDB backend started',
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully');
    await closeSocketServer();
    server.close(async () => {
      await Promise.allSettled([disconnectMongo(), disconnectRedis()]);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 8000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.fatal({ err: err instanceof Error ? err.message : String(err) }, 'Fatal startup error');
  process.exit(1);
});
