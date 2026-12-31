import { getEnv } from '../config/env';
import { logger } from '../config/logger';
import { getConnectedRedis, getRedisPrefix } from '../config/redis';
import type { NearbyVehicleFilter } from '../constants';
import { DriverModel } from '../models';
import { forbidden } from '../utils/errors';
import type { DriverLocationBody } from '../validations/maps.validation';
import { locationService, type NearbyDriverDto } from './location.service';
import {
  osmClient,
  type PlaceDetails,
  type PlaceSuggestion,
  type ReverseGeocodeResult,
  type RouteResult,
} from './osm.client';

const inFlight = new Map<string, Promise<unknown>>();

function roundCoord(value: number, decimals: number): string {
  return value.toFixed(decimals);
}

function normalizeQuery(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, ' ');
}

async function readCache<T>(key: string): Promise<T | null> {
  try {
    const redis = await getConnectedRedis();
    const raw = await redis.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, 'Map cache read skipped');
    return null;
  }
}

async function writeCache(key: string, value: unknown, ttlSec: number): Promise<void> {
  try {
    const redis = await getConnectedRedis();
    await redis.set(key, JSON.stringify(value), 'EX', ttlSec);
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, 'Map cache write skipped');
  }
}

async function withSingleFlight<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key);
  if (existing) return existing as Promise<T>;

  const promise = factory().finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, promise);
  return promise;
}

export async function assertDriverCanShareLocation(driverId: string): Promise<void> {
  const env = getEnv();
  if (!env.MAP_REQUIRE_VERIFIED_DRIVER) return;
  const driver = await DriverModel.findOne({ userId: driverId })
    .select('isVerified verificationStatus')
    .lean<{ isVerified: boolean; verificationStatus: string }>();
  if (!driver || !driver.isVerified || driver.verificationStatus !== 'VERIFIED') {
    throw forbidden('FORBIDDEN', 'Driver account must be verified before sharing live location.');
  }
}

export const mapsService = {
  async autocomplete(params: {
    q: string;
    lat?: number;
    lng?: number;
    limit: number;
  }): Promise<{ items: PlaceSuggestion[] }> {
    const env = getEnv();
    const country = env.OSM_DEFAULT_COUNTRY_CODES.trim().toLowerCase() || 'all';
    const latKey = params.lat !== undefined ? roundCoord(params.lat, 2) : 'x';
    const lngKey = params.lng !== undefined ? roundCoord(params.lng, 2) : 'x';
    const cacheKey = `${getRedisPrefix()}map:ac:${country}:${latKey}:${lngKey}:${params.limit}:${normalizeQuery(params.q)}`;

    const cached = await readCache<PlaceSuggestion[]>(cacheKey);
    if (cached) return { items: cached };

    const items = await withSingleFlight(cacheKey, () => osmClient.searchAutocomplete(params));
    await writeCache(cacheKey, items, env.OSM_AUTOCOMPLETE_CACHE_TTL_SEC);

    // Warm place-details cache so selecting an autocomplete suggestion is instant.
    for (const item of items) {
      const placeKey = `${getRedisPrefix()}map:place:${item.placeId}`;
      const details: PlaceDetails = {
        placeId: item.placeId,
        name: item.title,
        address: item.address,
        city: item.city,
        postalCode: item.postalCode,
        lat: item.lat,
        lng: item.lng,
      };
      void writeCache(placeKey, details, env.OSM_REVERSE_CACHE_TTL_SEC);
    }

    return { items };
  },

  async getPlaceDetails(placeId: string): Promise<PlaceDetails> {
    const env = getEnv();
    const cacheKey = `${getRedisPrefix()}map:place:${placeId}`;
    const cached = await readCache<PlaceDetails>(cacheKey);
    if (cached) return cached;

    const details = await withSingleFlight(cacheKey, () => osmClient.lookupPlaceDetails(placeId));
    await writeCache(cacheKey, details, env.OSM_REVERSE_CACHE_TTL_SEC);
    return details;
  },

  async reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult> {
    const env = getEnv();
    const cacheKey = `${getRedisPrefix()}map:rev:${roundCoord(lat, 4)}:${roundCoord(lng, 4)}`;
    const cached = await readCache<ReverseGeocodeResult>(cacheKey);
    if (cached) return cached;

    const result = await withSingleFlight(cacheKey, () => osmClient.reverseGeocode(lat, lng));
    await writeCache(cacheKey, result, env.OSM_REVERSE_CACHE_TTL_SEC);
    return result;
  },

  async computeRoute(params: {
    origin: { lat: number; lng: number };
    destination: { lat: number; lng: number };
    stops: Array<{ lat: number; lng: number }>;
  }): Promise<RouteResult> {
    const env = getEnv();
    const points = [params.origin, ...params.stops, params.destination];
    const sig = points.map((p) => `${roundCoord(p.lat, 4)},${roundCoord(p.lng, 4)}`).join(';');
    const cacheKey = `${getRedisPrefix()}map:route:${sig}`;

    const cached = await readCache<RouteResult>(cacheKey);
    if (cached) return cached;

    const route = await withSingleFlight(cacheKey, () => osmClient.getDrivingRoute(points));
    await writeCache(cacheKey, route, env.OSM_ROUTE_CACHE_TTL_SEC);
    return route;
  },

  async getNearbyDrivers(params: {
    lat: number;
    lng: number;
    radiusMeters: number;
    category: NearbyVehicleFilter;
  }): Promise<{ drivers: NearbyDriverDto[] }> {
    const drivers = await locationService.findNearbyDrivers(params);
    return { drivers };
  },

  async updateDriverLocation(
    driverId: string,
    payload: DriverLocationBody,
    options?: { enforceThrottle?: boolean },
  ): Promise<{ updated: boolean; throttled: boolean }> {
    await assertDriverCanShareLocation(driverId);
    return locationService.updateDriverLocation(
      {
        driverId,
        lat: payload.lat,
        lng: payload.lng,
        heading: payload.heading,
        speedKmh: payload.speedKmh,
        accuracy: payload.accuracy,
        category: payload.category,
        rideId: payload.rideId,
      },
      options,
    );
  },

  async markDriverOffline(driverId: string): Promise<void> {
    await locationService.removeDriverLocation(driverId);
  },
};
