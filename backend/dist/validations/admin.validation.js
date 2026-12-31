"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateSettingsSchema = exports.updateRoleSchema = exports.createRoleSchema = exports.updateAdminSchema = exports.createAdminSchema = exports.revokeSessionSchema = exports.revokeUserSessionsSchema = exports.bulkActionSchema = exports.accountPermanentDeleteSchema = exports.accountSuspendSchema = exports.accountReasonSchema = exports.accountBlockSchema = exports.updateUserProfileSchema = exports.listQuerySchema = exports.adminChangePasswordSchema = exports.adminReauthSchema = exports.adminRefreshSchema = exports.adminLoginSchema = void 0;
const zod_1 = require("zod");
const constants_1 = require("../constants");
exports.adminLoginSchema = zod_1.z
    .object({
    email: zod_1.z.string().trim().email().max(120),
    password: zod_1.z.string().min(1).max(200),
})
    .strict();
exports.adminRefreshSchema = zod_1.z
    .object({
    refreshToken: zod_1.z.string().min(16).max(512).optional(),
})
    .strict();
exports.adminReauthSchema = zod_1.z
    .object({
    password: zod_1.z.string().min(1).max(200),
})
    .strict();
exports.adminChangePasswordSchema = zod_1.z
    .object({
    currentPassword: zod_1.z.string().min(1).max(200),
    newPassword: zod_1.z.string().min(10, 'New password must be at least 10 characters').max(200),
})
    .strict();
exports.listQuerySchema = zod_1.z.object({
    page: zod_1.z.coerce.number().int().min(1).default(1),
    pageSize: zod_1.z.coerce.number().int().min(1).max(100).default(20),
    search: zod_1.z.string().trim().max(100).optional(),
    status: zod_1.z.string().trim().max(40).optional(),
    role: zod_1.z.string().trim().max(40).optional(),
    from: zod_1.z.string().trim().max(40).optional(),
    to: zod_1.z.string().trim().max(40).optional(),
    sortBy: zod_1.z.enum(['createdAt', 'fullName', 'lastLoginAt', 'accountStatus']).default('createdAt'),
    sortDir: zod_1.z.enum(['asc', 'desc']).default('desc'),
    action: zod_1.z.string().trim().max(80).optional(),
    actorId: zod_1.z.string().trim().max(80).optional(),
    targetId: zod_1.z.string().trim().max(80).optional(),
    appType: zod_1.z.string().trim().max(20).optional(),
    eventType: zod_1.z.string().trim().max(60).optional(),
    outcome: zod_1.z.enum(['SUCCESS', 'FAILURE', 'ALL']).optional(),
    activeOnly: zod_1.z.enum(['true', 'false']).optional(),
});
exports.updateUserProfileSchema = zod_1.z
    .object({
    fullName: zod_1.z.string().trim().min(2).max(80).optional(),
    email: zod_1.z.string().trim().email().max(120).nullable().or(zod_1.z.literal('').transform(() => null)).optional(),
    city: zod_1.z.string().trim().min(2).max(60).nullable().or(zod_1.z.literal('').transform(() => null)).optional(),
    internalNote: zod_1.z.string().trim().max(1000).nullable().optional(),
})
    .strict()
    .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');
exports.accountBlockSchema = zod_1.z
    .object({
    scope: zod_1.z.enum(constants_1.ACTION_SCOPES),
    reason: zod_1.z.string().trim().min(3).max(500),
    internalNote: zod_1.z.string().trim().max(1000).optional(),
})
    .strict();
exports.accountReasonSchema = zod_1.z
    .object({
    scope: zod_1.z.enum(constants_1.ACTION_SCOPES),
    reason: zod_1.z.string().trim().min(3).max(500),
})
    .strict();
exports.accountSuspendSchema = zod_1.z
    .object({
    scope: zod_1.z.enum(constants_1.ACTION_SCOPES),
    reason: zod_1.z.string().trim().min(3).max(500),
    suspendedUntil: zod_1.z.string().datetime(),
    internalNote: zod_1.z.string().trim().max(1000).optional(),
})
    .strict();
