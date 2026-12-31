import { getEnv } from '../config/env';
import { logger } from '../config/logger';
import { getConnectedRedis, getRedisPrefix } from '../config/redis';
import {
  VEHICLE_AVG_SPEED_KMH,
  VEHICLE_CATEGORIES,
  type NearbyVehicleFilter,
  type VehicleCategory,
} from '../constants';
import { serviceUnavailable } from '../utils/errors';

export interface DriverLocationInput {
  driverId: string;
  lat: number;
  lng: number;
  heading: number;
  speedKmh: number;
  accuracy: number;
  category: VehicleCategory;
  rideId?: string;
}

export interface NearbyDriverDto {
  driverId: string;
  category: VehicleCategory;
  lat: number;
  lng: number;
  heading: number;
  distanceMeters: number;
  etaSeconds: number;
}

const MAX_NEARBY_RESULTS = 30;
const THROTTLE_WINDOW_MS = 2000;

function geoKeyAll(): string {
  return `${getRedisPrefix()}geo:drivers:all`;
}

function geoKeyCategory(category: VehicleCategory): string {
  return `${getRedisPrefix()}geo:drivers:${category}`;
}

function driverMetaKey(driverId: string): string {
  return `${getRedisPrefix()}driver:loc:${driverId}`;
}

function driverThrottleKey(driverId: string): string {
  return `${getRedisPrefix()}driver:loc:throttle:${driverId}`;
}

export function estimateEtaSeconds(distanceMeters: number, category: VehicleCategory): number {
  const avgKmh = VEHICLE_AVG_SPEED_KMH[category] ?? 24;
  const speedMetersPerSec = (avgKmh * 1000) / 3600;
  // Minimum 30s pickup ETA when a driver is right next to the user.
  return Math.max(30, Math.round(distanceMeters / speedMetersPerSec));
}

function isValidCategory(value: string | undefined): value is VehicleCategory {
  return typeof value === 'string' && (VEHICLE_CATEGORIES as readonly string[]).includes(value);
}

async function getRedisOrFail() {
  try {
    return await getConnectedRedis();
  } catch {
    throw serviceUnavailable('LOCATION_STORE_UNAVAILABLE', 'Live location store is temporarily unavailable.');
  }
}

export const locationService = {
  async updateDriverLocation(
    input: DriverLocationInput,
    options?: { enforceThrottle?: boolean },
  ): Promise<{ updated: boolean; throttled: boolean }> {
    const redis = await getRedisOrFail();
    const env = getEnv();

    if (options?.enforceThrottle) {
      const ok = await redis.set(driverThrottleKey(input.driverId), '1', 'PX', THROTTLE_WINDOW_MS, 'NX');
      if (!ok) {
        return { updated: false, throttled: true };
      }
    }

    const metaKey = driverMetaKey(input.driverId);
    const previousCategory = await redis.hget(metaKey, 'category');
    const pipe = redis.pipeline();

    if (previousCategory && isValidCategory(previousCategory) && previousCategory !== input.category) {
      pipe.zrem(geoKeyCategory(previousCategory), input.driverId);
    }

    pipe.geoadd(geoKeyAll(), input.lng, input.lat, input.driverId);
    pipe.geoadd(geoKeyCategory(input.category), input.lng, input.lat, input.driverId);
    pipe.hset(metaKey, {
      lat: String(input.lat),
      lng: String(input.lng),
      heading: String(Math.round(input.heading)),
      speedKmh: String(Math.round(input.speedKmh * 10) / 10),
      accuracy: String(Math.round(input.accuracy * 10) / 10),
      category: input.category,
      updatedAt: String(Date.now()),
    });
    pipe.expire(metaKey, env.DRIVER_LOCATION_TTL_SEC);

    await pipe.exec();
    return { updated: true, throttled: false };
  },

  async removeDriverLocation(driverId: string): Promise<void> {
    const redis = await getRedisOrFail();
    const metaKey = driverMetaKey(driverId);
    const previousCategory = await redis.hget(metaKey, 'category');
    const pipe = redis.pipeline();
    pipe.zrem(geoKeyAll(), driverId);
    if (previousCategory && isValidCategory(previousCategory)) {
      pipe.zrem(geoKeyCategory(previousCategory), driverId);
    } else {
      for (const cat of VEHICLE_CATEGORIES) {
        pipe.zrem(geoKeyCategory(cat), driverId);
      }
    }
    pipe.del(metaKey);
    pipe.del(driverThrottleKey(driverId));
    await pipe.exec();
  },

  async findNearbyDrivers(params: {
    lat: number;
    lng: number;
    radiusMeters: number;
    category: NearbyVehicleFilter;
  }): Promise<NearbyDriverDto[]> {
    const redis = await getRedisOrFail();
    const env = getEnv();
    const clampedRadius = Math.min(Math.max(params.radiusMeters, 100), env.MAP_NEARBY_MAX_RADIUS_METERS);
    const indexKey = params.category === 'ALL' ? geoKeyAll() : geoKeyCategory(params.category);

    const raw = (await redis.geosearch(
      indexKey,
      'FROMLONLAT',
      params.lng,
      params.lat,
      'BYRADIUS',
      clampedRadius,
      'm',
      'ASC',
      'COUNT',
      MAX_NEARBY_RESULTS,
      'WITHDIST',
      'WITHCOORD',
    )) as Array<[string, string, [string, string]]>;

    if (!Array.isArray(raw) || raw.length === 0) return [];

    const metaPipe = redis.pipeline();
    for (const entry of raw) {
      metaPipe.hgetall(driverMetaKey(entry[0]));
    }
    const metaResults = await metaPipe.exec();

    const drivers: NearbyDriverDto[] = [];
    const staleIds: string[] = [];

    for (let i = 0; i < raw.length; i += 1) {
      const entry = raw[i];
      if (!entry) continue;
      const [driverId, distStr, coordPair] = entry;
      const metaTuple = metaResults?.[i];
      const meta = (metaTuple && !metaTuple[0] ? metaTuple[1] : null) as Record<string, string> | null;

      if (!meta || !meta.category || !isValidCategory(meta.category)) {
        staleIds.push(driverId);
        continue;
      }

      const distanceMeters = Math.round(Number(distStr) || 0);
      const lat = Number(meta.lat ?? coordPair?.[1]);
      const lng = Number(meta.lng ?? coordPair?.[0]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        staleIds.push(driverId);
        continue;
      }

      const heading = Number(meta.heading) || 0;
      const category = meta.category;
      drivers.push({
        driverId,
        category,
        lat,
        lng,
        heading,
        distanceMeters,
        etaSeconds: estimateEtaSeconds(distanceMeters, category),
      });
    }

    if (staleIds.length > 0) {
      try {
        const prunePipe = redis.pipeline();
        prunePipe.zrem(geoKeyAll(), ...staleIds);
        for (const cat of VEHICLE_CATEGORIES) {
          prunePipe.zrem(geoKeyCategory(cat), ...staleIds);
        }
        await prunePipe.exec();
      } catch (err) {
        logger.warn({ err: err instanceof Error ? err.message : String(err) }, 'Failed to prune stale driver IDs');
      }
    }

    return drivers;
  },
};
