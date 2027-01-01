# Customer <-> Backend <-> Driver Flow & API Reference Pack (For ChatGPT)

> **How to use this file with ChatGPT:**
> Upload this file to ChatGPT and send this short message:
> `"Read this file completely and follow the 'Prompt for ChatGPT' section at the top. Explain everything in simple Gujarati (Roman script) with English technical terms."`

---

## Prompt for ChatGPT

You are a Senior Full-Stack & Mobile Architect teaching a developer.
Based strictly on the code and API specifications included in this file, explain the complete **Customer <-> Backend <-> Driver** flow of this Taxi Booking Application in simple, easy-to-read **Gujarati (written in Roman/English script)** while keeping technical terms (`API`, `Socket.IO`, `Redis`, `MongoDB`, `RTK Query`, `JWT`, `OTP`, `TTL`, `Geo`) in English.

Please cover every single part step-by-step without skipping details:
1. **End-to-End Architecture & Flow Diagram**: How Customer App, Driver App, Express API, MongoDB, Redis, and Socket.IO interact.
2. **Auth & Session Headers (`baseApi.ts`, `session.ts`)**: How `X-App-Type` (`CUSTOMER` / `DRIVER`), `Authorization: Bearer <token>`, `401` auto-refresh (`renewSession()`), and Socket.IO JWT handshake work.
3. **Maps APIs (`/api/v1/maps/*`)**: How `HomeScreen`, `ChooseDestinationScreen`, `ChooseRideScreen`, `ConfirmSpotScreen`, and `DriverMap` use `reverse-geocode`, `autocomplete`, `place-details`, and `route`.
4. **Driver Availability & GPS Heartbeat (`POST /api/v1/rides/presence`)**: How `DriverDispatch.tsx` tracks GPS (`expo-location`) and sends a heartbeat every 7s, and how backend stores it in Redis (`dispatch:geo:auto` / `dispatch:geo:car` + `dispatch:expiry` + 30s TTL `dispatch:driver:<id>`).
5. **Customer Ride Request (`POST /api/v1/rides/request`)**: How nearby drivers (within 5 km, max 10) are matched, how `Ride` is saved in MongoDB with a 60s expiry, and how `ride:changed` is emitted via Socket.IO.
6. **Real-Time Sync (`useDispatchState` + `GET /api/v1/rides/state` + Socket.IO)**: Why Socket.IO only sends `ride:changed` (without payload) and how both apps refetch `/rides/state`, including `AppState` foreground/background handling and `10s` / `60s` polling intervals.
7. **Complete Ride Lifecycle (`POST /api/v1/rides/:id/:action`)**: Explain `accept`, `decline`, `arrive`, `start` (6-digit OTP & max 5 attempts), `complete`, and `cancel`, plus `expired` status.
8. **Concurrency, Indexes & Edge Cases**: Partial unique MongoDB indexes (`active: true`), atomic `findOneAndUpdate`, Redis `prunePositions`, and what happens if driver goes offline or OTP fails 5 times.
9. **5-Question Mini Quiz** at the end in Gujarati to test understanding.

---

## 1. Development & Flow Rules (`docs/foreground-dispatch.md`)

- Both Customer App and Driver App must point to the same backend (`API_PREFIX` `/api/v1`).
- Run one backend instance for Socket.IO room delivery (`CUSTOMER:<userId>`, `DRIVER:<userId>`).
- No FCM, background tracking, or push notifications are used — dispatch works in the foreground via Socket.IO `ride:changed` + foreground polling (`10s` when active or disconnected, `60s` when connected and idle).
- Driver must be `VERIFIED`, `isVerified: true`, `isProfileComplete: true`, `isOperational: true`, `accountStatus: 'ACTIVE'` in `DriverModel` to go online or accept rides.
- A driver cannot take their own customer booking (`id !== customer`).
- Vehicle types supported in dispatch: `'auto' | 'car'`.
- Customer ride booking currently requires immediate cash ride (`paymentMethod === 'cash'` and no `scheduledAtLabel`).
- Nearby matching radius: **5 km**, up to **10** available drivers offered simultaneously, offer expires in **60 seconds**.
- Driver heartbeat TTL in Redis: **30 seconds** (`DriverDispatch.tsx` sends heartbeat every **7 seconds**).
- OTP: 6-digit numeric code generated on `accept`, shown to customer during `accepted` and `arrived`, verified on `start` with max **5 attempts**.

---

## 2. All API Endpoints Overview

Base URL: `<HOST>/api/v1`

### A. Auth & User APIs (Mobile Session)
- `POST /api/v1/auth/send-otp` — Send OTP
- `POST /api/v1/auth/verify-otp` — Verify OTP & issue access + refresh tokens
- `POST /api/v1/auth/resend-otp` — Resend OTP
- `POST /api/v1/auth/refresh` — Rotate refresh token (`{ refreshToken, appType }`)
- `POST /api/v1/auth/logout` — Logout (`{ refreshToken }`)
- `GET /api/v1/auth/me` — Fetch authenticated user profile (Bearer token)
- `POST /api/v1/users/complete-profile` — Complete user profile
- `PATCH /api/v1/users/me` — Update user profile

### B. Maps APIs (`backend/src/routes/maps.routes.ts`, all require `authenticateMobile`)
- `GET /api/v1/maps/autocomplete?q=...&lat=...&lng=...&limit=10` (Rate limit: 30)
- `GET /api/v1/maps/place-details?placeId=osm:N123` (Rate limit: 60)
- `GET /api/v1/maps/reverse-geocode?lat=...&lng=...` (Rate limit: 30)
- `POST /api/v1/maps/route` — Body: `{ origin: {lat, lng}, destination: {lat, lng}, stops?: [{lat, lng}] }` (max 5 stops, Rate limit: 30) -> returns `{ distanceMeters, durationSeconds, polyline }`

