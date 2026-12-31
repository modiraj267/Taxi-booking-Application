import { z } from 'zod';
import { NEARBY_VEHICLE_FILTERS, VEHICLE_CATEGORIES } from '../constants';

const finiteCoord = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (typeof val === 'string' && val.trim() !== '') return Number(val);
      return val;
    },
    z
      .number({ invalid_type_error: `${label} must be a number` })
      .finite(`${label} must be finite`)
      .min(min, `${label} must be >= ${min}`)
      .max(max, `${label} must be <= ${max}`),
  );

const optionalCoord = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (val === undefined || val === null || val === '') return undefined;
      if (typeof val === 'string') return Number(val);
      return val;
    },
    z
      .number({ invalid_type_error: `${label} must be a number` })
      .finite(`${label} must be finite`)
      .min(min, `${label} must be >= ${min}`)
      .max(max, `${label} must be <= ${max}`)
      .optional(),
  );

export const latSchema = finiteCoord(-90, 90, 'lat');
export const lngSchema = finiteCoord(-180, 180, 'lng');

export const coordPointSchema = z
  .object({
    lat: latSchema,
    lng: lngSchema,
  })
  .strict();

export const osmPlaceIdSchema = z
  .string()
  .trim()
  .regex(/^osm:[NWR]\d+$/i, 'placeId must be in format osm:N123, osm:W123, or osm:R123')
  .transform((v) => `osm:${v.slice(4, 5).toUpperCase()}${v.slice(5)}`);

export const autocompleteQuerySchema = z
  .object({
    q: z.string().trim().min(2, 'Search query must be at least 2 characters').max(120, 'Search query is too long'),
    lat: optionalCoord(-90, 90, 'lat'),
    lng: optionalCoord(-180, 180, 'lng'),
    limit: z.preprocess(
      (val) => {
        if (val === undefined || val === null || val === '') return 6;
        return Number(val);
      },
      z.number().int().min(1).max(10),
    ),
  })
  .strict();

export const placeDetailsQuerySchema = z
  .object({
    placeId: osmPlaceIdSchema,
  })
  .strict();

export const reverseGeocodeQuerySchema = z
  .object({
    lat: latSchema,
    lng: lngSchema,
  })
  .strict();

export const routeBodySchema = z
  .object({
    origin: coordPointSchema,
    destination: coordPointSchema,
    stops: z.array(coordPointSchema).max(5, 'Maximum 5 stops allowed').optional().default([]),
  })
  .strict();

export const nearbyDriversQuerySchema = z
  .object({
    lat: latSchema,
    lng: lngSchema,
    radiusMeters: z.preprocess(
      (val) => {
        if (val === undefined || val === null || val === '') return 3000;
        return Number(val);
      },
      z.number().finite().min(100).max(50000),
    ),
    category: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() !== '' ? val.trim().toUpperCase() : 'ALL'),
      z.enum(NEARBY_VEHICLE_FILTERS),
    ),
  })
  .strict();

export const driverLocationBodySchema = z
  .object({
    lat: latSchema,
    lng: lngSchema,
    heading: z.number().finite().min(0).max(360).optional().default(0),
    speedKmh: z.number().finite().min(0).max(250).optional().default(0),
    accuracy: z.number().finite().min(0).max(5000).optional().default(0),
    category: z.enum(VEHICLE_CATEGORIES).optional().default('MINI'),
    rideId: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export type AutocompleteQuery = z.infer<typeof autocompleteQuerySchema>;
export type PlaceDetailsQuery = z.infer<typeof placeDetailsQuerySchema>;
export type ReverseGeocodeQuery = z.infer<typeof reverseGeocodeQuerySchema>;
export type RouteBody = z.infer<typeof routeBodySchema>;
export type NearbyDriversQuery = z.infer<typeof nearbyDriversQuerySchema>;
export type DriverLocationBody = z.infer<typeof driverLocationBodySchema>;
