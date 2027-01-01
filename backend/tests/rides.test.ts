import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';
import http from 'node:http';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { io as connect } from 'socket.io-client';
import { createDevMemoryRedis, setRedisClientForTesting, disconnectRedis } from '../src/config/redis';
import { AuditLogModel, DriverModel, UserModel } from '../src/models';
import { adminService } from '../src/services/admin.service';
import { attachDispatch, Ride, rideRoutes } from '../src/routes/rides.routes';
import { mapsService } from '../src/services/maps.service';
import { tokenService } from '../src/services/token.service';

vi.mock('../src/middlewares/auth.middleware', () => ({
  authenticateMobile: ((req, _res, next) => {
    const userId = String(req.headers.user);
    req.auth = { userId, sessionId: 'test', appType: userId.startsWith('d') ? 'DRIVER' : 'CUSTOMER' };
    next();
  }) as RequestHandler,
}));

describe('foreground dispatch', () => {
  const app = express().use(express.json()).use('/rides', rideRoutes);
  const server = http.createServer(app);
  const io = attachDispatch(server);
  let db: MongoMemoryServer;
  const post = (user: string, path: string, body = {}) => request(app).post('/rides/' + path).set('user', user).send(body);
  const state = async (user: string) => (await request(app).get('/rides/state').set('user', user).expect(200)).body;
  const pickup = { lat: 22, lng: 72, label: 'Station' };
  const booking = { pickup, destination: { lat: 22.02, lng: 72, label: 'Park' }, vehicle: 'auto' };
  const online = { online: true, location: pickup, vehicle: 'auto' };

  beforeAll(async () => {
    db = await MongoMemoryServer.create();
    await mongoose.connect(db.getUri());
    process.env.REDIS_KEY_PREFIX = 'taxi:test:dispatch:' + crypto.randomUUID() + ':';
    if (!process.env.TEST_DISPATCH_REDIS) setRedisClientForTesting(createDevMemoryRedis());
    vi.spyOn(mapsService, 'route').mockResolvedValue({ distanceMeters: 2300, durationSeconds: 400, polyline: '' });
    await DriverModel.create(['d1', 'd2', 'd3'].map(userId => ({ userId, verificationStatus: 'VERIFIED',
      isProfileComplete: true, isOperational: true, isVerified: true, fullName: 'Test Driver' })));
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  }, 120000);

  afterAll(async () => {
    await io.close();
    await disconnectRedis();
    await mongoose.disconnect();
    await db?.stop();
    vi.restoreAllMocks();
  });

  it('enforces admin decisions when a driver goes online and protects against stale reviews', async () => {
    const userId = 'd-review';
    const actor = { adminId: 'reviewer', role: 'SUPER_ADMIN' };
    const approve = { decision: 'APPROVE', expectedStatus: 'PENDING_VERIFICATION' } as const;
    await UserModel.create({ publicId: userId, roles: ['DRIVER'] });
    await DriverModel.create({ userId });
    await expect(adminService.reviewDriver(userId, approve, actor)).rejects.toMatchObject({ statusCode: 409 });
    await DriverModel.updateOne({ userId }, { isProfileComplete: true, accountStatus: 'BLOCKED' });
    await expect(adminService.reviewDriver(userId, approve, actor)).rejects.toMatchObject({ statusCode: 409 });
    await DriverModel.updateOne({ userId }, { accountStatus: 'ACTIVE' });
    await post(userId, 'presence', online).expect(403);
    await adminService.reviewDriver(userId, { ...approve, decision: 'REJECT' }, actor);
    await post(userId, 'presence', online).expect(403);
    await expect(adminService.reviewDriver(userId, approve, actor)).rejects.toMatchObject({ statusCode: 409 });
    await adminService.reviewDriver(userId, { ...approve, expectedStatus: 'REJECTED' }, actor);
    await post(userId, 'presence', online).expect(200);
    await post(userId, 'presence', { online: false }).expect(200);
    expect(await AuditLogModel.countDocuments({ targetId: userId, actorId: actor.adminId })).toBe(2);
  });

  it('filters drivers, sends an invalidation, assigns one winner and verifies the passenger code', async () => {
    await post('d4', 'presence', online).expect(403);
    await post('d3', 'presence', { ...online, location: { lat: 25, lng: 72 } }).expect(200);
    await post('d1', 'presence', { ...online, vehicle: 'car' }).expect(200);
    await post('c', 'request', booking).expect(409);
    await post('d1', 'presence', online).expect(200);
    await post('d2', 'presence', online).expect(200);
    const addr = server.address() as { port: number };
    const socket = connect('http://127.0.0.1:' + addr.port, {
      transports: ['websocket'], auth: { token: tokenService.signAccessToken('d1', 'test', 'DRIVER') },
    });
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    const notified = new Promise<void>(resolve => socket.once('ride:changed', resolve));
    const estimate = await post('c', 'estimate', { origin: pickup, destination: booking.destination }).expect(200);
    expect(estimate.body.fares.auto.total).toBe(42);
    expect(estimate.body.fares.car.total).toBe(63);
    const created = await post('c', 'request', booking).expect(201);
    const id = created.body.id;
    expect(created.body.fare).toEqual({
      currency: 'INR', baseFare: 25, distanceFare: 10, timeFare: 7, total: 42,
    });
    expect(created.body.paymentMethod).toBe('cash');
    await notified;
    socket.disconnect();
    expect((await state('d1')).offer.id).toBe(id);
    expect((await state('d1')).offer.fare.total).toBe(42);
    expect((await state('d3')).offer).toBeNull();
    await post('d3', id + '/accept').expect(409);
    await post('c', 'request', booking).expect(409);
    const responses = await Promise.all(['d1','d2'].map(d => post(d, id + '/accept')));
    expect(responses.map(r => r.status).sort()).toEqual([200,409]);
    const driver = responses[0]!.status === 200 ? 'd1' : 'd2';
    const customer = await state('c');
    expect(customer.ride.otp).toMatch(/^\d{6}$/);
    expect(customer.location).toEqual({ lat: 22, lng: 72 });
    expect((await state(driver)).ride.otp).toBeUndefined();
    await post('other', id + '/cancel').expect(409);
    await post(driver, id + '/complete').expect(409);
    await post(driver, id + '/arrive').expect(200);
    await post(driver, id + '/start', { otp: '000000' }).expect(409);
    await post(driver, id + '/start', { otp: customer.ride.otp }).expect(200);
    await post('c', id + '/cancel').expect(409);
    await post(driver, id + '/complete').expect(200);
    expect((await state('c')).last.status).toBe('completed');
  }, 15000);

  it('will not assign an offer after the driver goes offline', async () => {
    await post('d1', 'presence', online).expect(200);
    const ride = await post('c', 'request', booking).expect(201);
    await post('d1', 'presence', { online: false }).expect(200);
    expect((await state('d1')).offer).toBeNull();
    await post('d1', ride.body.id + '/accept').expect(403);
    await post('c', ride.body.id + '/cancel').expect(200);
  });

  it('handles decline, cancellation and expired offers', async () => {
    await post('d2', 'presence', { online: false }).expect(200);
    await post('d1', 'presence', online).expect(200);
    const book = async () => (await post('c', 'request', booking).expect(201)).body.id;
    await post('d1', (await book()) + '/decline').expect(200);
    expect((await state('c')).last.status).toBe('expired');
    await post('c', (await book()) + '/cancel').expect(200);
    expect((await state('d1')).offer).toBeNull();
    const id = await book();
    await Ride.updateOne({ _id: id }, { expires: new Date(0) });
    await post('d1', id + '/accept').expect(409);
    expect((await state('c')).last.status).toBe('expired');
    await post('d1', 'presence', { online: false }).expect(200);
    await post('d3', 'presence', { online: false }).expect(200);
  });
});