### C. Rides & Dispatch APIs (`backend/src/routes/rides.routes.ts`, all require `authenticateMobile`)
- `GET /api/v1/rides/state` — Returns `{ ride, offer, location, online, last }` (`Cache-Control: no-store`)
- `POST /api/v1/rides/presence` (Driver only) — Body: `{ online: false }` OR `{ online: true, vehicle: 'auto' | 'car', location: { lat, lng } }`
- `POST /api/v1/rides/request` (Customer only) — Body: `{ pickup: {lat, lng, label}, destination: {lat, lng, label}, stops: [{lat, lng, label}], vehicle: 'auto' | 'car' }`
- `POST /api/v1/rides/:id/:action`:
  - Customer allowed action: `cancel`
  - Driver allowed actions: `accept`, `decline`, `arrive`, `start` (body `{ otp: "123456" }`), `complete`, `cancel`

### D. Socket.IO (`attachDispatch` on HTTP server root)
- Transport: `websocket`
- Auth handshake: `{ auth: { token: accessToken } }`
- Server joins socket to room: `CUSTOMER:<userId>` or `DRIVER:<userId>`
- Emitted event: `ride:changed` (no payload — triggers `GET /api/v1/rides/state` refetch on clients)

---

## 3. Backend Source Code

### `backend/src/routes/index.ts`
```ts
import { rideRoutes } from './rides.routes';
import { Router } from 'express';
import { adminRoutes } from './admin.routes';
import { authRoutes } from './auth.routes';
import { healthRoutes } from './health.routes';
import { mapsRoutes } from './maps.routes';
import { userRoutes } from './user.routes';

export function buildApiRouter(): Router {
  const router = Router();
  router.use('/health', healthRoutes);
  router.use('/auth', authRoutes);
  router.use('/users', userRoutes);
  router.use('/maps', mapsRoutes);
  router.use('/rides', rideRoutes);
  router.use('/admin', adminRoutes);
  return router;
}
```

### `backend/src/routes/maps.routes.ts`
```ts
import { Router } from 'express';
import { mapsController } from '../controllers/maps.controller';
import { authenticateMobile } from '../middlewares/auth.middleware';
import { createMapsUserRateLimiter } from '../middlewares/rateLimit.middleware';
import { validateBody, validateQuery } from '../middlewares/validation.middleware';
import {
  autocompleteQuerySchema,
  placeDetailsQuerySchema,
  reverseGeocodeQuerySchema,
  routeBodySchema,
} from '../validations/maps.validation';

export const mapsRoutes = Router();

mapsRoutes.get(
  '/autocomplete',
  authenticateMobile,
  createMapsUserRateLimiter(30, 'maps:autocomplete'),
  validateQuery(autocompleteQuerySchema),
  mapsController.autocomplete,
);

mapsRoutes.get(
  '/place-details',
  authenticateMobile,
  createMapsUserRateLimiter(60, 'maps:place-details'),
  validateQuery(placeDetailsQuerySchema),
  mapsController.placeDetails,
);

mapsRoutes.get(
  '/reverse-geocode',
  authenticateMobile,
  createMapsUserRateLimiter(30, 'maps:reverse-geocode'),
  validateQuery(reverseGeocodeQuerySchema),
  mapsController.reverseGeocode,
);

mapsRoutes.post(
  '/route',
  authenticateMobile,
  createMapsUserRateLimiter(30, 'maps:route'),
  validateBody(routeBodySchema),
  mapsController.route,
);
```

### `backend/src/validations/maps.validation.ts`
```ts
import { z } from 'zod';

const numericCoord = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (typeof val === 'number') return val;
      if (typeof val === 'string' && val.trim() !== '') return Number(val);
      return Number.NaN;
    },
    z
      .number({ message: `${label} must be a valid number` })
      .finite(`${label} must be finite`)
      .min(min, `${label} must be >= ${min}`)
      .max(max, `${label} must be <= ${max}`),
  );

const optionalNumericCoord = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
        return undefined;
      }
      if (typeof val === 'number') return val;
      if (typeof val === 'string') return Number(val);
      return Number.NaN;
    },
    z
      .number({ message: `${label} must be a valid number` })
      .finite(`${label} must be finite`)
      .min(min, `${label} must be >= ${min}`)
      .max(max, `${label} must be <= ${max}`)
      .optional(),
  );

const bodyCoordSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

export const autocompleteQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(2, 'q must be at least 2 characters')
      .max(120, 'q must be at most 120 characters'),
    lat: optionalNumericCoord(-90, 90, 'lat'),
    lng: optionalNumericCoord(-180, 180, 'lng'),
    limit: z.preprocess(
      (val) => {
        if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
          return 6;
        }
        if (typeof val === 'number') return val;
        if (typeof val === 'string') return Number(val);
        return Number.NaN;
      },
      z.number().int().min(1).max(10).default(6),
    ),
  })
  .superRefine((data, ctx) => {
    if ((data.lat !== undefined) !== (data.lng !== undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['lat'],
        message: 'Both lat and lng must be provided together',
      });
    }
  });

export const placeDetailsQuerySchema = z.object({
  placeId: z
    .string()
    .trim()
    .regex(/^osm:(N|W|R)\d+$/i, 'placeId must be in osm:N<id>, osm:W<id>, or osm:R<id> format')
    .transform((val) => {
      const match = /^osm:([nwr])(\d+)$/i.exec(val)!;
      return `osm:${match[1]!.toUpperCase()}${match[2]!}`;
    }),
});

export const reverseGeocodeQuerySchema = z.object({
  lat: numericCoord(-90, 90, 'lat'),
  lng: numericCoord(-180, 180, 'lng'),
});

export const routeBodySchema = z.object({
  origin: bodyCoordSchema,
  destination: bodyCoordSchema,
  stops: z.array(bodyCoordSchema).max(5, 'Maximum 5 ordered stops allowed').default([]),
});
```

