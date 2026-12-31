import { getEnv } from '../config/env';
import { logger } from '../config/logger';
import { badGateway, notFound, tooManyRequests, unprocessableEntity } from '../utils/errors';

export interface PlaceSuggestion {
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

export interface PlaceDetails {
  placeId: string;
  name: string;
  address: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
}

export interface ReverseGeocodeResult {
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

interface NominatimAddress {
  road?: string;
  pedestrian?: string;
  neighbourhood?: string;
  suburb?: string;
  residential?: string;
  hamlet?: string;
  village?: string;
  town?: string;
  city?: string;
  county?: string;
  state_district?: string;
  state?: string;
  postcode?: string;
  country?: string;
  amenity?: string;
  building?: string;
  aeroway?: string;
  railway?: string;
}

interface NominatimItem {
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
}

interface OsrmResponse {
  code?: string;
  message?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: string;
  }>;
}

const EARTH_RADIUS_METERS = 6_371_000;
const NOMINATIM_MIN_INTERVAL_MS = 1050;

let nominatimQueueTail: Promise<void> = Promise.resolve();
let lastNominatimRequestAt = 0;

export function resetNominatimQueueForTesting(): void {
  nominatimQueueTail = Promise.resolve();
  lastNominatimRequestAt = 0;
}

export function haversineDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

function osmTypeToPrefix(osmType?: string): 'N' | 'W' | 'R' | null {
  if (!osmType) return null;
  const normalized = osmType.toLowerCase();
  if (normalized === 'node' || normalized === 'n') return 'N';
  if (normalized === 'way' || normalized === 'w') return 'W';
  if (normalized === 'relation' || normalized === 'r') return 'R';
  return null;
}

function formatPlaceId(item: NominatimItem): string | null {
  const prefix = osmTypeToPrefix(item.osm_type);
  if (!prefix || !Number.isFinite(Number(item.osm_id))) return null;
  return `osm:${prefix}${item.osm_id}`;
}

function extractCity(addr?: NominatimAddress): string | null {
  if (!addr) return null;
  return addr.city || addr.town || addr.village || addr.state_district || addr.county || null;
}

function buildShortTitle(item: NominatimItem): string {
  if (item.name && item.name.trim()) return item.name.trim();
  const addr = item.address;
  if (addr) {
    const first =
      addr.amenity ||
      addr.aeroway ||
      addr.railway ||
      addr.building ||
      addr.road ||
      addr.neighbourhood ||
      addr.suburb ||
      addr.town ||
      addr.city;
    if (first) return first;
  }
  const display = item.display_name ?? '';
  return display.split(',')[0]?.trim() || 'Selected Location';
}

function buildSubtitle(item: NominatimItem, title: string): string {
  const addr = item.address;
  if (addr) {
    const parts = [
      addr.road,
      addr.neighbourhood || addr.suburb || addr.residential,
      extractCity(addr),
      addr.state,
    ]
      .filter((p): p is string => Boolean(p && p.trim()))
      .filter((p, idx, arr) => arr.indexOf(p) === idx && p.toLowerCase() !== title.toLowerCase());
    if (parts.length > 0) return parts.join(', ');
  }
  const segments = (item.display_name ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length > 1) return segments.slice(1, 4).join(', ');
  return item.display_name ?? title;
}

function isPublicNominatim(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname === 'nominatim.openstreetmap.org';
  } catch {
    return false;
  }
}

async function scheduleNominatimCall<T>(baseUrl: string, fn: () => Promise<T>): Promise<T> {
  const env = getEnv();
  if (env.NODE_ENV === 'test' || !isPublicNominatim(baseUrl)) {
    return fn();
  }

  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previous = nominatimQueueTail;
  nominatimQueueTail = previous.then(() => gate);

  await previous;
  const elapsed = Date.now() - lastNominatimRequestAt;
  if (elapsed < NOMINATIM_MIN_INTERVAL_MS) {
    await new Promise((r) => setTimeout(r, NOMINATIM_MIN_INTERVAL_MS - elapsed));
  }
  lastNominatimRequestAt = Date.now();

  try {
    return await fn();
  } finally {
    release();
  }
}

