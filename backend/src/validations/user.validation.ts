import { z } from 'zod';

const controlCharRegex = /[\p{Cc}]/u;
const promoCodeRegex = /^[A-Za-z0-9_-]{2,32}$/;

const cleanPart = (max: number, label: string) =>
  z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, ' '))
    .refine((s) => s.length >= 1 && s.length <= max, `${label} must be 1 to ${max} characters`)
    .refine((s) => !controlCharRegex.test(s), `${label} cannot contain control characters`);

export const completeProfileSchema = z
  .object({
    fullName: z
      .string()
      .transform((s) => s.trim().replace(/\s+/g, ' '))
      .refine((s) => s.length >= 2 && s.length <= 80, 'Full name must be 2 to 80 characters')
      .refine((s) => !controlCharRegex.test(s), 'Full name cannot contain control characters')
      .optional()
      .or(z.literal('').transform(() => undefined)),
    firstName: cleanPart(40, 'First name').optional().or(z.literal('').transform(() => undefined)),
    lastName: cleanPart(40, 'Last name').optional().or(z.literal('').transform(() => undefined)),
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
    promoCode: z
      .string()
      .trim()
      .transform((s) => s.toUpperCase())
      .refine((s) => promoCodeRegex.test(s), 'Promo code must be 2 to 32 letters or numbers')
      .optional()
      .or(z.literal('').transform(() => undefined)),
  })
  .strict()
  .refine(
    (data) => {
      const combined = data.fullName ?? [data.firstName, data.lastName].filter(Boolean).join(' ').trim();
      return combined.length >= 2 && combined.length <= 80;
    },
    { message: 'Please provide your first and last name (at least 2 characters total).' },
  );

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
