import type http from 'node:http';
import { Server, type Namespace, type Socket } from 'socket.io';
import { z } from 'zod';
import { getAllowedCorsOrigins, getEnv } from '../config/env';
import { logger } from '../config/logger';
import { NEARBY_VEHICLE_FILTERS, type AppType, type NearbyVehicleFilter } from '../constants';
import { SessionModel, UserModel } from '../models';
import { evaluateEffectiveAccess } from '../services/lifecycle.service';
import { locationService } from '../services/location.service';
import { mapsService } from '../services/maps.service';
import { tokenService } from '../services/token.service';
import { driverLocationBodySchema, latSchema, lngSchema } from '../validations/maps.validation';

interface SocketAuth {
  userId: string;
  sessionId: string;
  appType: AppType;
}

interface AreaSubscription {
  lat: number;
  lng: number;
  radiusMeters: number;
  category: NearbyVehicleFilter;
}

interface AuthedSocket extends Socket {
  data: {
    auth?: SocketAuth;
    areaSub?: AreaSubscription;
  };
}

const subscribeAreaSchema = z
  .object({
    lat: latSchema,
    lng: lngSchema,
    radiusMeters: z.number().finite().min(100).max(50000).optional().default(3000),
    category: z.enum(NEARBY_VEHICLE_FILTERS).optional().default('ALL'),
  })
  .strict();

const rideSubscribeSchema = z
  .object({
    rideId: z.string().trim().min(1).max(100),
  })
  .strict();

const NEARBY_PUSH_INTERVAL_MS = 4000;

let ioInstance: Server | null = null;
let broadcastTimer: NodeJS.Timeout | null = null;

function extractHandshakeToken(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const header = socket.handshake.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice('Bearer '.length).trim();
  }
  return null;
}