async function fetchJsonWithTimeout<T>(url: string, headers: Record<string, string>, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (res.status === 429) {
      throw tooManyRequests('RATE_LIMITED', 'Map search provider rate limit reached. Please retry shortly.', 2);
    }
    if (!res.ok) {
      logger.warn({ status: res.status, url: url.split('?')[0] }, 'OSM provider returned non-OK status');
      throw badGateway('MAP_PROVIDER_UNAVAILABLE', 'Map service is temporarily unavailable.');
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      logger.warn({ url: url.split('?')[0], timeoutMs }, 'OSM provider request timed out');
      throw badGateway('MAP_PROVIDER_UNAVAILABLE', 'Map service timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const osmClient = {
  async searchAutocomplete(params: {
    q: string;
    lat?: number;
    lng?: number;
    limit: number;
  }): Promise<PlaceSuggestion[]> {
    const env = getEnv();
    const base = env.OSM_NOMINATIM_URL.replace(/\/+$/, '');
    const searchUrl = new URL(`${base}/search`);
    searchUrl.searchParams.set('q', params.q);
    searchUrl.searchParams.set('format', 'jsonv2');
    searchUrl.searchParams.set('addressdetails', '1');
    searchUrl.searchParams.set('limit', String(params.limit));
    if (env.OSM_DEFAULT_COUNTRY_CODES.trim()) {
      searchUrl.searchParams.set('countrycodes', env.OSM_DEFAULT_COUNTRY_CODES.trim());
    }
    if (params.lat !== undefined && params.lng !== undefined) {
      const delta = 0.45;
      const left = Math.max(-180, params.lng - delta).toFixed(4);
      const right = Math.min(180, params.lng + delta).toFixed(4);
      const top = Math.min(90, params.lat + delta).toFixed(4);
      const bottom = Math.max(-90, params.lat - delta).toFixed(4);
      searchUrl.searchParams.set('viewbox', `${left},${top},${right},${bottom}`);
    }

    let raw: NominatimItem[];
    try {
      raw = await scheduleNominatimCall(base, () =>
        fetchJsonWithTimeout<NominatimItem[]>(
          searchUrl.toString(),
          {
            'User-Agent': env.OSM_USER_AGENT,
            Accept: 'application/json',
            'Accept-Language': 'en',
          },
          env.OSM_REQUEST_TIMEOUT_MS,
        ),
      );
    } catch (err) {
      if (err && typeof err === 'object' && 'statusCode' in err) throw err;
      throw badGateway('MAP_PROVIDER_UNAVAILABLE', 'Map search service is temporarily unavailable.');
    }

    if (!Array.isArray(raw)) return [];

    const items: PlaceSuggestion[] = [];
    for (const item of raw) {
      const placeId = formatPlaceId(item);
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (!placeId || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const title = buildShortTitle(item);
      const subtitle = buildSubtitle(item, title);
      items.push({
        placeId,
        title,
        subtitle,
        address: item.display_name ?? `${title}, ${subtitle}`,
        city: extractCity(item.address),
        postalCode: item.address?.postcode ?? null,
        lat,
        lng,
        distanceMeters:
          params.lat !== undefined && params.lng !== undefined
            ? haversineDistanceMeters(params.lat, params.lng, lat, lng)
            : null,
      });
    }
    return items;
  },

  async lookupPlaceDetails(placeId: string): Promise<PlaceDetails> {
    const env = getEnv();
    const base = env.OSM_NOMINATIM_URL.replace(/\/+$/, '');
    const osmId = placeId.replace(/^osm:/i, '').toUpperCase();
    const lookupUrl = new URL(`${base}/lookup`);
    lookupUrl.searchParams.set('osm_ids', osmId);
    lookupUrl.searchParams.set('format', 'jsonv2');
    lookupUrl.searchParams.set('addressdetails', '1');

    let raw: NominatimItem[];
    try {
      raw = await scheduleNominatimCall(base, () =>
        fetchJsonWithTimeout<NominatimItem[]>(
          lookupUrl.toString(),
          {
            'User-Agent': env.OSM_USER_AGENT,
            Accept: 'application/json',
            'Accept-Language': 'en',
          },
          env.OSM_REQUEST_TIMEOUT_MS,
        ),
      );
    } catch (err) {
      if (err && typeof err === 'object' && 'statusCode' in err) throw err;
      throw badGateway('MAP_PROVIDER_UNAVAILABLE', 'Map lookup service is temporarily unavailable.');
    }

    const item = Array.isArray(raw) ? raw[0] : undefined;
    if (!item) {
      throw notFound('NOT_FOUND', `Place ${placeId} could not be found.`);
    }
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw badGateway('MAP_PROVIDER_UNAVAILABLE', 'Invalid coordinates returned by map provider.');
    }

    return {
      placeId,
      name: buildShortTitle(item),
      address: item.display_name ?? buildShortTitle(item),
      city: extractCity(item.address),
      postalCode: item.address?.postcode ?? null,
      lat,
      lng,
    };
  },

  async reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult> {
    const env = getEnv();
    const base = env.OSM_NOMINATIM_URL.replace(/\/+$/, '');
    const reverseUrl = new URL(`${base}/reverse`);
    reverseUrl.searchParams.set('lat', lat.toFixed(6));
    reverseUrl.searchParams.set('lon', lng.toFixed(6));
    reverseUrl.searchParams.set('format', 'jsonv2');
    reverseUrl.searchParams.set('addressdetails', '1');

    let raw: NominatimItem;
    try {
      raw = await scheduleNominatimCall(base, () =>
        fetchJsonWithTimeout<NominatimItem>(
          reverseUrl.toString(),
          {
            'User-Agent': env.OSM_USER_AGENT,
            Accept: 'application/json',
            'Accept-Language': 'en',
          },
          env.OSM_REQUEST_TIMEOUT_MS,
        ),
      );
    } catch (err) {
      if (err && typeof err === 'object' && 'statusCode' in err) throw err;
      throw badGateway('MAP_PROVIDER_UNAVAILABLE', 'Reverse geocoding service is temporarily unavailable.');
    }

    const shortName =
      raw.address?.neighbourhood ||
      raw.address?.suburb ||
      raw.address?.road ||
      extractCity(raw.address) ||
      buildShortTitle(raw);

    return {
      address: raw.display_name ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      shortName,
      city: extractCity(raw.address),
      postalCode: raw.address?.postcode ?? null,
      lat,
      lng,
    };
  },

  async getDrivingRoute(points: Array<{ lat: number; lng: number }>): Promise<RouteResult> {
    const env = getEnv();
    const base = env.OSM_OSRM_URL.replace(/\/+$/, '');
    const coords = points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
    const routeUrl = `${base}/route/v1/driving/${coords}?overview=full&geometries=polyline`;

    let raw: OsrmResponse;
    try {
      raw = await fetchJsonWithTimeout<OsrmResponse>(
        routeUrl,
        {
          'User-Agent': env.OSM_USER_AGENT,
          Accept: 'application/json',
        },
        env.OSM_REQUEST_TIMEOUT_MS,
      );
    } catch (err) {
      if (err && typeof err === 'object' && 'statusCode' in err) throw err;
      throw badGateway('MAP_PROVIDER_UNAVAILABLE', 'Routing service is temporarily unavailable.');
    }

    if (raw.code === 'NoRoute' || raw.code === 'NoSegment' || !raw.routes || raw.routes.length === 0) {
      throw unprocessableEntity('ROUTE_NOT_FOUND', 'No drivable route found between the selected locations.');
    }
    if (raw.code && raw.code !== 'Ok') {
      logger.warn({ code: raw.code, message: raw.message }, 'OSRM returned error code');
      throw badGateway('MAP_PROVIDER_UNAVAILABLE', 'Unable to calculate route right now.');
    }

    const first = raw.routes[0];
    if (
      !first ||
      typeof first.distance !== 'number' ||
      typeof first.duration !== 'number' ||
      typeof first.geometry !== 'string'
    ) {
      throw badGateway('MAP_PROVIDER_UNAVAILABLE', 'Incomplete route response received.');
    }

    return {
      distanceMeters: Math.round(first.distance),
      durationSeconds: Math.round(first.duration),
      polyline: first.geometry,
    };
  },
};
