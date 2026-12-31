import { z } from 'zod';

const numericCoord = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (typeof val === 'number') return val;
      if (typeof val === 'string' && val.trim() !== '') return Number(val);
      return Number.NaN;
    },
    z
      .number({ message: `${label} must be a valid number` })
      .finite(`${label} must be finite`)
      .min(min, `${label} must be >= ${min}`)
      .max(max, `${label} must be <= ${max}`),
  );

const optionalNumericCoord = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
        return undefined;
      }
      if (typeof val === 'number') return val;
      if (typeof val === 'string') return Number(val);
      return Number.NaN;
    },
    z
      .number({ message: `${label} must be a valid number` })
      .finite(`${label} must be finite`)
      .min(min, `${label} must be >= ${min}`)
      .max(max, `${label} must be <= ${max}`)
      .optional(),
  );

const bodyCoordSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

export const autocompleteQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(2, 'q must be at least 2 characters')
      .max(120, 'q must be at most 120 characters'),
    lat: optionalNumericCoord(-90, 90, 'lat'),
    lng: optionalNumericCoord(-180, 180, 'lng'),
    limit: z.preprocess(
      (val) => {
        if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
          return 6;
        }
        if (typeof val === 'number') return val;
        if (typeof val === 'string') return Number(val);
        return Number.NaN;
      },
      z.number().int().min(1).max(10).default(6),
    ),
  })
  .superRefine((data, ctx) => {
    if ((data.lat !== undefined) !== (data.lng !== undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['lat'],
        message: 'Both lat and lng must be provided together',
      });
    }
  });

export const placeDetailsQuerySchema = z.object({
  placeId: z
    .string()
    .trim()
    .regex(/^osm:(N|W|R)\d+$/i, 'placeId must be in osm:N<id>, osm:W<id>, or osm:R<id> format')
    .transform((val) => {
      const match = /^osm:([nwr])(\d+)$/i.exec(val)!;
      return `osm:${match[1]!.toUpperCase()}${match[2]!}`;
    }),
});

export const reverseGeocodeQuerySchema = z.object({
  lat: numericCoord(-90, 90, 'lat'),
  lng: numericCoord(-180, 180, 'lng'),
});

export const routeBodySchema = z.object({
  origin: bodyCoordSchema,
  destination: bodyCoordSchema,
  stops: z.array(bodyCoordSchema).max(5, 'Maximum 5 ordered stops allowed').default([]),
});

export type AutocompleteQueryInput = z.infer<typeof autocompleteQuerySchema>;
export type PlaceDetailsQueryInput = z.infer<typeof placeDetailsQuerySchema>;
export type ReverseGeocodeQueryInput = z.infer<typeof reverseGeocodeQuerySchema>;
export type RouteBodyInput = z.infer<typeof routeBodySchema>;
export type CoordinateInput = z.infer<typeof bodyCoordSchema>;