### `backend/src/routes/rides.routes.ts`
```ts
import { randomInt } from 'node:crypto';
import type http from 'node:http';
import mongoose, { Schema } from 'mongoose';
import { Router } from 'express';
import { Server } from 'socket.io';
import { z } from 'zod';
import { getConnectedRedis, getRedisPrefix } from '../config/redis';
import { authenticateMobile } from '../middlewares/auth.middleware';
import { DriverModel } from '../models';
import { tokenService } from '../services/token.service';
import { mapsService } from '../services/maps.service';

const coord = z.object({ lat: z.number().min(-85).max(85), lng: z.number().min(-180).max(180) });
const spot = coord.extend({ label: z.string().trim().min(1).max(500) });
const vehicle = z.enum(['car', 'auto']);
const booking = z.object({
  pickup: spot, destination: spot, stops: z.array(spot).max(5).default([]), vehicle,
});
const presence = z.discriminatedUnion('online', [
  z.object({ online: z.literal(false) }),
  z.object({ online: z.literal(true), location: coord, vehicle }),
]);
const point = new Schema({ lat: Number, lng: Number, label: String }, { _id: false });
const schema = new Schema({
  customer: { type: String, required: true }, driver: String, driverName: String,
  active: { type: Boolean, default: true }, status: { type: String, default: 'searching' },
  pickup: point, destination: point, stops: [point], vehicle: String,
  offered: [String], expires: Date, otp: String, attempts: { type: Number, default: 0 },
  distanceMeters: Number, durationSeconds: Number, polyline: String,
}, { timestamps: true });
// Atomic acceptance on one document plus uniqueness across competing rides.
schema.index({ customer: 1 }, { unique: true, partialFilterExpression: { active: true } });
schema.index({ driver: 1 }, { unique: true, partialFilterExpression: { active: true, driver: { $type: 'string' } } });
schema.index({ active: 1, status: 1, expires: 1 });
schema.index({ offered: 1, active: 1 });
export const Ride = mongoose.model('Ride', schema);
type Trip = InstanceType<typeof Ride>;

let io: Server | undefined;
export function attachDispatch(server: http.Server) {
  const sockets = new Server(server, { transports: ['websocket'], maxHttpBufferSize: 4096 });
  io = sockets;
  sockets.use((socket, next) => {
    try {
      const claims = tokenService.verifyAccessToken(socket.handshake.auth.token);
      socket.data.room = claims.app + ':' + claims.sub;
      socket.data.until = claims.exp * 1000;
      next();
    } catch { next(new Error('Sign in again')); }
  });
  sockets.on('connection', socket => {
    void socket.join(socket.data.room);
    const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.until - Date.now()));
    socket.on('disconnect', () => clearTimeout(expiry));
  });
  const timer = setInterval(() => {
    void prunePositions().catch(() => undefined);
  }, 30000);
  timer.unref();
  server.once('close', () => clearInterval(timer));
  return sockets;
}

// Sockets only invalidate cached state. Every read and write passes mobile session checks.
function notify(ride: Trip) {
  const rooms = ['CUSTOMER:' + ride.customer, ...ride.offered.map(id => 'DRIVER:' + id)];
  if (ride.driver) rooms.push('DRIVER:' + ride.driver);
  io?.to(rooms).emit('ride:changed');
}

const key = (id: string) => getRedisPrefix() + 'dispatch:driver:' + id;
const expiryKey = () => getRedisPrefix() + 'dispatch:expiry';
const geo = (kind: string) => getRedisPrefix() + 'dispatch:geo:' + kind;
// GEO members have no individual TTL. Remove stale positions atomically with
// their heartbeat deadlines so a concurrent refresh cannot lose a live driver.
async function prunePositions() {
  const redis = await getConnectedRedis();
  if (typeof redis.georadius !== 'function') {
    for (const id of localDrivers.keys()) if (!await redis.get(key(id))) localDrivers.delete(id);
    return;
  }
  await redis.eval(`
    local ids = redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', ARGV[1], 'LIMIT', 0, 500)
    if #ids > 0 then
      for i = 1, 3 do redis.call('ZREM', KEYS[i], unpack(ids)) end
    end
    return #ids
  `, 3, expiryKey(), geo('auto'), geo('car'), Date.now());
}

async function eligible(userId: string) {
  return DriverModel.findOne({ userId, isProfileComplete: true, isOperational: true,
    verificationStatus: 'VERIFIED', isVerified: true, accountStatus: 'ACTIVE', deletedAt: null });
}
async function position(id: string) {
  const raw = await (await getConnectedRedis()).get(key(id));
  return raw ? JSON.parse(raw) as { vehicle: string; location: z.infer<typeof coord> } : null;
}
// DevMemoryRedis has no GEO commands. Its expiring keys still decide availability.
const localDrivers = new Map<string, z.infer<typeof coord>>();
function distance(a: z.infer<typeof coord>, b: z.infer<typeof coord>) {
  const rad = Math.PI / 180;
  const h = Math.sin((a.lat - b.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lng - b.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

async function nearby(input: z.infer<typeof booking>, customer: string) {
  const redis = await getConnectedRedis();
  const memory = typeof redis.georadius !== 'function';
  const ids = memory ? [...localDrivers.keys()]
    .filter(id => distance(localDrivers.get(id)!, input.pickup) <= 5)
    .sort((a,b) => distance(localDrivers.get(a)!, input.pickup) - distance(localDrivers.get(b)!, input.pickup))
    : await redis.georadius(geo(input.vehicle), input.pickup.lng, input.pickup.lat, 5, 'km', 'ASC') as string[];
  if (!ids.length) return [];
  const live = memory ? await Promise.all(ids.map(id => redis.get(key(id)))) : await redis.mget(...ids.map(key));
  const busy = await Ride.distinct('driver', { active: true, driver: { $in: ids } });
  return ids.filter((id, i) => id !== customer && !busy.includes(id) && live[i] &&
    JSON.parse(live[i]!).vehicle === input.vehicle).slice(0, 10);
}

function view(ride: Trip, customer: boolean) {
  const { _id, status, pickup, destination, stops, vehicle, distanceMeters, durationSeconds, polyline, driverName } = ride;
  return { id: String(_id), status, pickup, destination, stops, vehicle, distanceMeters, durationSeconds,
    polyline, driverName, otp: customer && ['accepted', 'arrived'].includes(status) ? ride.otp : undefined };
}

export const rideRoutes = Router();
rideRoutes.use(authenticateMobile);
rideRoutes.use(async (_req, _res, next) => {
  await Ride.init();
  await Ride.updateMany({ active: true, status: 'searching', expires: { $lte: new Date() } },
    { active: false, status: 'expired', offered: [] });
  next();
});

rideRoutes.get('/state', async (req, res) => {
  const { userId, appType } = req.auth!;
  const customer = appType === 'CUSTOMER';
  const ride = await Ride.findOne(customer ? { customer: userId, active: true } : { driver: userId, active: true });
  const online = customer ? null : await position(userId);
  const offer = !customer && !ride && online && await eligible(userId)
    ? await Ride.findOne({ offered: userId, vehicle: online.vehicle, active: true, status: 'searching',
        expires: { $gt: new Date() } }).sort({ createdAt: 1 }) : null;
  const driver = customer && ride?.driver ? await position(ride.driver) : null;
  const last = !ride && customer ? await Ride.findOne({ customer: userId }).sort({ createdAt: -1 }).select('status') : null;
  res.set('Cache-Control', 'no-store').json({
    ride: ride ? view(ride, customer) : null, offer: offer ? view(offer, false) : null,
    location: driver?.location, online: Boolean(online), last: last && { id: String(last._id), status: last.status },
  });
});

rideRoutes.post('/presence', async (req, res) => {
  const { userId, appType } = req.auth!;
  const parsed = presence.safeParse(req.body);
  if (appType !== 'DRIVER' || !parsed.success) return res.status(400).json({ message: 'Invalid availability.' });
  const data = parsed.data;
  if (data.online && !await eligible(userId)) return res.status(403).json({ message: 'Driver approval is required to go online.' });
  const redis = await getConnectedRedis();
  if (typeof redis.multi !== 'function') {
    if (data.online) {
      localDrivers.set(userId, data.location);
      await redis.set(key(userId), JSON.stringify(data), 'EX', 30);
    } else {
      localDrivers.delete(userId);
      await redis.del(key(userId));
    }
  } else {
    const batch = redis.multi().zrem(geo('auto'), userId).zrem(geo('car'), userId);
    if (data.online) {
      batch.zadd(expiryKey(), Date.now() + 30000, userId).geoadd(geo(data.vehicle), data.location.lng, data.location.lat, userId)
        .set(key(userId), JSON.stringify(data), 'EX', 30);
    } else batch.zrem(expiryKey(), userId).del(key(userId));
    const replies = await batch.exec();
    if (!replies || replies.some(([error]) => error)) {
      return res.status(503).json({ message: 'Unable to update driver availability.' });
    }
  }
  const active = await Ride.findOne({ active: true, driver: userId });
  if (active) io?.to('CUSTOMER:' + active.customer).emit('ride:changed');
  return res.json({ online: data.online });
});

rideRoutes.post('/request', async (req, res) => {
  const { userId, appType } = req.auth!;
  const parsed = booking.safeParse(req.body);
  if (appType !== 'CUSTOMER' || !parsed.success) return res.status(400).json({ message: 'Choose a valid pickup, stops and destination.' });
  const input = parsed.data;
  if (await Ride.exists({ active: true, customer: userId })) {
    return res.status(409).json({ message: 'You already have an active ride.' });
  }
  const route = await mapsService.route({ origin: input.pickup, destination: input.destination, stops: input.stops });
  const offered = await nearby(input, userId);
  if (!offered.length) return res.status(409).json({ message: 'No available drivers within 5 km. Try again shortly.' });
  try {
    const ride = await Ride.create({ ...input, ...route, customer: userId, offered, expires: new Date(Date.now() + 60000) });
    notify(ride);
    return res.status(201).json(view(ride, true));
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    return res.status(409).json({ message: 'You already have an active ride.' });
  }
});

rideRoutes.post('/:id/:action', async (req, res) => {
  const { userId, appType } = req.auth!;
  const { id, action } = req.params;
  const customer = appType === 'CUSTOMER';
  if (!mongoose.isObjectIdOrHexString(id) || (customer && action !== 'cancel')) {
    return res.status(403).json({ message: 'Action unavailable.' });
  }
  const filter = { _id: id, active: true };
  let updated: Trip | null = null;
  if (action === 'cancel') {
    updated = await Ride.findOneAndUpdate({ ...filter, ...(customer ? { customer: userId } : { driver: userId }),
      status: { $in: ['searching', 'accepted', 'arrived'] } }, { active: false, status: 'cancelled', $unset: { otp: 1 } }, { new: true });
  } else if (action === 'accept' || action === 'decline') {
    const offer = { ...filter, status: 'searching', offered: userId, expires: { $gt: new Date() } };
    if (action === 'decline') {
      updated = await Ride.findOneAndUpdate(offer, { $pull: { offered: userId } }, { new: true });
      if (updated && !updated.offered.length) {
        await Ride.updateOne({ ...filter, status: 'searching', offered: { $size: 0 } }, { active: false, status: 'expired' });
      }
    } else {
      const driver = await eligible(userId);
      const live = await position(userId);
      if (!driver || !live) return res.status(403).json({ message: 'Go online with an approved account first.' });
      try {
        updated = await Ride.findOneAndUpdate({ ...offer, vehicle: live.vehicle }, {
          driver: userId, driverName: driver.fullName, status: 'accepted', otp: String(randomInt(100000, 1000000)),
        }, { new: true });
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
      }
    }
  } else {
    const assigned = { ...filter, driver: userId };
    if (action === 'arrive') updated = await Ride.findOneAndUpdate({ ...assigned, status: 'accepted' }, { status: 'arrived' }, { new: true });
    if (action === 'start' && typeof req.body?.otp === 'string' && /^\d{6}$/.test(req.body.otp)) {
      updated = await Ride.findOneAndUpdate({ ...assigned, status: 'arrived', attempts: { $lt: 5 }, otp: req.body.otp },
        { status: 'started', $unset: { otp: 1 } }, { new: true });
      if (!updated) {
        await Ride.updateOne({ ...assigned, status: 'arrived', attempts: { $lt: 5 } }, { $inc: { attempts: 1 } });
        return res.status(409).json({ message: 'Invalid ride code or attempt limit reached. After five attempts cancel and rebook.' });
      }
    }
    if (action === 'complete') updated = await Ride.findOneAndUpdate({ ...assigned, status: 'started' },
      { status: 'completed', active: false }, { new: true });
  }
  if (!updated) return res.status(409).json({ message: 'Ride unavailable or already updated.' });
  notify(updated);
  return res.json({ ok: true });
});
```

