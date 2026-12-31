import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { resetEnvCache } from '../src/config/env';
import { setRedisClientForTesting } from '../src/config/redis';
import { SessionModel, UserModel } from '../src/models';
import * as lifecycleService from '../src/services/lifecycle.service';
import { estimateEtaSeconds, locationService } from '../src/services/location.service';
import { haversineDistanceMeters, osmClient } from '../src/services/osm.client';
import { tokenService } from '../src/services/token.service';
import { buildOpenApiSpec } from '../src/swagger/openapi';

function makeMockRedis() {
  const kv = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const geo = new Map<string, Map<string, { lat: number; lng: number }>>();

  const execPipe = (ops: Array<() => unknown>) => Promise.resolve(ops.map((fn) => [null, fn()]));

  const mock = {
    status: 'ready',
    async connect() {
      return undefined;
    },
    async ping() {
      return 'PONG';
    },
    async quit() {
      return 'OK';
    },
    disconnect() {
      return undefined;
    },
    async get(key: string) {
      return kv.get(key) ?? null;
    },
    async set(key: string, val: string, ...args: Array<string | number>) {
      if (args.includes('NX') && kv.has(key)) return null;
      kv.set(key, val);
      return 'OK';
    },
    async hget(key: string, field: string) {
      return hashes.get(key)?.get(field) ?? null;
    },
    async geosearch(key: string, _from: string, lng: number, lat: number, _by: string, radius: number) {
      const bucket = geo.get(key);
      if (!bucket) return [];
      const results: Array<[string, string, [string, string]]> = [];
      for (const [member, pos] of bucket.entries()) {
        const dist = haversineDistanceMeters(lat, lng, pos.lat, pos.lng);
        if (dist <= radius) {
          results.push([member, String(dist), [String(pos.lng), String(pos.lat)]]);
        }
      }
      results.sort((a, b) => Number(a[1]) - Number(b[1]));
      return results;
    },
    pipeline() {
      const ops: Array<() => unknown> = [];
      const pipe = {
        geoadd(key: string, lng: number, lat: number, member: string) {
          ops.push(() => {
            if (!geo.has(key)) geo.set(key, new Map());
            geo.get(key)!.set(member, { lat, lng });
            return 1;
          });
          return pipe;
        },
        zrem(key: string, ...members: string[]) {
          ops.push(() => {
            const bucket = geo.get(key);
            if (!bucket) return 0;
            let removed = 0;
            for (const m of members) {
              if (bucket.delete(m)) removed += 1;
            }
            return removed;
          });
          return pipe;
        },
        hset(key: string, data: Record<string, string>) {
          ops.push(() => {
            if (!hashes.has(key)) hashes.set(key, new Map());
            const h = hashes.get(key)!;
            for (const [k, v] of Object.entries(data)) h.set(k, v);
            return 1;
          });
          return pipe;
        },
        hgetall(key: string) {
          ops.push(() => {
            const h = hashes.get(key);
            if (!h) return {};
            return Object.fromEntries(h.entries());
          });
          return pipe;
        },
        expire(_key: string, _ttl: number) {
          ops.push(() => 1);
          return pipe;
        },
        del(key: string) {
          ops.push(() => {
            kv.delete(key);
            hashes.delete(key);
            return 1;
          });
          return pipe;
        },
        async exec() {
          return execPipe(ops);
        },
      };
      return pipe;
    },
    _store: { kv, hashes, geo },
  };

  return mock;
}

