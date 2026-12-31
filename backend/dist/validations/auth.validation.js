"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logoutSchema = exports.refreshTokenSchema = exports.verifyOtpSchema = exports.resendOtpSchema = exports.sendOtpSchema = void 0;
const zod_1 = require("zod");
const constants_1 = require("../constants");
exports.sendOtpSchema = zod_1.z
    .object({
    phone: zod_1.z.string().min(6).max(24).optional(),
    email: zod_1.z.string().trim().email('Enter a valid email address.').max(120).optional(),
    appType: zod_1.z.enum(constants_1.APP_TYPES),
    intent: zod_1.z.enum(['LOGIN', 'REGISTER']).default('LOGIN'),
})
    .strict()
    .refine((data) => Boolean(data.phone) !== Boolean(data.email), {
    message: 'Provide either a mobile number or an email address.',
});
exports.resendOtpSchema = zod_1.z
    .object({
    challengeId: zod_1.z.string().min(10).max(80),
    appType: zod_1.z.enum(constants_1.APP_TYPES),
})
    .strict();
exports.verifyOtpSchema = zod_1.z
    .object({
    challengeId: zod_1.z.string().min(10).max(80),
    otp: zod_1.z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
    appType: zod_1.z.enum(constants_1.APP_TYPES),
})
    .strict();
exports.refreshTokenSchema = zod_1.z
    .object({
    refreshToken: zod_1.z.string().min(16).max(512),
    appType: zod_1.z.enum(constants_1.APP_TYPES),
})
    .strict();
exports.logoutSchema = zod_1.z
    .object({
    refreshToken: zod_1.z.string().min(1).max(512),
    appType: zod_1.z.enum(constants_1.APP_TYPES).optional(),
})
    .strict();
//# sourceMappingURL=auth.validation.js.map