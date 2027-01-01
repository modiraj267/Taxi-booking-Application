import { getEnv } from '../config/env';
import {
  badGateway,
  notFound,
  serviceUnavailable,
  tooManyRequests,
  unprocessableEntity,
} from '../utils/errors';
import type { CoordinateInput } from '../validations/maps.validation';

export interface AutocompleteItem {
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

export interface PlaceDetailsResult {
  placeId: string;
  name: string;
  address: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
}

export interface ReverseGeocodeResult {
  pickupAddress: string;
  address: string;
  shortName: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
}

export interface RouteResult {
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
}

interface PhotonFeature {
  geometry?: {
    coordinates?: unknown[];
  };
  properties?: {
    osm_type?: unknown;
    osm_id?: unknown;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    locality?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    country?: string;
    postcode?: string;
  };
}

interface NominatimAddress {
  road?: string;
  pedestrian?: string;
  neighbourhood?: string;
  suburb?: string;
  city_district?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  state_district?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country?: string;
}

interface NominatimItem {
  osm_type?: string;
  osm_id?: number;
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: NominatimAddress;
  error?: string;
}

interface OsrmRouteResponse {
  code?: string;
  message?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: string;
  }>;
}

// Global Nominatim queue + minimum spacing to respect upstream 1 req/sec policy.
let nominatimQueue: Promise<void> = Promise.resolve();
let lastNominatimCallAt = 0;

export function resetProviderRateStateForTesting(): void {
  nominatimQueue = Promise.resolve();
  lastNominatimCallAt = 0;
}

function scheduleNominatimRequest<T>(task: () => Promise<T>): Promise<T> {
  const minInterval = getEnv().MAPS_NOMINATIM_MIN_INTERVAL_MS;
  const run = nominatimQueue.then(async () => {
    if (minInterval > 0) {
      const elapsed = Date.now() - lastNominatimCallAt;
      if (elapsed < minInterval) {
        await new Promise((resolve) => setTimeout(resolve, minInterval - elapsed));
      }
    }
    lastNominatimCallAt = Date.now();
    return task();
  });
  nominatimQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function normalizeOsmPlaceId(osmType: unknown, osmId: unknown): string | null {
  if (typeof osmType !== 'string') return null;
  const rawType = osmType.trim().toUpperCase();
  const code =
    rawType === 'N' || rawType === 'NODE'
      ? 'N'
      : rawType === 'W' || rawType === 'WAY'
        ? 'W'
        : rawType === 'R' || rawType === 'RELATION'
          ? 'R'
          : null;
  if (!code) return null;
  const numId = typeof osmId === 'number' ? osmId : Number(osmId);
  if (!Number.isInteger(numId) || numId <= 0) return null;
  return `osm:${code}${numId}`;
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function pickCity(addr?: NominatimAddress): string | null {
  if (!addr) return null;
  return (
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.state_district ||
    addr.county ||
    null
  );
}

function joinUniqueParts(parts: Array<string | undefined | null>): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const trimmed = part?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out.join(', ');
}

async function fetchJsonWithTimeout<T>(url: string, providerName: string): Promise<T> {
  const env = getEnv();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.MAPS_PROVIDER_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': env.MAPS_USER_AGENT,
      },
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === 'AbortError') {
      throw serviceUnavailable('SERVICE_UNAVAILABLE', `${providerName} request timed out.`);
    }
    throw badGateway('BAD_GATEWAY', `${providerName} is unreachable.`);
  }
  clearTimeout(timer);

  if (response.status === 429) {
    const retryAfterHeader = response.headers.get('retry-after');
    const parsedRetry = retryAfterHeader ? Number(retryAfterHeader) : Number.NaN;
    const retryAfter = Number.isFinite(parsedRetry) && parsedRetry > 0 ? Math.ceil(parsedRetry) : 60;
    throw tooManyRequests('RATE_LIMITED', `${providerName} rate limit exceeded.`, retryAfter);
  }
  if (response.status === 404) {
    throw notFound('NOT_FOUND', `${providerName} resource not found.`);
  }
  if (response.status === 400 || response.status === 422) {
    throw unprocessableEntity('UNPROCESSABLE_ENTITY', `${providerName} rejected request parameters.`);
  }
  if (!response.ok) {
    throw badGateway('BAD_GATEWAY', `${providerName} returned HTTP ${response.status}.`);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw badGateway('BAD_GATEWAY', `${providerName} returned invalid JSON.`);
  }
}