async function authenticateSocket(socket: AuthedSocket, requiredAppType: AppType): Promise<SocketAuth> {
  const token = extractHandshakeToken(socket);
  if (!token) {
    throw new Error('UNAUTHORIZED: Missing access token');
  }

  const claims = tokenService.verifyAccessToken(token);
  const declaredApp = socket.handshake.auth?.appType;
  if (typeof declaredApp === 'string' && declaredApp.toUpperCase() !== claims.app) {
    throw new Error('APP_MISMATCH: Token app does not match client appType');
  }
  if (claims.app !== requiredAppType) {
    throw new Error(`APP_MISMATCH: Namespace requires ${requiredAppType} session`);
  }

  const session = await SessionModel.findOne({
    publicId: claims.sid,
    userId: claims.sub,
    appType: claims.app,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select('publicId userId appType')
    .lean<{ publicId: string; userId: string; appType: AppType }>();

  if (!session) {
    throw new Error('SESSION_REVOKED: Session is expired or revoked');
  }

  const user = await UserModel.findOne({ publicId: claims.sub })
    .select('publicId roles')
    .lean<{ publicId: string; roles: string[] }>();

  if (!user || !user.roles.includes(session.appType)) {
    throw new Error('FORBIDDEN: Account not enrolled for this application');
  }

  const access = await evaluateEffectiveAccess(session.userId, session.appType);
  if (!access.allowed) {
    throw new Error(access.code ?? 'ACCOUNT_RESTRICTED');
  }

  return {
    userId: session.userId,
    sessionId: session.publicId,
    appType: session.appType,
  };
}

function attachNamespaceAuth(ns: Namespace, requiredAppType: AppType): void {
  ns.use(async (socket, next) => {
    try {
      (socket as AuthedSocket).data.auth = await authenticateSocket(socket as AuthedSocket, requiredAppType);
      next();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'UNAUTHORIZED';
      next(new Error(message));
    }
  });
}

async function pushNearbyDriversToSocket(socket: AuthedSocket): Promise<void> {
  const sub = socket.data.areaSub;
  if (!sub || !socket.connected) return;
  try {
    const drivers = await locationService.findNearbyDrivers(sub);
    socket.emit('map:nearby-drivers', { drivers });
  } catch (err) {
    logger.warn(
      { err: err instanceof Error ? err.message : String(err), socketId: socket.id },
      'Failed to push nearby drivers snapshot',
    );
  }
}

export function attachSocketServer(httpServer: http.Server): Server | null {
  const env = getEnv();
  if (!env.SOCKET_IO_ENABLED) return null;

  const allowedOrigins = getAllowedCorsOrigins(env);
  const io = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin(origin, cb) {
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  const driverNs = io.of('/driver');
  const rideNs = io.of('/ride');

  attachNamespaceAuth(driverNs, 'DRIVER');
  attachNamespaceAuth(rideNs, 'CUSTOMER');

  driverNs.on('connection', (rawSocket) => {
    const socket = rawSocket as AuthedSocket;
    const auth = socket.data.auth;
    if (!auth) {
      socket.disconnect(true);
      return;
    }

    socket.on('driver:location:update', async (rawPayload: unknown, ack?: (res: unknown) => void) => {
      const parsed = driverLocationBodySchema.safeParse(rawPayload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'VALIDATION_ERROR', message: 'Invalid location payload.' });
        return;
      }

      try {
        const result = await mapsService.updateDriverLocation(auth.userId, parsed.data, {
          enforceThrottle: true,
        });

        if (result.updated && parsed.data.rideId) {
          rideNs.to(`ride:${parsed.data.rideId}`).emit('ride:driver-location', {
            rideId: parsed.data.rideId,
            lat: parsed.data.lat,
            lng: parsed.data.lng,
            heading: Math.round(parsed.data.heading),
            etaSeconds: 0,
          });
        }

        ack?.({ ok: true, ...result });
      } catch (err) {
        const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : 'INTERNAL_ERROR';
        ack?.({ ok: false, code, message: 'Could not update driver location.' });
      }
    });

    socket.on('driver:location:offline', async (ack?: (res: unknown) => void) => {
      try {
        await mapsService.markDriverOffline(auth.userId);
        ack?.({ ok: true });
      } catch (err) {
        logger.warn(
          { err: err instanceof Error ? err.message : String(err), driverId: auth.userId },
          'Failed to mark driver offline',
        );
        ack?.({ ok: false });
      }
    });

    socket.on('disconnect', () => {
      // Redis TTL (DRIVER_LOCATION_TTL_SEC) naturally handles brief cellular drops.
    });
  });

  rideNs.on('connection', (rawSocket) => {
    const socket = rawSocket as AuthedSocket;
    if (!socket.data.auth) {
      socket.disconnect(true);
      return;
    }

    socket.on('map:subscribe-area', async (rawPayload: unknown, ack?: (res: unknown) => void) => {
      const parsed = subscribeAreaSchema.safeParse(rawPayload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'VALIDATION_ERROR', message: 'Invalid area subscription payload.' });
        return;
      }
      socket.data.areaSub = parsed.data;
      await pushNearbyDriversToSocket(socket);
      ack?.({ ok: true });
    });

    socket.on('map:unsubscribe-area', () => {
      delete socket.data.areaSub;
    });

    socket.on('ride:subscribe', (rawPayload: unknown, ack?: (res: unknown) => void) => {
      const parsed = rideSubscribeSchema.safeParse(rawPayload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'VALIDATION_ERROR' });
        return;
      }
      void socket.join(`ride:${parsed.data.rideId}`);
      ack?.({ ok: true });
    });

    socket.on('ride:unsubscribe', (rawPayload: unknown) => {
      const parsed = rideSubscribeSchema.safeParse(rawPayload);
      if (!parsed.success) return;
      void socket.leave(`ride:${parsed.data.rideId}`);
    });
  });

  broadcastTimer = setInterval(() => {
    const sockets = rideNs.sockets;
    if (!sockets || sockets.size === 0) return;
    for (const s of sockets.values()) {
      const authed = s as AuthedSocket;
      if (authed.data.areaSub) {
        void pushNearbyDriversToSocket(authed);
      }
    }
  }, NEARBY_PUSH_INTERVAL_MS);
  broadcastTimer.unref();

  ioInstance = io;
  logger.info('Socket.IO attached (/driver, /ride)');
  return io;
}

export async function closeSocketServer(): Promise<void> {
  if (broadcastTimer) {
    clearInterval(broadcastTimer);
    broadcastTimer = null;
  }
  if (ioInstance) {
    const current = ioInstance;
    ioInstance = null;
    await new Promise<void>((resolve) => {
      current.close(() => resolve());
    });
  }
}

export function getSocketServer(): Server | null {
  return ioInstance;
}