---

## 4. Customer App APIs & Ride Flow

### `customer-app/src/services/api/baseApi.ts`
```ts
import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { APP_TYPE, appConfig } from '../../config/env';
import { endSession, renewSession, SessionEnded } from '../session';
import type { AuthUser } from '../../types';
import { setAuthenticated, setUnauthenticated } from '../../store/slices/authSlice';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: appConfig.apiBaseUrl,
  timeout: 10000,
  prepareHeaders: (headers, { getState }) => {
    headers.set('X-App-Type', APP_TYPE);
    const token = (getState() as { auth: { accessToken: string | null } }).auth.accessToken;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

const RESTRICTION_CODES = new Set([
  'ACCOUNT_BLOCKED',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_DELETED',
  'ACCOUNT_RESTRICTED',
]);

type SessionState = { auth: { accessToken: string | null; user: AuthUser | null } };

const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args, api, extraOptions,
) => {
  const auth = () => (api.getState() as SessionState).auth;
  const original = auth().accessToken;
  const owner = auth().user?.id;
  let usedToken = original;
  const path = typeof args === 'string' ? args : args.url;
  let result = await rawBaseQuery(args, api, extraOptions);
  if (!original || (path.startsWith('/auth/') && path !== '/auth/me')) return result;

  async function expire(token: string, message: string) {
    if (auth().accessToken !== token) return;
    await endSession();
    if (auth().accessToken === token) api.dispatch(setUnauthenticated({ message }));
  }

  if (result.error?.status === 401 && !api.signal.aborted) {
    try {
      if (auth().accessToken === original) {
        const accessToken = await renewSession();
        const { user, accessToken: latest } = auth();
        if (user && latest === original) api.dispatch(setAuthenticated({ user, accessToken }));
      }
      usedToken = auth().accessToken;
      if (!usedToken || auth().user?.id !== owner || api.signal.aborted) return result;
      result = await rawBaseQuery(args, api, extraOptions);
      if (result.error?.status === 401) await expire(usedToken, 'Your session ended. Please sign in again.');
    } catch (error) {
      if (error instanceof SessionEnded) await expire(original, error.message);
      else return { error: { status: 'FETCH_ERROR', error: 'Could not refresh session. Check your connection.' } };
    }
  }
  const detail = result.error?.data as { code?: string; message?: string } | undefined;
  if (result.error?.status === 403 && detail?.code && RESTRICTION_CODES.has(detail.code)) {
    if (usedToken) await expire(usedToken, detail.message ?? 'Your account is restricted.');
  }
  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Me'],
  endpoints: () => ({}),
});
```

