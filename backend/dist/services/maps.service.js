"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapsService = exports.MAPS_CACHE_TTL = void 0;
const node_crypto_1 = __importDefault(require("node:crypto"));
const logger_1 = require("../config/logger");
const redis_1 = require("../config/redis");
const maps_providers_1 = require("./maps.providers");
exports.MAPS_CACHE_TTL = {
    AUTOCOMPLETE: 300,
    PLACE_DETAILS: 86400,
    REVERSE_GEOCODE: 3600,
    ROUTE: 300,
};
function buildCacheKey(namespace, rawKey) {
    const digest = node_crypto_1.default.createHash('sha256').update(rawKey).digest('hex');
    return `${(0, redis_1.getRedisPrefix)()}maps:${namespace}:${digest}`;
}
async function getCachedJson(key) {
    try {
        const redis = await (0, redis_1.getConnectedRedis)();
        const raw = await redis.get(key);
        if (!raw)
            return null;
        return JSON.parse(raw);
    }
    catch (err) {
        logger_1.logger.warn({ key, err: err instanceof Error ? err.message : String(err) }, 'Maps cache read bypassed after Redis failure');
        return null;
    }
}
async function setCachedJson(key, value, ttlSeconds) {
    try {
        const redis = await (0, redis_1.getConnectedRedis)();
        await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    }
    catch (err) {
        logger_1.logger.warn({ key, err: err instanceof Error ? err.message : String(err) }, 'Maps cache write bypassed after Redis failure');
    }
}
function formatCoordKey(c, decimals = 5) {
    return `${c.lat.toFixed(decimals)},${c.lng.toFixed(decimals)}`;
}
exports.mapsService = {
    async autocomplete(query) {
        const biasKey = query.lat !== undefined && query.lng !== undefined
            ? `${query.lat.toFixed(4)},${query.lng.toFixed(4)}`
            : 'none';
        const cacheKey = buildCacheKey('autocomplete', `${query.q.toLowerCase()}|${biasKey}|${query.limit}`);
        const cached = await getCachedJson(cacheKey);
        if (cached)
            return cached;
        const items = await maps_providers_1.mapsProviders.autocomplete(query);
        const result = { items };
        await setCachedJson(cacheKey, result, exports.MAPS_CACHE_TTL.AUTOCOMPLETE);
        return result;
    },
    async placeDetails(placeId) {
        const cacheKey = buildCacheKey('place-details', placeId);
        const cached = await getCachedJson(cacheKey);
        if (cached)
            return cached;
        const result = await maps_providers_1.mapsProviders.placeDetails(placeId);
        await setCachedJson(cacheKey, result, exports.MAPS_CACHE_TTL.PLACE_DETAILS);
        return result;
    },
    async reverseGeocode(query) {
        const cacheKey = buildCacheKey('reverse-geocode-v2', formatCoordKey(query, 5));
        const cached = await getCachedJson(cacheKey);
        if (cached) {
            // Preserve exact original selected coordinates even on rounded-coord cache hits.
            return { ...cached, lat: query.lat, lng: query.lng };
        }
        const result = await maps_providers_1.mapsProviders.reverseGeocode(query.lat, query.lng);
        await setCachedJson(cacheKey, result, exports.MAPS_CACHE_TTL.REVERSE_GEOCODE);
        return { ...result, lat: query.lat, lng: query.lng };
    },
    async route(body) {
        const pointsKey = [body.origin, ...body.stops, body.destination]
            .map((p) => formatCoordKey(p, 5))
            .join(';');
        const cacheKey = buildCacheKey('route', pointsKey);
        const cached = await getCachedJson(cacheKey);
        if (cached)
            return cached;
        const result = await maps_providers_1.mapsProviders.route(body.origin, body.destination, body.stops);
        await setCachedJson(cacheKey, result, exports.MAPS_CACHE_TTL.ROUTE);
        return result;
    },
};
//# sourceMappingURL=maps.service.js.map