exports.accountPermanentDeleteSchema = zod_1.z
    .object({
    scope: zod_1.z.enum(constants_1.ACTION_SCOPES),
    reason: zod_1.z.string().trim().min(5).max(500),
    confirmationText: zod_1.z.string().trim().min(5).max(80),
})
    .strict();
exports.bulkActionSchema = zod_1.z
    .object({
    userIds: zod_1.z.array(zod_1.z.string().trim().min(4).max(80)).min(1).max(50),
    action: zod_1.z.enum(['BLOCK', 'UNBLOCK', 'SUSPEND', 'UNSUSPEND', 'SOFT_DELETE', 'RESTORE', 'REVOKE_SESSIONS']),
    scope: zod_1.z.enum(constants_1.ACTION_SCOPES),
    reason: zod_1.z.string().trim().min(3).max(500),
    suspendedUntil: zod_1.z.string().datetime().optional(),
})
    .strict();
exports.revokeUserSessionsSchema = zod_1.z
    .object({
    scope: zod_1.z.enum(constants_1.ACTION_SCOPES).default('GLOBAL'),
    reason: zod_1.z.string().trim().min(3).max(300).default('Revoked by administrator'),
})
    .strict();
exports.revokeSessionSchema = zod_1.z
    .object({
    type: zod_1.z.enum(['MOBILE', 'ADMIN']).default('MOBILE'),
    reason: zod_1.z.string().trim().min(3).max(300).default('Revoked by administrator'),
})
    .strict();
exports.createAdminSchema = zod_1.z
    .object({
    email: zod_1.z.string().trim().email().max(120),
    fullName: zod_1.z.string().trim().min(2).max(80),
    password: zod_1.z.string().min(10, 'Password must be at least 10 characters').max(200),
    role: zod_1.z.enum(constants_1.ADMIN_ROLES),
    permissions: zod_1.z.array(zod_1.z.enum(constants_1.PERMISSIONS)).optional(),
})
    .strict();
exports.updateAdminSchema = zod_1.z
    .object({
    fullName: zod_1.z.string().trim().min(2).max(80).optional(),
    role: zod_1.z.enum(constants_1.ADMIN_ROLES).optional(),
    permissions: zod_1.z.array(zod_1.z.enum(constants_1.PERMISSIONS)).nullable().optional(),
})
    .strict()
    .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');
exports.createRoleSchema = zod_1.z
    .object({
    key: zod_1.z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9_]{2,31}$/, 'Role key must be uppercase letters, numbers, underscores'),
    name: zod_1.z.string().trim().min(2).max(60),
    description: zod_1.z.string().trim().max(240).default(''),
    permissions: zod_1.z.array(zod_1.z.enum(constants_1.PERMISSIONS)).min(1),
})
    .strict();
exports.updateRoleSchema = zod_1.z
    .object({
    name: zod_1.z.string().trim().min(2).max(60).optional(),
    description: zod_1.z.string().trim().max(240).optional(),
    permissions: zod_1.z.array(zod_1.z.enum(constants_1.PERMISSIONS)).min(1).optional(),
})
    .strict()
    .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');
exports.updateSettingsSchema = zod_1.z
    .object({
    appDisplayName: zod_1.z.string().trim().min(2).max(80).optional(),
    supportEmail: zod_1.z.string().trim().email().max(120).optional(),
    supportPhone: zod_1.z.string().trim().max(30).optional(),
    timezone: zod_1.z.string().trim().min(2).max(60).optional(),
    dateFormat: zod_1.z.string().trim().min(2).max(30).optional(),
    retentionDays: zod_1.z.coerce.number().int().min(7).max(3650).optional(),
})
    .strict()
    .refine((v) => Object.keys(v).length > 0, 'Provide at least one setting to update');
//# sourceMappingURL=admin.validation.js.map