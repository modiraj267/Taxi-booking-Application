import { z } from 'zod';
import { ACTION_SCOPES, ADMIN_ROLES, PERMISSIONS } from '../constants';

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

export const adminReauthSchema = z
  .object({
    password: z.string().min(1).max(200),
  })
  .strict();

export const adminChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(10, 'New password must be at least 10 characters').max(200),
  })
  .strict();

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.string().trim().max(40).optional(),
  role: z.string().trim().max(40).optional(),
  from: z.string().trim().max(40).optional(),
  to: z.string().trim().max(40).optional(),
  sortBy: z.enum(['createdAt', 'fullName', 'lastLoginAt', 'accountStatus']).default('createdAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  action: z.string().trim().max(80).optional(),
  actorId: z.string().trim().max(80).optional(),
  targetId: z.string().trim().max(80).optional(),
  appType: z.string().trim().max(20).optional(),
  eventType: z.string().trim().max(60).optional(),
  outcome: z.enum(['SUCCESS', 'FAILURE', 'ALL']).optional(),
  activeOnly: z.enum(['true', 'false']).optional(),
});

export const driverReviewSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  expectedStatus: z.enum(['PENDING_VERIFICATION', 'REJECTED']),
}).strict();

export const updateUserProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80).optional(),
    email: z.string().trim().email().max(120).nullable().or(z.literal('').transform(() => null)).optional(),
    city: z.string().trim().min(2).max(60).nullable().or(z.literal('').transform(() => null)).optional(),
    internalNote: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

export const accountBlockSchema = z
  .object({
    scope: z.enum(ACTION_SCOPES),
    reason: z.string().trim().min(3).max(500),
    internalNote: z.string().trim().max(1000).optional(),
  })
  .strict();

export const accountReasonSchema = z
  .object({
    scope: z.enum(ACTION_SCOPES),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export const accountSuspendSchema = z
  .object({
    scope: z.enum(ACTION_SCOPES),
    reason: z.string().trim().min(3).max(500),
    suspendedUntil: z.string().datetime(),
    internalNote: z.string().trim().max(1000).optional(),
  })
  .strict();

export const accountPermanentDeleteSchema = z
  .object({
    scope: z.enum(ACTION_SCOPES),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export const bulkActionSchema = z
  .object({
    userIds: z.array(z.string().trim().min(4).max(80)).min(1).max(50),
    action: z.enum(['BLOCK', 'UNBLOCK', 'SUSPEND', 'UNSUSPEND', 'SOFT_DELETE', 'RESTORE', 'REVOKE_SESSIONS']),
    scope: z.enum(ACTION_SCOPES),
    reason: z.string().trim().min(3).max(500),
    suspendedUntil: z.string().datetime().optional(),
  })
  .strict();

export const revokeUserSessionsSchema = z
  .object({
    scope: z.enum(ACTION_SCOPES).default('GLOBAL'),
    reason: z.string().trim().min(3).max(300).default('Revoked by administrator'),
  })
  .strict();

export const revokeSessionSchema = z
  .object({
    type: z.enum(['MOBILE', 'ADMIN']).default('MOBILE'),
    reason: z.string().trim().min(3).max(300).default('Revoked by administrator'),
  })
  .strict();

export const createAdminSchema = z
  .object({
    email: z.string().trim().email().max(120),
    fullName: z.string().trim().min(2).max(80),
    password: z.string().min(10, 'Password must be at least 10 characters').max(200),
    role: z.enum(ADMIN_ROLES),
    permissions: z.array(z.enum(PERMISSIONS)).optional(),
  })
  .strict();

export const updateAdminSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80).optional(),
    role: z.enum(ADMIN_ROLES).optional(),
    permissions: z.array(z.enum(PERMISSIONS)).nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

export const createRoleSchema = z
  .object({
    key: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9_]{2,31}$/, 'Role key must be uppercase letters, numbers, underscores'),
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(240).default(''),
    permissions: z.array(z.enum(PERMISSIONS)).min(1),
  })
  .strict();

export const updateRoleSchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    description: z.string().trim().max(240).optional(),
    permissions: z.array(z.enum(PERMISSIONS)).min(1).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

export const updateSettingsSchema = z
  .object({
    appDisplayName: z.string().trim().min(2).max(80).optional(),
    supportEmail: z.string().trim().email().max(120).optional(),
    supportPhone: z.string().trim().max(30).optional(),
    timezone: z.string().trim().min(2).max(60).optional(),
    dateFormat: z.string().trim().min(2).max(30).optional(),
    retentionDays: z.coerce.number().int().min(7).max(3650).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one setting to update');
