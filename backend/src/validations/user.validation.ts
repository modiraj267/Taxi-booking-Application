import { z } from 'zod';

const controlCharRegex = /[\p{Cc}]/u;

export const completeProfileSchema = z
  .object({
    fullName: z
      .string()
      .transform((s) => s.trim().replace(/\s+/g, ' '))
      .refine((s) => s.length >= 2 && s.length <= 80, 'Full name must be 2 to 80 characters')
      .refine((s) => !controlCharRegex.test(s), 'Full name cannot contain control characters'),
    email: z
      .string()
      .trim()
      .email('Enter a valid email address')
      .max(120)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    phone: z
      .string()
      .trim()
      .min(6)
      .max(24)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    city: z
      .string()
      .transform((s) => s.trim().replace(/\s+/g, ' '))
      .refine((s) => s.length >= 2 && s.length <= 60, 'City must be 2 to 60 characters')
      .optional()
      .or(z.literal('').transform(() => undefined)),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    fullName: z
      .string()
      .transform((s) => s.trim().replace(/\s+/g, ' '))
      .refine((s) => s.length >= 2 && s.length <= 80, 'Full name must be 2 to 80 characters')
      .refine((s) => !controlCharRegex.test(s), 'Full name cannot contain control characters')
      .optional(),
    email: z
      .string()
      .trim()
      .email('Enter a valid email address')
      .max(120)
      .nullable()
      .or(z.literal('').transform(() => null))
      .optional(),
    city: z
      .string()
      .transform((s) => s.trim().replace(/\s+/g, ' '))
      .refine((s) => s.length >= 2 && s.length <= 60, 'City must be 2 to 60 characters')
      .nullable()
      .or(z.literal('').transform(() => null))
      .optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');