export const mapsProviders = {
  async autocomplete(params: {
    q: string;
    lat?: number;
    lng?: number;
    limit: number;
  }): Promise<AutocompleteItem[]> {
    const env = getEnv();
    const url = new URL('/api', env.MAPS_PHOTON_URL);
    url.searchParams.set('q', params.q);
    url.searchParams.set('limit', String(Math.min(params.limit * 2, 20)));
    url.searchParams.set('lang', 'en');
    if (params.lat !== undefined && params.lng !== undefined) {
      url.searchParams.set('lat', String(params.lat));
      url.searchParams.set('lon', String(params.lng));
    }

    const payload = await fetchJsonWithTimeout<{ features?: PhotonFeature[] }>(
      url.toString(),
      'Photon autocomplete provider',
    );

    const features = Array.isArray(payload.features) ? payload.features : [];
    const seenIds = new Set<string>();
    const seenFallback = new Set<string>();
    const items: AutocompleteItem[] = [];

    for (const feature of features) {
      const coords = feature.geometry?.coordinates;
      const lng = Array.isArray(coords) && typeof coords[0] === 'number' ? coords[0] : Number.NaN;
      const lat = Array.isArray(coords) && typeof coords[1] === 'number' ? coords[1] : Number.NaN;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const props = feature.properties ?? {};
      const placeId = normalizeOsmPlaceId(props.osm_type, props.osm_id);
      if (!placeId || seenIds.has(placeId)) continue;

      const streetLine = [props.housenumber, props.street].filter(Boolean).join(' ').trim();
      const city = props.city ?? props.town ?? props.village ?? props.county ?? null;
      const title = props.name?.trim() || streetLine || city || props.state || 'Selected Place';
      const subtitle = joinUniqueParts([
        props.suburb ?? props.locality ?? props.district,
        city,
        props.state,
      ]);
      const address =
        joinUniqueParts([props.name, streetLine, props.suburb ?? props.locality, city, props.state, props.postcode, props.country]) ||
        title;

      const dedupKey = `${title.toLowerCase()}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
      if (seenFallback.has(dedupKey)) continue;

      seenIds.add(placeId);
      seenFallback.add(dedupKey);

      const distanceMeters =
        params.lat !== undefined && params.lng !== undefined
          ? Math.round(haversineMeters(params.lat, params.lng, lat, lng))
          : null;

      items.push({
        placeId,
        title,
        subtitle: subtitle || city || address,
        address,
        city,
        postalCode: props.postcode?.trim() || null,
        lat,
        lng,
        distanceMeters,
      });

    }

    // Keep provider relevance across different titles, sorting namesakes by proximity.
    const groups = new Map<string, AutocompleteItem[]>();
    for (const item of items) {
      const key = item.title.trim().toLowerCase();
      const group = groups.get(key) ?? [];
      group.push(item);
      groups.set(key, group);
    }
    for (const group of groups.values()) {
      group.sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
    }
    return items.slice(0, params.limit).map(item =>
      groups.get(item.title.trim().toLowerCase())!.shift()!,
    );
  },

  async placeDetails(placeId: string): Promise<PlaceDetailsResult> {
    const env = getEnv();
    const osmIdToken = placeId.slice(4); // N12345 / W12345 / R12345
    const url = new URL('/lookup', env.MAPS_NOMINATIM_URL);
    url.searchParams.set('osm_ids', osmIdToken);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '1');

    const payload = await scheduleNominatimRequest(() =>
      fetchJsonWithTimeout<NominatimItem[]>(url.toString(), 'Nominatim place details provider'),
    );

    const first = Array.isArray(payload) ? payload[0] : undefined;
    if (!first) {
      throw notFound('NOT_FOUND', `Place not found for ${placeId}.`);
    }

    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw badGateway('BAD_GATEWAY', 'Nominatim returned invalid coordinates for place.');
    }

    const address = first.display_name?.trim() || first.name?.trim() || placeId;
    const city = pickCity(first.address);
    const name =
      first.name?.trim() ||
      first.address?.road?.trim() ||
      first.address?.suburb?.trim() ||
      city ||
      address.split(',')[0]?.trim() ||
      placeId;

    return {
      placeId,
      name,
      address,
      city,
      postalCode: first.address?.postcode?.trim() || null,
      lat,
      lng,
    };
  },

  async reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult> {
    const env = getEnv();
    const url = new URL('/reverse', env.MAPS_NOMINATIM_URL);
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lng));
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('zoom', '18');

    const payload = await scheduleNominatimRequest(() =>
      fetchJsonWithTimeout<NominatimItem>(url.toString(), 'Nominatim reverse geocoding provider'),
    );

    if (payload.error || !payload.display_name) {
      throw notFound('NOT_FOUND', 'Unable to reverse geocode the selected coordinates.');
    }

    const addr = payload.address;
    const city = pickCity(addr);
    // The nearest named feature may be a business unrelated to the pickup.
    const pickupAddress = joinUniqueParts([
      addr?.road?.trim() || addr?.pedestrian,
      addr?.neighbourhood?.trim() || addr?.suburb?.trim() || addr?.city_district,
      city,
    ]) || [addr?.state, addr?.postcode].filter(Boolean).join(' ') || [lat.toFixed(5), lng.toFixed(5)].join(', ');
    const shortName =
      payload.name?.trim() ||
      addr?.road?.trim() ||
      addr?.pedestrian?.trim() ||
      addr?.neighbourhood?.trim() ||
      addr?.suburb?.trim() ||
      city ||
      payload.display_name.split(',')[0]?.trim() ||
      `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    return {
      pickupAddress,
      address: payload.display_name.trim(),
      shortName,
      city,
      postalCode: addr?.postcode?.trim() || null,
      lat,
      lng,
    };
  },

  async route(
    origin: CoordinateInput,
    destination: CoordinateInput,
    stops: CoordinateInput[] = [],
  ): Promise<RouteResult> {
    const env = getEnv();
    const orderedPoints = [origin, ...stops, destination];
    const coordsPath = orderedPoints.map((p) => `${p.lng},${p.lat}`).join(';');
    const url = new URL(`/route/v1/driving/${coordsPath}`, env.MAPS_OSRM_URL);
    url.searchParams.set('overview', 'full');
    url.searchParams.set('geometries', 'polyline');
    url.searchParams.set('steps', 'false');

    const payload = await fetchJsonWithTimeout<OsrmRouteResponse>(
      url.toString(),
      'OSRM routing provider',
    );

    if (payload.code !== 'Ok') {
      if (
        payload.code === 'NoRoute' ||
        payload.code === 'NoSegment' ||
        payload.code === 'InvalidQuery' ||
        payload.code === 'InvalidValue'
      ) {
        throw unprocessableEntity(
          'UNPROCESSABLE_ENTITY',
          payload.message || 'No drivable route found between the selected coordinates.',
        );
      }
      throw badGateway('BAD_GATEWAY', payload.message || 'OSRM routing provider error.');
    }

    const route = payload.routes?.[0];
    if (
      !route ||
      typeof route.distance !== 'number' ||
      typeof route.duration !== 'number' ||
      typeof route.geometry !== 'string' ||
      route.geometry.length === 0
    ) {
      throw badGateway('BAD_GATEWAY', 'OSRM returned an incomplete route payload.');
    }

    return {
      distanceMeters: Math.round(route.distance),
      durationSeconds: Math.round(route.duration),
      polyline: route.geometry,
    };
  },
};
