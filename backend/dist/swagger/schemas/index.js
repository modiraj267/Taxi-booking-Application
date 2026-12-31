"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.swaggerSchemas = void 0;
exports.swaggerSchemas = {
    ApiError: {
        type: 'object',
        properties: {
            code: { type: 'string', example: 'VALIDATION_ERROR' },
            message: { type: 'string', example: 'Validation failed' },
            statusCode: { type: 'integer', example: 400 },
            retryAfterSeconds: { type: 'integer', nullable: true },
            requestId: { type: 'string', format: 'uuid' },
            timestamp: { type: 'string', format: 'date-time' },
            path: { type: 'string', example: '/api/v1/auth/send-otp' },
        },
    },
    AuthUser: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            fullName: { type: 'string', nullable: true, example: 'Aarav Patel' },
            maskedPhone: { type: 'string', example: '+91 ••• ••• 0001' },
            email: { type: 'string', nullable: true, example: 'aarav@example.com' },
            isProfileComplete: { type: 'boolean', example: true },
            accountStatus: { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'BLOCKED'] },
            roles: { type: 'array', items: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] } },
            appType: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] },
            driverStatus: { type: 'string', enum: ['PENDING_VERIFICATION', 'VERIFIED', 'SUSPENDED'], nullable: true },
            isDriverVerified: { type: 'boolean', nullable: true },
            city: { type: 'string', nullable: true, example: 'Ahmedabad' },
            createdAt: { type: 'string', format: 'date-time' },
        },
    },
    OtpChallengeResponse: {
        type: 'object',
        properties: {
            challengeId: { type: 'string', format: 'uuid' },
            appType: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] },
            channel: { type: 'string', enum: ['PHONE', 'EMAIL'] },
            maskedPhone: { type: 'string', example: '+91 ••• ••• 0001' },
            maskedEmail: { type: 'string', example: 'dr***@example.com', nullable: true },
            deliveryMode: { type: 'string', enum: ['CONSOLE', 'SMS', 'EMAIL'] },
            expiresAt: { type: 'string', format: 'date-time' },
            resendAvailableAt: { type: 'string', format: 'date-time' },
            serverTime: { type: 'string', format: 'date-time' },
        },
    },
    AuthSessionResponse: {
        type: 'object',
        properties: {
            accessToken: { type: 'string', example: '<jwt-access-token>' },
            refreshToken: { type: 'string', example: '<opaque-refresh-token>' },
            expiresIn: { type: 'integer', example: 900 },
            user: { $ref: '#/components/schemas/AuthUser' },
        },
    },
    AdminUser: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            fullName: { type: 'string' },
            role: { type: 'string', enum: ['SUPER_ADMIN', 'ADMIN', 'READ_ONLY'] },
        },
    },
};
//# sourceMappingURL=index.js.map