### `customer-app/src/services/api/mapsApi.ts`
```ts
import { baseApi } from './baseApi';

export interface AutocompletePlaceItem {
  placeId: string;
  title: string;
  subtitle: string;
  address: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
  distanceMeters: number | null;
}

export interface PlaceDetailsResponse {
  placeId: string;
  name: string;
  address: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
}

export interface ReverseGeocodeResponse {
  pickupAddress?: string;
  address: string;
  shortName: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
}

export interface RouteCoordinate {
  lat: number;
  lng: number;
}

export interface RouteResponse {
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
}

export const mapsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    autocompletePlaces: builder.query<
      { items: AutocompletePlaceItem[] },
      { q: string; lat?: number; lng?: number; limit?: number }
    >({
      query: ({ q, lat, lng, limit = 6 }) => {
        const params = new URLSearchParams({ q, limit: String(limit) });
        if (lat !== undefined && lng !== undefined) {
          params.set('lat', String(lat));
          params.set('lng', String(lng));
        }
        return `/maps/autocomplete?${params.toString()}`;
      },
    }),

    getPlaceDetails: builder.query<PlaceDetailsResponse, { placeId: string }>({
      query: ({ placeId }) => `/maps/place-details?placeId=${encodeURIComponent(placeId)}`,
    }),

    reverseGeocode: builder.query<ReverseGeocodeResponse, { lat: number; lng: number }>({
      query: ({ lat, lng }) => `/maps/reverse-geocode?lat=${lat}&lng=${lng}`,
    }),

    computeRoute: builder.mutation<
      RouteResponse,
      { origin: RouteCoordinate; destination: RouteCoordinate; stops?: RouteCoordinate[] }
    >({
      query: (body) => ({
        url: '/maps/route',
        method: 'POST',
        body: {
          origin: body.origin,
          destination: body.destination,
          stops: body.stops ?? [],
        },
      }),
    }),
  }),
  overrideExisting: false,
});
```

