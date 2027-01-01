import crypto from 'node:crypto';
import { logger } from '../config/logger';
import { getConnectedRedis, getRedisPrefix } from '../config/redis';
import {
  mapsProviders,
  type AutocompleteItem,
  type PlaceDetailsResult,
  type ReverseGeocodeResult,
  type RouteResult,
} from './maps.providers';
import type {
  AutocompleteQueryInput,
  CoordinateInput,
  ReverseGeocodeQueryInput,
  RouteBodyInput,
} from '../validations/maps.validation';

export const MAPS_CACHE_TTL = {
  AUTOCOMPLETE: 300,
  PLACE_DETAILS: 86400,
  REVERSE_GEOCODE: 3600,
  ROUTE: 300,
} as const;

function buildCacheKey(namespace: string, rawKey: string): string {
  const digest = crypto.createHash('sha256').update(rawKey).digest('hex');
  return `${getRedisPrefix()}maps:${namespace}:${digest}`;
}

async function getCachedJson<T>(key: string): Promise<T | null> {
  try {
    const redis = await getConnectedRedis();
    const raw = await redis.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (err) {
    logger.warn(
      { key, err: err instanceof Error ? err.message : String(err) },
      'Maps cache read bypassed after Redis failure',
    );
    return null;
  }
}

async function setCachedJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  try {
    const redis = await getConnectedRedis();
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch (err) {
    logger.warn(
      { key, err: err instanceof Error ? err.message : String(err) },
      'Maps cache write bypassed after Redis failure',
    );
  }
}

function formatCoordKey(c: CoordinateInput, decimals = 5): string {
  return `${c.lat.toFixed(decimals)},${c.lng.toFixed(decimals)}`;
}

export const mapsService = {
  async autocomplete(query: AutocompleteQueryInput): Promise<{ items: AutocompleteItem[] }> {
    const biasKey =
      query.lat !== undefined && query.lng !== undefined
        ? `${query.lat.toFixed(4)},${query.lng.toFixed(4)}`
        : 'none';
    const cacheKey = buildCacheKey(
      'autocomplete',
      `${query.q.toLowerCase()}|${biasKey}|${query.limit}`,
    );

    const cached = await getCachedJson<{ items: AutocompleteItem[] }>(cacheKey);
    if (cached) return cached;

    const items = await mapsProviders.autocomplete(query);
    const result = { items };
    await setCachedJson(cacheKey, result, MAPS_CACHE_TTL.AUTOCOMPLETE);
    return result;
  },

  async placeDetails(placeId: string): Promise<PlaceDetailsResult> {
    const cacheKey = buildCacheKey('place-details', placeId);
    const cached = await getCachedJson<PlaceDetailsResult>(cacheKey);
    if (cached) return cached;

    const result = await mapsProviders.placeDetails(placeId);
    await setCachedJson(cacheKey, result, MAPS_CACHE_TTL.PLACE_DETAILS);
    return result;
  },

  async reverseGeocode(query: ReverseGeocodeQueryInput): Promise<ReverseGeocodeResult> {
    const cacheKey = buildCacheKey('reverse-geocode-v2', formatCoordKey(query, 5));
    const cached = await getCachedJson<ReverseGeocodeResult>(cacheKey);
    if (cached) {
      // Preserve exact original selected coordinates even on rounded-coord cache hits.
      return { ...cached, lat: query.lat, lng: query.lng };
    }

    const result = await mapsProviders.reverseGeocode(query.lat, query.lng);
    await setCachedJson(cacheKey, result, MAPS_CACHE_TTL.REVERSE_GEOCODE);
    return { ...result, lat: query.lat, lng: query.lng };
  },

  async route(body: RouteBodyInput): Promise<RouteResult> {
    const pointsKey = [body.origin, ...body.stops, body.destination]
      .map((p) => formatCoordKey(p, 5))
      .join(';');
    const cacheKey = buildCacheKey('route', pointsKey);

    const cached = await getCachedJson<RouteResult>(cacheKey);
    if (cached) return cached;

    const result = await mapsProviders.route(body.origin, body.destination, body.stops);
    await setCachedJson(cacheKey, result, MAPS_CACHE_TTL.ROUTE);
    return result;
  },
};
