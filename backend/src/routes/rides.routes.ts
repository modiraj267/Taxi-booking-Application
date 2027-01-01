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
import { calculateFare, estimateFares } from '../services/fare.service';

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
const estimateInput = z.object({
  origin: coord,
  destination: coord,
  stops: z.array(coord).max(5).default([]),
});
const fareSchema = new Schema({
  currency: { type: String, default: 'INR' },
  baseFare: Number,
  distanceFare: Number,
  timeFare: Number,
  total: Number,
}, { _id: false });
const point = new Schema({ lat: Number, lng: Number, label: String }, { _id: false });
const schema = new Schema({
  customer: { type: String, required: true }, driver: String, driverName: String,
  active: { type: Boolean, default: true }, status: { type: String, default: 'searching' },
  pickup: point, destination: point, stops: [point], vehicle: String,
  offered: [String], expires: Date, otp: String, attempts: { type: Number, default: 0 },
  distanceMeters: Number, durationSeconds: Number, polyline: String,
  fare: fareSchema, paymentMethod: { type: String, default: 'cash' },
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
  const {
    _id, status, pickup, destination, stops, vehicle,
    distanceMeters, durationSeconds, polyline, driverName, fare, paymentMethod,
  } = ride;
  return {
    id: String(_id), status, pickup, destination, stops, vehicle,
    distanceMeters, durationSeconds, polyline, driverName, fare, paymentMethod,
    otp: customer && ['accepted', 'arrived'].includes(status) ? ride.otp : undefined,
  };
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

rideRoutes.post('/estimate', async (req, res) => {
  const parsed = estimateInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Choose a valid pickup, stops and destination.' });
  const route = await mapsService.route(parsed.data);
  return res.json({
    ...route,
    ...estimateFares(route.distanceMeters, route.durationSeconds),
  });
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
  const fare = calculateFare(input.vehicle, route.distanceMeters, route.durationSeconds);
  const offered = await nearby(input, userId);
  if (!offered.length) return res.status(409).json({ message: 'No available drivers within 5 km. Try again shortly.' });
  try {
    const ride = await Ride.create({
      ...input, ...route, fare, paymentMethod: 'cash',
      customer: userId, offered, expires: new Date(Date.now() + 60000),
    });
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