### `customer-app/src/services/api/ridesApi.ts` (identical in `driver-app/src/services/api/ridesApi.ts`)
```ts
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { appConfig } from '../../config/env';
import { useAppSelector } from '../../store';
import { baseApi } from './baseApi';
import type { RouteCoordinate } from './mapsApi';

export type RidePoint = RouteCoordinate & { label: string };
export type Ride = {
  id: string;
  pickup: RidePoint;
  destination: RidePoint;
  stops: RidePoint[];
  vehicle: 'auto' | 'car';
  driverName?: string;
  otp?: string;
  status: 'searching' | 'accepted' | 'arrived' | 'started';
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
};
type Snapshot = {
  ride: Ride | null;
  offer: Ride | null;
  location?: RouteCoordinate;
  online: boolean;
  last?: { id: string; status: string };
};

export const ridesApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    rideState: builder.query<Snapshot, void>({ query: () => '/rides/state', keepUnusedDataFor: 0 }),
    rideAction: builder.mutation<{ id?: string }, { path: string; body?: object }>({
      query: ({ path, body }) => ({ url: '/rides/' + path, method: 'POST', body: body ?? {} }),
    }),
  }),
});

export function rideError(error: unknown) {
  return (error as { data?: { message?: string } })?.data?.message || 'Unable to sync ride. Check your connection.';
}

const selectSnapshot = ridesApi.endpoints.rideState.select();

export function useDispatchState() {
  const token = useAppSelector(s => s.auth.accessToken);
  const [foreground, setForeground] = useState(AppState.currentState === 'active' || AppState.currentState == null);
  const [connected, setConnected] = useState(false);
  const active = useAppSelector(s => {
    const data = selectSnapshot(s).data;
    return !!(data?.ride || data?.offer);
  });
  const state = ridesApi.useRideStateQuery(undefined, {
    skip: !token, pollingInterval: foreground ? (connected && !active ? 60000 : 10000) : 0, refetchOnMountOrArgChange: true,
  });
  const { refetch } = state;
  const fetching = useRef(state.isFetching);
  fetching.current = state.isFetching;
  useEffect(() => {
    const sub = AppState.addEventListener('change', status => setForeground(status === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    setConnected(false);
    if (!foreground || !token) return;
    const socket = io(appConfig.apiBaseUrl.split('/').slice(0, 3).join('/'), {
      transports: ['websocket'], auth: { token }, forceNew: true,
      reconnectionAttempts: 5, reconnectionDelay: 1500, reconnectionDelayMax: 15000,
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const sync = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!disposed) void refetch();
      }, 150);
    };
    let first = true;
    socket.on('connect', () => {
      setConnected(true);
      if (!first || !fetching.current) sync();
      first = false;
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('ride:changed', sync);
    return () => {
      disposed = true;
      clearTimeout(timer);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [token, foreground, refetch]);
  return { ...state, foreground };
}
```

### Customer Screen API Usage Summary
1. **`HomeScreen.tsx`**:
   - Calls `useDeviceLocation()` + `useLazyReverseGeocodeQuery()` (`/maps/reverse-geocode`) to auto-resolve current pickup street address.
   - Calls `useDispatchState()` (`GET /rides/state` + Socket.IO `ride:changed`).
   - If `dispatchState.data?.ride` exists, renders `<CustomerTrip />`.
   - Tracks `previousRide` vs `snapshot.last` to show completion, expiry (`No driver accepted`), or cancellation alerts.
2. **`ChooseDestinationScreen.tsx`**:
   - Calls `useLazyAutocompletePlacesQuery()` (`/maps/autocomplete`) debounced on query input (`>= 2` chars).
3. **`ChooseRideScreen.tsx`**:
   - Calls `useComputeRouteMutation()` (`POST /maps/route`) to get `distanceMeters`, `durationSeconds`, `polyline` for Auto/Car selection.
   - Pressing `Confirm Request` navigates to `ConfirmSpotScreen` (`stage: 'confirm_pickup'`).
4. **`ConfirmSpotScreen.tsx`** (Requesting the ride):
```ts
// Inside commitCurrentSpot() when stage === 'confirm_pickup':
if (draft.scheduledAtLabel || draft.paymentMethod !== 'cash') {
  Alert.alert('Immediate cash rides only', 'Choose cash and remove the scheduled time before requesting a ride.');
  return;
}
await requestRide({ path: 'request', body: {
  pickup: patch, destination: draft.destination,
  stops: draft.stops.filter(stop => stop.label.trim()), vehicle: draft.selectedVehicle,
} }).unwrap();
dispatch(ridesApi.endpoints.rideState.initiate(undefined, { subscribe: false, forceRefetch: true }));
router.dismissTo('/(customer)/home' as Href);
```

