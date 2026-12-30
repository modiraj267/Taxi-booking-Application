import { z } from 'zod';
import { APP_TYPES } from '../constants';

export const sendOtpSchema = z
  .object({
    phone: z.string().min(6).max(24).optional(),
    email: z.string().trim().email('Enter a valid email address.').max(120).optional(),
    appType: z.enum(APP_TYPES),
    intent: z.enum(['LOGIN', 'REGISTER']).default('LOGIN'),
  })
  .strict()
  .refine((data) => Boolean(data.phone) !== Boolean(data.email), {
    message: 'Provide either a mobile number or an email address.',
  });

export const resendOtpSchema = z
  .object({
    challengeId: z.string().min(10).max(80),
    appType: z.enum(APP_TYPES),
  })
  .strict();

export const verifyOtpSchema = z
  .object({
    challengeId: z.string().min(10).max(80),
    otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
    appType: z.enum(APP_TYPES),
  })
  .strict();

export const refreshTokenSchema = z
  .object({
    refreshToken: z.string().min(16).max(512),
    appType: z.enum(APP_TYPES),
  })
  .strict();

export const logoutSchema = z
  .object({
    refreshToken: z.string().min(1).max(512),
    appType: z.enum(APP_TYPES).optional(),
  })
  .strict();
