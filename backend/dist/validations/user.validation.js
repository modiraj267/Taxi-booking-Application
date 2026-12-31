"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateProfileSchema = exports.completeProfileSchema = void 0;
const zod_1 = require("zod");
const controlCharRegex = /[\p{Cc}]/u;
exports.completeProfileSchema = zod_1.z
    .object({
    fullName: zod_1.z
        .string()
        .transform((s) => s.trim().replace(/\s+/g, ' '))
        .refine((s) => s.length >= 2 && s.length <= 80, 'Full name must be 2 to 80 characters')
        .refine((s) => !controlCharRegex.test(s), 'Full name cannot contain control characters'),
    email: zod_1.z
        .string()
        .trim()
        .email('Enter a valid email address')
        .max(120)
        .optional()
        .or(zod_1.z.literal('').transform(() => undefined)),
    phone: zod_1.z
        .string()
        .trim()
        .min(6)
        .max(24)
        .optional()
        .or(zod_1.z.literal('').transform(() => undefined)),
    city: zod_1.z
        .string()
        .transform((s) => s.trim().replace(/\s+/g, ' '))
        .refine((s) => s.length >= 2 && s.length <= 60, 'City must be 2 to 60 characters')
        .optional()
        .or(zod_1.z.literal('').transform(() => undefined)),
})
    .strict();
exports.updateProfileSchema = zod_1.z
    .object({
    fullName: zod_1.z
        .string()
        .transform((s) => s.trim().replace(/\s+/g, ' '))
        .refine((s) => s.length >= 2 && s.length <= 80, 'Full name must be 2 to 80 characters')
        .refine((s) => !controlCharRegex.test(s), 'Full name cannot contain control characters')
        .optional(),
    email: zod_1.z
        .string()
        .trim()
        .email('Enter a valid email address')
        .max(120)
        .nullable()
        .or(zod_1.z.literal('').transform(() => null))
        .optional(),
    city: zod_1.z
        .string()
        .transform((s) => s.trim().replace(/\s+/g, ' '))
        .refine((s) => s.length >= 2 && s.length <= 60, 'City must be 2 to 60 characters')
        .nullable()
        .or(zod_1.z.literal('').transform(() => null))
        .optional(),
})
    .strict()
    .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');
//# sourceMappingURL=user.validation.js.map