### `customer-app/src/screens/Home/CustomerTrip.tsx`
```tsx
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { InteractiveMap } from '../../components/map/InteractiveMap';
import { rideError, ridesApi, type Ride } from '../../services/api/ridesApi';
import { useAppTheme } from '../../theme/ThemeContext';
import { decodePolyline, formatDistanceKm, formatDurationMin, type LatLng } from '../../utils/maps';

const titles = {
  searching: 'Finding a nearby driver',
  accepted: 'Your driver is on the way',
  arrived: 'Your driver has arrived',
  started: 'Trip in progress',
};

export function CustomerTrip({ ride, location, offline, refresh }: {
  ride: Ride; location?: LatLng; offline: boolean; refresh: () => void;
}) {
  const { colors } = useAppTheme();
  const [command, state] = ridesApi.useRideActionMutation();
  const approaching = ride.status === 'accepted' || ride.status === 'arrived';
  async function cancel() {
    try {
      await command({ path: ride.id + '/cancel' }).unwrap();
    } catch (error) { Alert.alert('Ride update', rideError(error)); }
    finally { refresh(); }
  }
  return (
    <View style={{ flex: 1 }}>
      <InteractiveMap style={{ flex: 1 }} center={ride.pickup} pickup={ride.pickup}
        destination={approaching && location ? location : ride.destination}
        currentLocation={location} stops={approaching ? [] : ride.stops}
        routeCoordinates={approaching ? [] : decodePolyline(ride.polyline)} />
      <ScrollView style={{ maxHeight: '48%' }} contentContainerStyle={{ gap: 12, padding: 20 }}>
        <Text style={{ fontSize: 21, fontWeight: '700', color: colors.textPrimary }}>{titles[ride.status]}</Text>
        {offline && <Text style={{ color: colors.error }}>Reconnecting. Map may be out of date.</Text>}
        {ride.driverName && <Text style={{ fontSize: 17, color: colors.textPrimary }}>{ride.driverName} · {ride.vehicle.toUpperCase()}</Text>}
        {ride.otp && (
          <View style={{ padding: 12, backgroundColor: colors.accentSoft, borderRadius: 14 }}>
            <Text style={{ fontWeight: '700', fontSize: 22, color: colors.textPrimary }}>Ride code  {ride.otp}</Text>
            <Text style={{ color: colors.textSecondary }}>Share only when you are in the vehicle.</Text>
          </View>
        )}
        {ride.status === 'searching' && <Text style={{ color: colors.textSecondary }}>Waiting for a driver to accept. Keep this app open.</Text>}
        {ride.driverName && !location && <Text style={{ color: colors.textSecondary }}>Waiting for a fresh driver location.</Text>}
        <Text style={{ color: colors.textPrimary }}>{ride.pickup.label} → {ride.destination.label}</Text>
        <Text style={{ color: colors.textSecondary }}>{formatDistanceKm(ride.distanceMeters)} · {formatDurationMin(ride.durationSeconds)} · Cash</Text>
        {ride.status !== 'started' && (
          <Pressable accessibilityRole="button" disabled={state.isLoading} style={{ padding: 12 }}
            onPress={() => Alert.alert('Cancel ride?', 'Your request will be withdrawn.', [
              { text: 'Keep ride' }, { text: 'Cancel ride', style: 'destructive', onPress: () => void cancel() },
            ])}>
            <Text style={{ color: colors.error, textAlign: 'center', fontWeight: '600' }}>Cancel ride</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}
```

---

## 5. Driver App Dispatch Code