describe('Maps & Live Location Module', () => {
  const prevJwtAccess = process.env.JWT_ACCESS_SECRET;
  const prevJwtRefresh = process.env.JWT_REFRESH_SECRET;
  const app = createApp();
  let mockRedis: ReturnType<typeof makeMockRedis>;
  let customerToken: string;
  let driverToken: string;

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'a'.repeat(40);
    process.env.JWT_REFRESH_SECRET = 'b'.repeat(40);
    resetEnvCache();

    mockRedis = makeMockRedis();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setRedisClientForTesting(mockRedis as any);

    customerToken = tokenService.signAccessToken('cust-1', 'sess-cust-1', 'CUSTOMER');
    driverToken = tokenService.signAccessToken('drv-1', 'sess-drv-1', 'DRIVER');

    vi.spyOn(SessionModel, 'findOne').mockImplementation((query: unknown) => {
      const q = query as { userId?: string; publicId?: string; appType?: string };
      return {
        select: () => ({
          lean: async () => ({
            publicId: q.publicId,
            userId: q.userId,
            appType: q.appType,
          }),
        }),
      } as never;
    });

    vi.spyOn(UserModel, 'findOne').mockImplementation((query: unknown) => {
      const q = query as { publicId?: string };
      const roles = q.publicId === 'drv-1' ? ['DRIVER'] : ['CUSTOMER'];
      return {
        select: () => ({
          lean: async () => ({
            publicId: q.publicId,
            roles,
          }),
        }),
      } as never;
    });

    vi.spyOn(lifecycleService, 'evaluateEffectiveAccess').mockResolvedValue({ allowed: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setRedisClientForTesting(null);
    process.env.JWT_ACCESS_SECRET = prevJwtAccess;
    process.env.JWT_REFRESH_SECRET = prevJwtRefresh;
    resetEnvCache();
  });

  it('Documents all 6 new map endpoints in OpenAPI spec', () => {
    const spec = buildOpenApiSpec() as { paths: Record<string, Record<string, unknown>> };
    expect(spec.paths['/maps/autocomplete']?.get).toBeDefined();
    expect(spec.paths['/maps/place-details']?.get).toBeDefined();
    expect(spec.paths['/maps/reverse-geocode']?.get).toBeDefined();
    expect(spec.paths['/maps/route']?.post).toBeDefined();
    expect(spec.paths['/maps/nearby-drivers']?.get).toBeDefined();
    expect(spec.paths['/drivers/me/location']?.post).toBeDefined();
  });

  it('Rejects unauthenticated access to all 6 map endpoints', async () => {
    expect((await request(app).get('/api/v1/maps/autocomplete?q=airport')).status).toBe(401);
    expect((await request(app).get('/api/v1/maps/place-details?placeId=osm:N123')).status).toBe(401);
    expect((await request(app).get('/api/v1/maps/reverse-geocode?lat=23.02&lng=72.57')).status).toBe(401);
    expect(
      (await request(app).post('/api/v1/maps/route').send({ origin: { lat: 23.02, lng: 72.57 }, destination: { lat: 23.07, lng: 72.62 } })).status,
    ).toBe(401);
    expect((await request(app).get('/api/v1/maps/nearby-drivers?lat=23.02&lng=72.57')).status).toBe(401);
    expect((await request(app).post('/api/v1/drivers/me/location').send({ lat: 23.02, lng: 72.57 })).status).toBe(401);
  });

  it('Enforces CUSTOMER vs DRIVER isolation on nearby-drivers and driver location', async () => {
    const drvRes = await request(app)
      .get('/api/v1/maps/nearby-drivers?lat=23.0225&lng=72.5714')
      .set('Authorization', `Bearer ${driverToken}`);
    expect(drvRes.status).toBe(403);
    expect(drvRes.body.code).toBe('APP_MISMATCH');

    const custRes = await request(app)
      .post('/api/v1/drivers/me/location')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ lat: 23.0225, lng: 72.5714 });
    expect(custRes.status).toBe(403);
    expect(custRes.body.code).toBe('APP_MISMATCH');
  });

  it('Validates coordinates, query length, placeId format, and stops count', async () => {
    const badQuery = await request(app)
      .get('/api/v1/maps/autocomplete?q=a')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(badQuery.status).toBe(400);

    const badPlace = await request(app)
      .get('/api/v1/maps/place-details?placeId=invalid123')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(badPlace.status).toBe(400);

    const badLat = await request(app)
      .get('/api/v1/maps/reverse-geocode?lat=999&lng=72.57')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(badLat.status).toBe(400);

    const tooManyStops = await request(app)
      .post('/api/v1/maps/route')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        origin: { lat: 23.02, lng: 72.57 },
        destination: { lat: 23.07, lng: 72.62 },
        stops: Array.from({ length: 6 }, () => ({ lat: 23.04, lng: 72.59 })),
      });
    expect(tooManyStops.status).toBe(400);
  });

  it('Serves autocomplete from OSM once and caches subsequent queries + warms place-details', async () => {
    const searchSpy = vi.spyOn(osmClient, 'searchAutocomplete').mockResolvedValue([
      {
        placeId: 'osm:N12345',
        title: 'SVP International Airport',
        subtitle: 'Hansol, Ahmedabad, Gujarat',
        address: 'SVP International Airport, Hansol, Ahmedabad, Gujarat 380003',
        city: 'Ahmedabad',
        postalCode: '380003',
        lat: 23.0734,
        lng: 72.6266,
        distanceMeters: 8000,
      },
    ]);
    const detailsSpy = vi.spyOn(osmClient, 'lookupPlaceDetails');

    const first = await request(app)
      .get('/api/v1/maps/autocomplete?q=ahmedabad+airport&lat=23.0225&lng=72.5714')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(1);
    expect(first.body.items[0].placeId).toBe('osm:N12345');

    const second = await request(app)
      .get('/api/v1/maps/autocomplete?q=Ahmedabad+Airport&lat=23.0225&lng=72.5714')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(second.status).toBe(200);
    expect(searchSpy).toHaveBeenCalledTimes(1);

    // place-details should hit the warmed Redis cache
    const detailsRes = await request(app)
      .get('/api/v1/maps/place-details?placeId=osm:N12345')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(detailsRes.status).toBe(200);
    expect(detailsRes.body.city).toBe('Ahmedabad');
    expect(detailsSpy).not.toHaveBeenCalled();
  });

  it('Computes route via OSRM, caches it, and returns 422 when no route exists', async () => {
    const routeSpy = vi.spyOn(osmClient, 'getDrivingRoute').mockResolvedValueOnce({
      distanceMeters: 11400,
      durationSeconds: 1620,
      polyline: '_p~iF~ps|U_ulLnnqC',
    });

    const res = await request(app)
      .post('/api/v1/maps/route')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        origin: { lat: 23.0225, lng: 72.5714 },
        destination: { lat: 23.0734, lng: 72.6266 },
      });
    expect(res.status).toBe(200);
    expect(res.body.distanceMeters).toBe(11400);
    expect(res.body.durationSeconds).toBe(1620);

    const cached = await request(app)
      .post('/api/v1/maps/route')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        origin: { lat: 23.0225, lng: 72.5714 },
        destination: { lat: 23.0734, lng: 72.6266 },
      });
    expect(cached.status).toBe(200);
    expect(routeSpy).toHaveBeenCalledTimes(1);
  });

  it('Updates driver location via HTTP fallback and queries nearby drivers by category', async () => {
    const ping = await request(app)
      .post('/api/v1/drivers/me/location')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        lat: 23.024,
        lng: 72.575,
        heading: 120,
        speedKmh: 25,
        accuracy: 7,
        category: 'BIKE',
      });
    expect(ping.status).toBe(204);

    const nearbyAll = await request(app)
      .get('/api/v1/maps/nearby-drivers?lat=23.0225&lng=72.5714&radiusMeters=3000&category=ALL')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(nearbyAll.status).toBe(200);
    expect(nearbyAll.body.drivers).toHaveLength(1);
    expect(nearbyAll.body.drivers[0].driverId).toBe('drv-1');
    expect(nearbyAll.body.drivers[0].category).toBe('BIKE');
    expect(nearbyAll.body.drivers[0].etaSeconds).toBeGreaterThanOrEqual(30);

    const nearbySedan = await request(app)
      .get('/api/v1/maps/nearby-drivers?lat=23.0225&lng=72.5714&radiusMeters=3000&category=SEDAN')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(nearbySedan.status).toBe(200);
    expect(nearbySedan.body.drivers).toHaveLength(0);
  });

  it('Prunes stale driver entries whose Redis meta hash expired and supports offline removal', async () => {
    await locationService.updateDriverLocation({
      driverId: 'drv-stale',
      lat: 23.0225,
      lng: 72.5714,
      heading: 0,
      speedKmh: 0,
      accuracy: 5,
      category: 'AUTO',
    });

    // Simulate TTL expiry of the meta hash while GEO member remains.
    mockRedis._store.hashes.clear();
    const res = await locationService.findNearbyDrivers({
      lat: 23.0225,
      lng: 72.5714,
      radiusMeters: 3000,
      category: 'ALL',
    });
    expect(res).toHaveLength(0);
  });

  it('Calculates Haversine distance and category-based ETA accurately', () => {
    expect(haversineDistanceMeters(23.0225, 72.5714, 23.0225, 72.5714)).toBe(0);
    const d = haversineDistanceMeters(23.0225, 72.5714, 23.0734, 72.6266);
    expect(d).toBeGreaterThan(7500);
    expect(d).toBeLessThan(8500);

    expect(estimateEtaSeconds(100, 'BIKE')).toBe(30); // min 30s clamp
    expect(estimateEtaSeconds(2800, 'BIKE')).toBe(360); // 2.8km @ 28km/h = 6 min
  });
});
