"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = void 0;
exports.buildAuthUserDto = buildAuthUserDto;
const node_crypto_1 = __importDefault(require("node:crypto"));
const libphonenumber_js_1 = require("libphonenumber-js");
const env_1 = require("../config/env");
const models_1 = require("../models");
const crypto_1 = require("../utils/crypto");
const errors_1 = require("../utils/errors");
const formatters_1 = require("../utils/formatters");
const audit_service_1 = require("./audit.service");
const lifecycle_service_1 = require("./lifecycle.service");
const otp_service_1 = require("./otp.service");
const token_service_1 = require("./token.service");
function normalizePhone(raw) {
    const parsed = (0, libphonenumber_js_1.parsePhoneNumberFromString)(raw.trim());
    if (!parsed || !parsed.isValid()) {
        throw (0, errors_1.badRequest)('INVALID_PHONE', 'Enter a valid mobile number including country code.');
    }
    return parsed.format('E.164');
}
function normalizeEmail(raw) {
    const email = raw.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw (0, errors_1.badRequest)('VALIDATION_ERROR', 'Enter a valid email address.');
    }
    return email;
}
async function buildAuthUserDto(userId, appType) {
    const user = await models_1.UserModel.findOne({ publicId: userId }).lean();
    if (!user)
        throw (0, errors_1.unauthorized)('ACCOUNT_NOT_FOUND', 'Account not found.');
    if (appType === 'DRIVER') {
        const drv = await models_1.DriverModel.findOne({ userId }).lean();
        return {
            id: user.publicId,
            fullName: drv?.fullName ?? user.fullName,
            maskedPhone: (0, formatters_1.maskPhoneNumber)(user.phoneE164),
            email: drv?.email ?? user.email,
            isProfileComplete: Boolean(drv?.isProfileComplete),
            accountStatus: drv?.accountStatus && drv.accountStatus !== 'ACTIVE' ? drv.accountStatus : user.accountStatus,
            roles: [...user.roles],
            appType: 'DRIVER',
            driverStatus: drv?.verificationStatus ?? 'PENDING_VERIFICATION',
            isDriverVerified: Boolean(drv?.isVerified),
            city: drv?.city ?? null,
            createdAt: user.createdAt.toISOString(),
        };
    }
    const cust = await models_1.CustomerModel.findOne({ userId }).lean();
    return {
        id: user.publicId,
        fullName: cust?.fullName ?? user.fullName,
        maskedPhone: (0, formatters_1.maskPhoneNumber)(user.phoneE164),
        email: cust?.email ?? user.email,
        isProfileComplete: Boolean(cust?.isProfileComplete),
        accountStatus: cust?.accountStatus && cust.accountStatus !== 'ACTIVE' ? cust.accountStatus : user.accountStatus,
        roles: [...user.roles],
        appType: 'CUSTOMER',
        createdAt: user.createdAt.toISOString(),
    };
}
exports.authService = {
    async sendOtp(input) {
        let channel;
        let identifier;
        if (input.email) {
            channel = 'EMAIL';
            identifier = normalizeEmail(input.email);
        }
        else {
            channel = 'PHONE';
            identifier = normalizePhone(input.phone ?? '');
        }
        const res = await otp_service_1.otpService.issueChallenge({
            channel,
            identifier,
            appType: input.appType,
            intent: input.intent,
            clientIp: input.clientIp,
        });
        void (0, audit_service_1.recordAuthEvent)({
            eventType: 'OTP_REQUESTED',
            appType: input.appType,
            maskedPhone: res.maskedEmail ?? res.maskedPhone,
            outcome: 'SUCCESS',
            ipAddress: input.clientIp,
        });
        return res;
    },
    async resendOtp(input) {
        const existing = await otp_service_1.otpService.getChallenge(input.challengeId);
        if (!existing)
            throw (0, errors_1.gone)('OTP_EXPIRED', 'Challenge expired. Enter your login details again.');
        if (existing.appType !== input.appType) {
            throw (0, errors_1.forbidden)('APP_MISMATCH', 'This challenge belongs to a different application.');
        }
        const res = await otp_service_1.otpService.issueChallenge({
            channel: existing.channel,
            identifier: existing.identifier,
            appType: input.appType,
            intent: existing.intent,
            clientIp: input.clientIp,
        });
        void (0, audit_service_1.recordAuthEvent)({
            eventType: 'OTP_RESENT',
            appType: input.appType,
            maskedPhone: res.maskedEmail ?? res.maskedPhone,
            outcome: 'SUCCESS',
            ipAddress: input.clientIp,
        });
        return res;
    },
    async verifyOtp(input) {
        let channel;
        let identifier;
        try {
            const res = await otp_service_1.otpService.verifyAndConsume(input.challengeId, input.otp, input.appType);
            channel = res.channel;
            identifier = res.identifier;
        }
        catch (err) {
            void (0, audit_service_1.recordAuthEvent)({
                eventType: 'OTP_VERIFY_FAILED',
                appType: input.appType,
                outcome: 'FAILURE',
                reason: err instanceof Error ? err.message : 'OTP verification failed',
                requestId: input.requestId,
            });
            throw err;
        }
        const now = new Date();
        const maskedTarget = channel === 'EMAIL' ? (0, formatters_1.maskEmailAddress)(identifier) : (0, formatters_1.maskPhoneNumber)(identifier);
        const lookupFilter = channel === 'EMAIL' ? { email: identifier } : { phoneE164: identifier };
        const existingBefore = await models_1.UserModel.findOne(lookupFilter)
            .select('publicId roles accountStatus')
            .lean();
        // Never reactivate a blocked, suspended, or deleted account via OTP verification!
        if (existingBefore) {
            const access = await (0, lifecycle_service_1.evaluateEffectiveAccess)(existingBefore.publicId, input.appType);
            if (!access.allowed) {
                void (0, audit_service_1.recordAuthEvent)({
                    eventType: 'AUTH_FAILED',
                    appType: input.appType,
                    userId: existingBefore.publicId,
                    maskedPhone: maskedTarget,
                    outcome: 'FAILURE',
                    reason: access.code ?? 'ACCOUNT_RESTRICTED',
                    requestId: input.requestId,
                });
                throw (0, errors_1.forbidden)(access.code ?? 'ACCOUNT_RESTRICTED', access.message ?? 'This account is restricted.');
            }
        }
        const isNewEnrollment = !existingBefore || !existingBefore.roles.includes(input.appType);
        const updateSet = channel === 'EMAIL'
            ? { email: identifier, lastLoginAt: now, lastActivityAt: now }
            : { phoneVerifiedAt: now, lastLoginAt: now, lastActivityAt: now };
        const user = await models_1.UserModel.findOneAndUpdate(lookupFilter, {
            $set: updateSet,
            $addToSet: { roles: input.appType },
            $setOnInsert: {
                publicId: node_crypto_1.default.randomUUID(),
                accountStatus: 'ACTIVE',
                isProfileComplete: false,
            },
        }, { upsert: true, new: true });
        if (input.appType === 'CUSTOMER') {
            await models_1.CustomerModel.updateOne({ userId: user.publicId }, {
                ...(channel === 'EMAIL' ? { $set: { email: identifier } } : {}),
                $setOnInsert: {
                    userId: user.publicId,
                    fullName: user.fullName,
                    ...(channel === 'PHONE' ? { email: user.email } : {}),
                    isProfileComplete: false,
                    accountStatus: 'ACTIVE',
                },
            }, { upsert: true });
        }
        else {
            await models_1.DriverModel.updateOne({ userId: user.publicId }, {
                ...(channel === 'EMAIL' ? { $set: { email: identifier } } : {}),
                $setOnInsert: {
                    userId: user.publicId,
                    fullName: user.fullName,
                    ...(channel === 'PHONE' ? { email: user.email } : {}),
                    isProfileComplete: false,
                    accountStatus: 'ACTIVE',
                    verificationStatus: 'PENDING_VERIFICATION',
                    isVerified: false,
                    isOperational: false,
                },
            }, { upsert: true });
        }
        const sessionId = node_crypto_1.default.randomUUID();
        const familyId = node_crypto_1.default.randomUUID();
        const refreshToken = (0, crypto_1.generateOpaqueToken)(32);
        const expiresAt = new Date(Date.now() + (0, env_1.getEnv)().AUTH_REFRESH_TTL_SECONDS * 1000);
        await models_1.SessionModel.create({
            publicId: sessionId,
            userId: user.publicId,
            appType: input.appType,
            familyId,
            refreshTokenHash: (0, crypto_1.sha256Hex)(refreshToken),
            expiresAt,
            lastActiveAt: now,
        });
        await Promise.all([
            (0, audit_service_1.recordAudit)({
                actorType: 'USER',
                actorId: user.publicId,
                action: isNewEnrollment ? 'USER_ENROLLED' : 'USER_LOGIN',
                targetType: 'auth_session',
                targetId: sessionId,
                appType: input.appType,
                requestId: input.requestId,
            }),
            (0, audit_service_1.recordAuthEvent)({
                eventType: 'OTP_VERIFY_SUCCEEDED',
                appType: input.appType,
                userId: user.publicId,
                maskedPhone: maskedTarget,
                outcome: 'SUCCESS',
                requestId: input.requestId,
            }),
            (0, audit_service_1.recordAuthEvent)({
                eventType: 'SESSION_CREATED',
                appType: input.appType,
                userId: user.publicId,
                maskedPhone: maskedTarget,
                outcome: 'SUCCESS',
                requestId: input.requestId,
            }),
        ]);
        const userDto = await buildAuthUserDto(user.publicId, input.appType);
        return {
            accessToken: token_service_1.tokenService.signAccessToken(user.publicId, sessionId, input.appType),
            refreshToken,
            expiresIn: token_service_1.tokenService.getAccessTtlSeconds(),
            user: userDto,
        };
    },
    async refresh(input) {
        const submittedHash = (0, crypto_1.sha256Hex)(input.refreshToken.trim());
        const replayedFamily = await otp_service_1.otpService.getConsumedRefreshTokenFamily(submittedHash);
        if (replayedFamily) {
            await models_1.SessionModel.updateMany({ familyId: replayedFamily, revokedAt: null }, { $set: { revokedAt: new Date(), revokeReason: 'TOKEN_REUSE_DETECTED' } });
            throw (0, errors_1.unauthorized)('TOKEN_REUSE_DETECTED', 'Session revoked due to refresh token reuse.');
        }
        const session = await models_1.SessionModel.findOne({ refreshTokenHash: submittedHash }).select('+refreshTokenHash publicId userId appType familyId expiresAt revokedAt');
        if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
            throw (0, errors_1.unauthorized)('SESSION_REVOKED', 'Session expired or revoked. Please sign in again.');
        }
        if (session.appType !== input.appType) {
            throw (0, errors_1.forbidden)('APP_MISMATCH', 'Refresh token cannot be used across different applications.');
        }
        const user = await models_1.UserModel.findOne({ publicId: session.userId })
            .select('roles')
            .lean();
        if (!user || !user.roles.includes(session.appType)) {
            throw (0, errors_1.forbidden)('ACCOUNT_RESTRICTED', 'Account is restricted or not authorized.');
        }
        const access = await (0, lifecycle_service_1.evaluateEffectiveAccess)(session.userId, session.appType);
        if (!access.allowed) {
            throw (0, errors_1.forbidden)(access.code ?? 'ACCOUNT_RESTRICTED', access.message ?? 'This account is restricted.');
        }
        const nextToken = (0, crypto_1.generateOpaqueToken)(32);
        const nextHash = (0, crypto_1.sha256Hex)(nextToken);
        const remainingSec = Math.max(60, Math.floor((session.expiresAt.getTime() - Date.now()) / 1000));
        await otp_service_1.otpService.markRefreshTokenConsumed(submittedHash, session.familyId, remainingSec);
        session.refreshTokenHash = nextHash;
        session.rotatedAt = new Date();
        session.lastActiveAt = new Date();
        await session.save();
        void (0, audit_service_1.recordAuthEvent)({
            eventType: 'SESSION_REFRESHED',
            appType: session.appType,
            userId: session.userId,
            outcome: 'SUCCESS',
        });
        return {
            accessToken: token_service_1.tokenService.signAccessToken(session.userId, session.publicId, session.appType),
            refreshToken: nextToken,
            expiresIn: token_service_1.tokenService.getAccessTtlSeconds(),
        };
    },
    async logout(refreshToken, appType, requestId) {
        if (!refreshToken || refreshToken.trim().length < 16)
            return;
        const hash = (0, crypto_1.sha256Hex)(refreshToken.trim());
        const filter = { refreshTokenHash: hash, revokedAt: null };
        if (appType)
            filter.appType = appType;
        const revoked = await models_1.SessionModel.findOneAndUpdate(filter, { $set: { revokedAt: new Date(), revokeReason: 'USER_LOGOUT' } }, { new: true }).lean();
        if (revoked) {
            await (0, audit_service_1.recordAudit)({
                actorType: 'USER',
                actorId: revoked.userId,
                action: 'USER_LOGOUT',
                targetType: 'auth_session',
                targetId: revoked.publicId,
                appType: revoked.appType,
                requestId,
            });
        }
    },
    async getMe(userId, appType) {
        return buildAuthUserDto(userId, appType);
    },
};
//# sourceMappingURL=auth.service.js.map