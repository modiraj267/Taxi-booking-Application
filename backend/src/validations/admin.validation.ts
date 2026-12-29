import { z } from 'zod';

export const adminLoginSchema = z
  .object({
    email: z.string().trim().email().max(120),
    password: z.string().min(1).max(200),
  })
  .strict();

export const adminRefreshSchema = z
  .object({
    refreshToken: z.string().min(16).max(512).optional(),
  })
  .strict();

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.string().trim().max(40).optional(),
});