### `driver-app/src/screens/Dashboard/DriverDispatch.tsx`
```tsx
import { useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CustomButton } from '../../components/CustomButton';
import { InteractiveMap } from '../../components/map/InteractiveMap';
import { rideError, ridesApi, useDispatchState } from '../../services/api/ridesApi';
import { colors, typography } from '../../theme';
import { decodePolyline, formatDistanceKm, formatDurationMin, type LatLng } from '../../utils/maps';
import { DriverMap } from './DriverMap';

export function DriverDispatch({ visible, onRequest }: { visible: boolean; onRequest: () => void }) {
  const { data, foreground, refetch, isError } = useDispatchState();
  const [send, action] = ridesApi.useRideActionMutation();
  const [publish] = ridesApi.useRideActionMutation();
  const [available, setAvailable] = useState(false);
  const [vehicle, setVehicle] = useState<'car' | 'auto'>('auto');
  const [gps, setGps] = useState<LatLng>();
  const [online, setOnline] = useState(false);
  const [error, setError] = useState('');
  const [otp, setOtp] = useState('');
  const ride = data?.ride;
  const offer = data?.offer;
  const trip = ride ?? offer;
  const tracking = available || !!ride;
  const kind = ride?.vehicle ?? vehicle;
  const current = useRef<LatLng | undefined>(undefined);
  const actionPending = useRef(false);
  const presenceQueue = useRef<Promise<unknown>>(Promise.resolve());

  const showHome = useRef(onRequest);
  showHome.current = onRequest;
  useEffect(() => {
    if (trip) showHome.current();
  }, [trip?.id]);
  useEffect(() => { setOtp(''); }, [trip?.id]);
  useEffect(() => {
    if (!tracking || !foreground) return;
    let disposed = false;
    let subscription: Location.LocationSubscription | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let sending = false;
    let lastFix = 0;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    function queuePresence(body: object, offline = false) {
      const task = presenceQueue.current.then(async () => {
        if (!disposed || offline) await publish({ path: 'presence', body }).unwrap();
      });
      presenceQueue.current = task.catch(() => undefined);
      return task;
    }
    async function heartbeat() {
      if (disposed || sending) return;
      sending = true;
      try {
        if (!current.current || Date.now() - lastFix > 25000) {
          setOnline(false);
          setError('Waiting for a fresh GPS position.');
          const fix = await Promise.race([
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
            new Promise<never>((_, reject) => {
              watchdog = setTimeout(() => reject(new Error('GPS timeout')), 15000);
            }),
          ]);
          if (disposed || Date.now() - fix.timestamp > 25000) return;
          if (fix.timestamp > lastFix) {
            lastFix = fix.timestamp;
            current.current = { lat: fix.coords.latitude, lng: fix.coords.longitude };
            setGps(current.current);
          }
        }
        await queuePresence({ online: true, vehicle: kind, location: current.current });
        if (!disposed) {
          setOnline(true);
          setError('');
        }
      } catch (e) {
        if (!disposed) {
          setOnline(false);
          setError(rideError(e));
          if ((e as { status?: number }).status === 403) setAvailable(false);
        }
      } finally { clearTimeout(watchdog); sending = false; }
    }
    async function watch() {
      try {
        if (!(await Location.requestForegroundPermissionsAsync()).granted ||
            !(await Location.hasServicesEnabledAsync())) throw new Error();
        if (disposed) return;
        subscription = await Location.watchPositionAsync({
          accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 0,
        }, fix => {
          if (disposed || Date.now() - fix.timestamp > 25000) return;
          const first = !lastFix;
          lastFix = fix.timestamp;
          current.current = { lat: fix.coords.latitude, lng: fix.coords.longitude };
          setGps(current.current);
          if (first) void heartbeat();
        });
        if (disposed) { subscription.remove(); return; }
        timer = setInterval(() => void heartbeat(), 7000);
      } catch {
        if (!disposed) {
          setAvailable(false);
          setError('Enable location access and GPS to go online.');
        }
      }
    }
    void watch();
    return () => {
      disposed = true;
      subscription?.remove();
      clearInterval(timer);
      current.current = undefined;
      setOnline(false);
      clearTimeout(watchdog);
      void queuePresence({ online: false }, true).catch(() => undefined);
    };
  }, [tracking, foreground, kind, publish]);

  async function act(name: string) {
    if (!trip || actionPending.current) return;
    actionPending.current = true;
    try {
      await send({ path: trip.id + '/' + name, body: name === 'start' ? { otp } : {} }).unwrap();
      setOtp('');
      if (name === 'complete') Alert.alert('Trip completed');
    } catch (e) { Alert.alert('Ride update', rideError(e)); }
    finally { actionPending.current = false; void refetch(); }
  }

  return (
    <View style={{ flex: 1, gap: 10 }}>
      {!ride && (
        <View style={styles.row}>
          {(['auto', 'car'] as const).map(v => (
            <Pressable key={v} disabled={available} onPress={() => setVehicle(v)}
              style={[styles.option, vehicle === v && { backgroundColor: colors.accentSoft, borderColor: colors.accentDark }]}>
              <Text style={styles.label}>{v === 'auto' ? 'Auto' : 'Car'}</Text>
            </Pressable>
          ))}
          <Pressable style={[styles.option, { flex: 1, backgroundColor: online ? colors.successBg : colors.accent }]}
            onPress={() => { setError(''); setAvailable(!available); }}>
            <Text style={styles.label}>{available ? online ? 'Online · Go offline' : 'Connecting · Cancel' : 'Go online'}</Text>
          </Pressable>
        </View>
      )}
      {(error || isError) && <Text style={{ color: colors.error }}>{error || 'Reconnecting to dispatch…'}</Text>}
      {trip && (ride || online) ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
          <Text style={typography.title}>{!ride ? 'New ride request' : ride.status === 'accepted' ?
            'Drive to pickup' : ride.status === 'arrived' ? 'Verify the ride code' : 'Trip in progress'}</Text>
          <InteractiveMap style={{ height: 180 }} center={trip.pickup} pickup={trip.pickup}
            destination={trip.destination} currentLocation={gps} stops={trip.stops}
            routeCoordinates={decodePolyline(trip.polyline)} />
          <Text style={styles.label}>{trip.vehicle.toUpperCase()} · {formatDistanceKm(trip.distanceMeters)} · {formatDurationMin(trip.durationSeconds)}</Text>
          {[trip.pickup, ...trip.stops, trip.destination].map((p, i) => (
            <View key={i}>
              <Text style={styles.note}>{i === 0 ? 'PICKUP' : i === trip.stops.length + 1 ? 'DESTINATION' : 'STOP ' + i}</Text>
              <Text style={styles.label}>{p.label}</Text>
            </View>
          ))}
          {ride?.status === 'arrived' && (
            <TextInput style={styles.option} keyboardType="number-pad" maxLength={6} value={otp}
              placeholder="Passenger ride code" onChangeText={s => setOtp(s.replace(/\D/g, ''))} />
          )}
          <CustomButton disabled={action.isLoading || (ride?.status === 'arrived' && otp.length !== 6)}
            label={!ride ? 'Accept ride' : ride.status === 'accepted' ? 'Arrived at pickup' : ride.status === 'arrived' ? 'Start trip' : 'Complete trip'}
            onPress={() => void act(!ride ? 'accept' : ride.status === 'accepted' ? 'arrive' : ride.status === 'arrived' ? 'start' : 'complete')} />
          {ride?.status !== 'started' && (
            <Pressable disabled={action.isLoading} style={styles.option} onPress={() => {
              if (!ride) void act('decline');
              else Alert.alert('Cancel this ride?', undefined, [{ text: 'Keep ride' }, { text: 'Cancel ride', onPress: () => void act('cancel') }]);
            }}><Text style={{ color: colors.error }}>{ride ? 'Cancel ride' : 'Decline'}</Text></Pressable>
          )}
        </ScrollView>
      ) : <DriverMap visible={visible} livePosition={online ? gps : undefined} />}
    </View>
  );
}
```
