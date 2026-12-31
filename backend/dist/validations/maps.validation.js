"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.routeBodySchema = exports.reverseGeocodeQuerySchema = exports.placeDetailsQuerySchema = exports.autocompleteQuerySchema = void 0;
const zod_1 = require("zod");
const numericCoord = (min, max, label) => zod_1.z.preprocess((val) => {
    if (typeof val === 'number')
        return val;
    if (typeof val === 'string' && val.trim() !== '')
        return Number(val);
    return Number.NaN;
}, zod_1.z
    .number({ message: `${label} must be a valid number` })
    .finite(`${label} must be finite`)
    .min(min, `${label} must be >= ${min}`)
    .max(max, `${label} must be <= ${max}`));
const optionalNumericCoord = (min, max, label) => zod_1.z.preprocess((val) => {
    if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
        return undefined;
    }
    if (typeof val === 'number')
        return val;
    if (typeof val === 'string')
        return Number(val);
    return Number.NaN;
}, zod_1.z
    .number({ message: `${label} must be a valid number` })
    .finite(`${label} must be finite`)
    .min(min, `${label} must be >= ${min}`)
    .max(max, `${label} must be <= ${max}`)
    .optional());
const bodyCoordSchema = zod_1.z.object({
    lat: zod_1.z.number().finite().min(-90).max(90),
    lng: zod_1.z.number().finite().min(-180).max(180),
});
exports.autocompleteQuerySchema = zod_1.z
    .object({
    q: zod_1.z
        .string()
        .trim()
        .min(2, 'q must be at least 2 characters')
        .max(120, 'q must be at most 120 characters'),
    lat: optionalNumericCoord(-90, 90, 'lat'),
    lng: optionalNumericCoord(-180, 180, 'lng'),
    limit: zod_1.z.preprocess((val) => {
        if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
            return 6;
        }
        if (typeof val === 'number')
            return val;
        if (typeof val === 'string')
            return Number(val);
        return Number.NaN;
    }, zod_1.z.number().int().min(1).max(10).default(6)),
})
    .superRefine((data, ctx) => {
    if ((data.lat !== undefined) !== (data.lng !== undefined)) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ['lat'],
            message: 'Both lat and lng must be provided together',
        });
    }
});
exports.placeDetailsQuerySchema = zod_1.z.object({
    placeId: zod_1.z
        .string()
        .trim()
        .regex(/^osm:(N|W|R)\d+$/i, 'placeId must be in osm:N<id>, osm:W<id>, or osm:R<id> format')
        .transform((val) => {
        const match = /^osm:([nwr])(\d+)$/i.exec(val);
        return `osm:${match[1].toUpperCase()}${match[2]}`;
    }),
});
exports.reverseGeocodeQuerySchema = zod_1.z.object({
    lat: numericCoord(-90, 90, 'lat'),
    lng: numericCoord(-180, 180, 'lng'),
});
exports.routeBodySchema = zod_1.z.object({
    origin: bodyCoordSchema,
    destination: bodyCoordSchema,
    stops: zod_1.z.array(bodyCoordSchema).max(5, 'Maximum 5 ordered stops allowed').default([]),
});
//# sourceMappingURL=maps.validation.js.map