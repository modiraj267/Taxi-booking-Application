import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { resetEnvCache } from '../src/config/env';
import { createDevMemoryRedis, setRedisClientForTesting } from '../src/config/redis';
import { SessionModel, UserModel } from '../src/models';
import * as lifecycleService from '../src/services/lifecycle.service';
import { resetProviderRateStateForTesting } from '../src/services/maps.providers';
import { tokenService } from '../src/services/token.service';

describe('Maps & Routing API (/api/v1/maps)', () => {
  const app = createApp();
  let currentAppType: 'CUSTOMER' | 'DRIVER' = 'CUSTOMER';
  let currentUserId = 'user-maps-1';

  beforeEach(() => {
    process.env.MAPS_NOMINATIM_MIN_INTERVAL_MS = '0';
    resetEnvCache();
    resetProviderRateStateForTesting();
    setRedisClientForTesting(createDevMemoryRedis());

    vi.spyOn(SessionModel, 'findOne').mockImplementation(() => ({
      select: () => ({
        lean: async () => ({
          publicId: 'sess-maps-1',
          userId: currentUserId,
          appType: currentAppType,
        }),
      }),
    }) as never);

    vi.spyOn(UserModel, 'findOne').mockImplementation(() => ({
      select: () => ({
        lean: async () => ({
          publicId: currentUserId,
          roles: ['CUSTOMER', 'DRIVER'],
        }),
      }),
    }) as never);

    vi.spyOn(lifecycleService, 'evaluateEffectiveAccess').mockResolvedValue({ allowed: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setRedisClientForTesting(null);
    delete process.env.MAPS_NOMINATIM_MIN_INTERVAL_MS;
    resetEnvCache();
  });

  function makeToken(userId = 'user-maps-1', appType: 'CUSTOMER' | 'DRIVER' = 'CUSTOMER') {
    currentUserId = userId;
    currentAppType = appType;
    return tokenService.signAccessToken(userId, 'sess-maps-1', appType);
  }

  it('Enforces JWT auth (401) and X-App-Type binding (403) across all 4 endpoints', async () => {
    expect((await request(app).get('/api/v1/maps/autocomplete?q=Airport')).status).toBe(401);
    expect((await request(app).get('/api/v1/maps/place-details?placeId=osm:N123')).status).toBe(401);
    expect((await request(app).get('/api/v1/maps/reverse-geocode?lat=23.02&lng=72.57')).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/v1/maps/route')
          .send({ origin: { lat: 23.02, lng: 72.57 }, destination: { lat: 23.07, lng: 72.62 } })
      ).status,
    ).toBe(401);

    const customerToken = makeToken('user-auth-check', 'CUSTOMER');
    const mismatchRes = await request(app)
      .get('/api/v1/maps/autocomplete?q=Airport')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('X-App-Type', 'DRIVER');
    expect(mismatchRes.status).toBe(403);
    expect(mismatchRes.body.code).toBe('APP_MISMATCH');
  });

  it('Validates query and body inputs with 400 VALIDATION_ERROR', async () => {
    const token = makeToken('user-val-1', 'CUSTOMER');

    // q too short (< 2)
    const shortQ = await request(app)
      .get('/api/v1/maps/autocomplete?q=a')
      .set('Authorization', `Bearer ${token}`);
    expect(shortQ.status).toBe(400);

    // limit > 10
    const badLimit = await request(app)
      .get('/api/v1/maps/autocomplete?q=Airport&limit=15')
      .set('Authorization', `Bearer ${token}`);
    expect(badLimit.status).toBe(400);

    // lat without lng
    const partialBias = await request(app)
      .get('/api/v1/maps/autocomplete?q=Airport&lat=23.02')
      .set('Authorization', `Bearer ${token}`);
    expect(partialBias.status).toBe(400);

    // invalid placeId
    const badPlaceId = await request(app)
      .get('/api/v1/maps/place-details?placeId=google_123')
      .set('Authorization', `Bearer ${token}`);
    expect(badPlaceId.status).toBe(400);

    // invalid coordinates
    const badCoords = await request(app)
      .get('/api/v1/maps/reverse-geocode?lat=95&lng=72.57')
      .set('Authorization', `Bearer ${token}`);
    expect(badCoords.status).toBe(400);

    // > 5 stops
    const tooManyStops = await request(app)
      .post('/api/v1/maps/route')
      .set('Authorization', `Bearer ${token}`)
      .send({
        origin: { lat: 23.02, lng: 72.57 },
        destination: { lat: 23.07, lng: 72.62 },
        stops: Array.from({ length: 6 }, (_, i) => ({ lat: 23.03 + i * 0.001, lng: 72.58 })),
      });
    expect(tooManyStops.status).toBe(400);
  });

  it('Returns the nearest namesake even when the first candidate fills the limit', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      features: [75, 72.58].map((lng, index) => ({
        geometry: { coordinates: [lng, 23.02] },
        properties: { osm_type: 'N', osm_id: index + 1, name: 'City Mall' },
      })),
    })));
    const token = makeToken('namesakes', 'DRIVER');
    const result = await request(app)
      .get('/api/v1/maps/autocomplete?q=City%20Mall&lat=23.02&lng=72.57&limit=1')
      .set('Authorization', 'Bearer ' + token)
      .set('X-App-Type', 'DRIVER');
    expect(result.status).toBe(200);
    expect(result.body.items.map((item: { lng: number }) => item.lng)).toEqual([72.58]);
  });

  it('Normalizes OSM IDs, deduplicates Photon autocomplete results, biases location, and caches', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [72.6266, 23.0734] },
              properties: {
                osm_type: 'node',
                osm_id: 12345,
                name: 'Airport',
                suburb: 'Hansol',
                city: 'Ahmedabad',
                postcode: '380003',
                country: 'India',
              },
            },
            {
              // Duplicate OSM ID should be filtered
              geometry: { coordinates: [72.6266, 23.0734] },
              properties: {
                osm_type: 'N',
                osm_id: 12345,
                name: 'Airport',
                city: 'Ahmedabad',
              },
            },
            {
              geometry: { coordinates: [72.58, 23.03] },
              properties: {
                osm_type: 'W',
                osm_id: 9988,
                name: 'Riverfront Park',
                city: 'Ahmedabad',
              },
            },
            {
              geometry: { coordinates: [72.55, 23.01] },
              properties: {
                osm_type: 'R',
                osm_id: 777,
                name: 'Ahmedabad District',
                city: 'Ahmedabad',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const token = makeToken('user-auto-1', 'DRIVER');
    const res1 = await request(app)
      .get('/api/v1/maps/autocomplete?q=Airport&lat=23.0225&lng=72.5714')
      .set('Authorization', `Bearer ${token}`)
      .set('X-App-Type', 'DRIVER');

    expect(res1.status).toBe(200);
    expect(res1.body.items).toHaveLength(3);
    expect(res1.body.items[0]).toMatchObject({
      placeId: 'osm:N12345',
      title: 'Airport',
      city: 'Ahmedabad',
      postalCode: '380003',
      lat: 23.0734,
      lng: 72.6266,
    });
    expect(typeof res1.body.items[0].distanceMeters).toBe('number');
    expect(res1.body.items[1].placeId).toBe('osm:W9988');
    expect(res1.body.items[2].placeId).toBe('osm:R777');

    // Second identical call should hit Redis cache
    const res2 = await request(app)
      .get('/api/v1/maps/autocomplete?q=Airport&lat=23.0225&lng=72.5714')
      .set('Authorization', `Bearer ${token}`)
      .set('X-App-Type', 'DRIVER');
    expect(res2.status).toBe(200);
    expect(res2.body).toEqual(res1.body);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calledUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(calledUrl).toContain('photon.komoot.io');
    expect(calledUrl).not.toContain('nominatim');
  });

  it('Resolves place-details (200 & 404) and caches result', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              osm_type: 'node',
              osm_id: 12345,
              name: 'Airport',
              display_name: 'Airport, Hansol, Ahmedabad, 380003',
              lat: '23.0734',
              lon: '72.6266',
              address: { city: 'Ahmedabad', postcode: '380003' },
            },
          ]),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));

    const token = makeToken('user-place-1', 'CUSTOMER');
    const okRes = await request(app)
      .get('/api/v1/maps/place-details?placeId=osm:n12345')
      .set('Authorization', `Bearer ${token}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body).toEqual({
      placeId: 'osm:N12345',
      name: 'Airport',
      address: 'Airport, Hansol, Ahmedabad, 380003',
      city: 'Ahmedabad',
      postalCode: '380003',
      lat: 23.0734,
      lng: 72.6266,
    });

    // Cached repeat
    const cachedRes = await request(app)
      .get('/api/v1/maps/place-details?placeId=osm:N12345')
      .set('Authorization', `Bearer ${token}`);
    expect(cachedRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Not found
    const missingRes = await request(app)
      .get('/api/v1/maps/place-details?placeId=osm:N999999999')
      .set('Authorization', `Bearer ${token}`);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.code).toBe('NOT_FOUND');
  });

  it('Preserves original selected coordinates in reverse-geocode and handles Redis failure gracefully', async () => {
    setRedisClientForTesting({
      status: 'ready',
      get: vi.fn().mockRejectedValue(new Error('Redis ECONNREFUSED')),
      set: vi.fn().mockRejectedValue(new Error('Redis ECONNREFUSED')),
    } as never);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          display_name: 'Ashram Road, Navrangpura, Ahmedabad, 380009, India',
          lat: '23.029999',
          lon: '72.579999',
          address: {
            road: 'Ashram Road',
            city: 'Ahmedabad',
            postcode: '380009',
          },
        }),
        { status: 200 },
      ),
    );

    const token = makeToken('user-rev-1', 'CUSTOMER');
    const res = await request(app)
      .get('/api/v1/maps/reverse-geocode?lat=23.0225123&lng=72.5714456')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      address: 'Ashram Road, Navrangpura, Ahmedabad, 380009, India',
      pickupAddress: 'Ashram Road, Ahmedabad',
      shortName: 'Ashram Road',
      city: 'Ahmedabad',
      postalCode: '380009',
      lat: 23.0225123,
      lng: 72.5714456,
    });
  });

  it('keeps a nearby school out of the GPS pickup address while retaining place details', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({
      name: 'Example Tuition Centre',
      display_name: 'Example Tuition Centre, Ashram Road, Navrangpura, Ahmedabad',
      address: { road: 'Ashram Road', suburb: 'Navrangpura', city: 'Ahmedabad' },
    })));
    const res = await request(app)
      .get('/api/v1/maps/reverse-geocode?lat=23.02&lng=72.57')
      .set('Authorization', 'Bearer ' + makeToken());
    expect(res.status).toBe(200);
    expect(res.body.pickupAddress).toBe('Ashram Road, Navrangpura, Ahmedabad');
    expect(res.body.shortName).toBe('Example Tuition Centre');
  });

  it('Calculates OSRM driving route with ordered stops and maps NoRoute to 422', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 'Ok',
            routes: [{ distance: 11400.4, duration: 1620.2, geometry: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' }],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ code: 'NoRoute', message: 'Impossible route between points' }),
          { status: 200 },
        ),
      );

    const token = makeToken('user-route-1', 'CUSTOMER');
    const okRes = await request(app)
      .post('/api/v1/maps/route')
      .set('Authorization', `Bearer ${token}`)
      .send({
        origin: { lat: 23.0225, lng: 72.5714 },
        destination: { lat: 23.0734, lng: 72.6266 },
        stops: [{ lat: 23.04, lng: 72.59 }],
      });

    expect(okRes.status).toBe(200);
    expect(okRes.body).toEqual({
      distanceMeters: 11400,
      durationSeconds: 1620,
      polyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '72.5714,23.0225;72.59,23.04;72.6266,23.0734',
    );
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('overview=full&geometries=polyline');

    const noRouteRes = await request(app)
      .post('/api/v1/maps/route')
      .set('Authorization', `Bearer ${token}`)
      .send({
        origin: { lat: 0, lng: 0 },
        destination: { lat: 23.0734, lng: 72.6266 },
      });
    expect(noRouteRes.status).toBe(422);
    expect(noRouteRes.body.code).toBe('UNPROCESSABLE_ENTITY');
  });

  it('Maps provider failures (429, 502, 503 timeout) cleanly', async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Too many requests', { status: 429, headers: { 'Retry-After': '15' } }))
      .mockResolvedValueOnce(new Response('Bad Gateway', { status: 500 }))
      .mockRejectedValueOnce(abortErr);

    const token = makeToken('user-err-1', 'CUSTOMER');

    const r429 = await request(app)
      .get('/api/v1/maps/autocomplete?q=Navrangpura')
      .set('Authorization', `Bearer ${token}`);
    expect(r429.status).toBe(429);

    const r502 = await request(app)
      .get('/api/v1/maps/autocomplete?q=Satellite')
      .set('Authorization', `Bearer ${token}`);
    expect(r502.status).toBe(502);

    const r503 = await request(app)
      .get('/api/v1/maps/autocomplete?q=Prahladnagar')
      .set('Authorization', `Bearer ${token}`);
    expect(r503.status).toBe(503);
  });

  it('Enforces per-user rate limit (30/min on autocomplete, 60/min on place-details)', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/lookup')) {
        return new Response(
          JSON.stringify([
            {
              osm_type: 'node',
              osm_id: 1,
              name: 'Point',
              display_name: 'Point, City',
              lat: '23.02',
              lon: '72.57',
              address: { city: 'Ahmedabad' },
            },
          ]),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ features: [] }), { status: 200 });
    });

    const token = makeToken('user-rl-1', 'CUSTOMER');
    for (let i = 0; i < 30; i += 1) {
      const res = await request(app)
        .get('/api/v1/maps/autocomplete?q=Ahmedabad')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
    const blockedAuto = await request(app)
      .get('/api/v1/maps/autocomplete?q=Ahmedabad')
      .set('Authorization', `Bearer ${token}`);
    expect(blockedAuto.status).toBe(429);

    // place-details allows 60/min for the same user
    const pd31 = await request(app)
      .get('/api/v1/maps/place-details?placeId=osm:N1')
      .set('Authorization', `Bearer ${token}`);
    expect(pd31.status).toBe(200);
  });
});
