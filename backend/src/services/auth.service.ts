import crypto from 'node:crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { getEnv } from '../config/env';
import type { AppType, AccountRole, AccountStatus, DriverVerificationStatus } from '../constants';
import { CustomerModel, DriverModel, SessionModel, UserModel } from '../models';
import type { AuthUserDto } from '../types';
import { generateOpaqueToken, sha256Hex } from '../utils/crypto';
import { badRequest, conflict, forbidden, gone, notFound, unauthorized } from '../utils/errors';
import { maskEmailAddress, maskPhoneNumber } from '../utils/formatters';
import { recordAudit, recordAuthEvent } from './audit.service';
import { evaluateEffectiveAccess } from './lifecycle.service';
import { otpService, type OtpChannel } from './otp.service';
import { tokenService } from './token.service';

function normalizePhone(raw: string): string {
  const parsed = parsePhoneNumberFromString(raw.trim());
  if (!parsed || !parsed.isValid()) {
    throw badRequest('INVALID_PHONE', 'Enter a valid mobile number including country code.');
  }
  return parsed.format('E.164');
}

function normalizeEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw badRequest('VALIDATION_ERROR', 'Enter a valid email address.');
  }
  return email;
}

function splitFullName(fullName?: string | null): { firstName: string | null; lastName: string | null } {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: null, lastName: null };
  if (parts.length === 1) return { firstName: parts[0]!, lastName: null };
  return { firstName: parts[0]!, lastName: parts.slice(1).join(' ') };
}

export async function buildAuthUserDto(userId: string, appType: AppType): Promise<AuthUserDto> {
  const user = await UserModel.findOne({ publicId: userId }).lean<{
    publicId: string;
    phoneE164?: string | null;
    fullName: string | null;
    firstName?: string | null;
    lastName?: string | null;
    email: string | null;
    promoCode?: string | null;
    roles: AccountRole[];
    accountStatus: AccountStatus;
    isProfileComplete: boolean;
    createdAt: Date;
  }>();
  if (!user) throw unauthorized('ACCOUNT_NOT_FOUND', 'Account not found.');

  if (appType === 'DRIVER') {
    const drv = await DriverModel.findOne({ userId }).lean<{
      fullName: string | null;
      firstName?: string | null;
      lastName?: string | null;
      email: string | null;
      promoCode?: string | null;
      city: string | null;
      isProfileComplete: boolean;
      accountStatus?: AccountStatus;
      verificationStatus: DriverVerificationStatus;
      isVerified: boolean;
    }>();
    const resolvedFull = drv?.fullName ?? user.fullName;
    const fallbackSplit = splitFullName(resolvedFull);
    return {
      id: user.publicId,
      fullName: resolvedFull,
      firstName: drv?.firstName ?? user.firstName ?? fallbackSplit.firstName,
      lastName: drv?.lastName ?? user.lastName ?? fallbackSplit.lastName,
      maskedPhone: maskPhoneNumber(user.phoneE164),
      email: drv?.email ?? user.email,
      promoCode: drv?.promoCode ?? user.promoCode ?? null,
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

  const cust = await CustomerModel.findOne({ userId }).lean<{
    fullName: string | null;
    firstName?: string | null;
    lastName?: string | null;
    email: string | null;
    promoCode?: string | null;
    isProfileComplete: boolean;
    accountStatus?: AccountStatus;
  }>();
  const resolvedFull = cust?.fullName ?? user.fullName;
  const fallbackSplit = splitFullName(resolvedFull);
  return {
    id: user.publicId,
    fullName: resolvedFull,
    firstName: cust?.firstName ?? user.firstName ?? fallbackSplit.firstName,
    lastName: cust?.lastName ?? user.lastName ?? fallbackSplit.lastName,
    maskedPhone: maskPhoneNumber(user.phoneE164),
    email: cust?.email ?? user.email,
    promoCode: cust?.promoCode ?? user.promoCode ?? null,
    isProfileComplete: Boolean(cust?.isProfileComplete),
    accountStatus: cust?.accountStatus && cust.accountStatus !== 'ACTIVE' ? cust.accountStatus : user.accountStatus,
    roles: [...user.roles],
    appType: 'CUSTOMER',
    createdAt: user.createdAt.toISOString(),
  };
}

async function checkAccountEligibilityForIntent(params: {
  channel: OtpChannel;
  identifier: string;
  appType: AppType;
  intent: 'LOGIN' | 'REGISTER';
  requestId?: string;
}) {
  const lookupFilter = params.channel === 'EMAIL' ? { email: params.identifier } : { phoneE164: params.identifier };
  const maskedTarget =
    params.channel === 'EMAIL' ? maskEmailAddress(params.identifier) : maskPhoneNumber(params.identifier);

  const existingUser = await UserModel.findOne(lookupFilter)
    .select('publicId roles accountStatus')
    .lean<{ publicId: string; roles: AccountRole[]; accountStatus: AccountStatus }>();

  if (existingUser) {
    const access = await evaluateEffectiveAccess(existingUser.publicId, params.appType);
    if (!access.allowed) {
      void recordAuthEvent({
        eventType: 'AUTH_FAILED',
        appType: params.appType,
        userId: existingUser.publicId,
        maskedPhone: maskedTarget,
        outcome: 'FAILURE',
        reason: access.code ?? 'ACCOUNT_RESTRICTED',
        requestId: params.requestId,
      });
      throw forbidden(access.code ?? 'ACCOUNT_RESTRICTED', access.message ?? 'This account is restricted.');
    }
  }

  let isProfileComplete = false;
  if (existingUser && existingUser.roles.includes(params.appType)) {
    if (params.appType === 'DRIVER') {
      const drv = await DriverModel.findOne({ userId: existingUser.publicId })
        .select('isProfileComplete')
        .lean<{ isProfileComplete?: boolean }>();
      isProfileComplete = Boolean(drv?.isProfileComplete);
    } else {
      const cust = await CustomerModel.findOne({ userId: existingUser.publicId })
        .select('isProfileComplete')
        .lean<{ isProfileComplete?: boolean }>();
      isProfileComplete = Boolean(cust?.isProfileComplete);
    }
  }

  if (params.intent === 'LOGIN') {
    if (!existingUser || !existingUser.roles.includes(params.appType) || !isProfileComplete) {
      throw notFound(
        'ACCOUNT_NOT_FOUND',
        'No registered account found for this mobile number. Please register first.',
      );
    }
  } else if (existingUser && existingUser.roles.includes(params.appType) && isProfileComplete) {
    throw conflict(
      'ACCOUNT_ALREADY_EXISTS',
      'This mobile number is already registered. Please sign in.',
    );
  }

  return { existingUser, lookupFilter, maskedTarget };
}

export const authService = {
  async sendOtp(input: {
    phone?: string;
    email?: string;
    appType: AppType;
    intent: 'LOGIN' | 'REGISTER';
    clientIp: string;
  }) {
    let channel: OtpChannel;
    let identifier: string;

    if (input.email) {
      channel = 'EMAIL';
      identifier = normalizeEmail(input.email);
    } else {
      channel = 'PHONE';
      identifier = normalizePhone(input.phone ?? '');
    }

    await checkAccountEligibilityForIntent({
      channel,
      identifier,
      appType: input.appType,
      intent: input.intent,
    });

    const res = await otpService.issueChallenge({
      channel,
      identifier,
      appType: input.appType,
      intent: input.intent,
      clientIp: input.clientIp,
    });
    void recordAuthEvent({
      eventType: 'OTP_REQUESTED',
      appType: input.appType,
      maskedPhone: res.maskedEmail ?? res.maskedPhone,
      outcome: 'SUCCESS',
      ipAddress: input.clientIp,
    });
    return res;
  },

  async resendOtp(input: { challengeId: string; appType: AppType; clientIp: string }) {
    const existing = await otpService.getChallenge(input.challengeId);
    if (!existing) throw gone('OTP_EXPIRED', 'Challenge expired. Enter your login details again.');
    if (existing.appType !== input.appType) {
      throw forbidden('APP_MISMATCH', 'This challenge belongs to a different application.');
    }
    const res = await otpService.issueChallenge({
      channel: existing.channel,
      identifier: existing.identifier,
      appType: input.appType,
      intent: existing.intent,
      clientIp: input.clientIp,
    });
    void recordAuthEvent({
      eventType: 'OTP_RESENT',
      appType: input.appType,
      maskedPhone: res.maskedEmail ?? res.maskedPhone,
      outcome: 'SUCCESS',
      ipAddress: input.clientIp,
    });
    return res;
  },

  async verifyOtp(input: { challengeId: string; otp: string; appType: AppType; requestId?: string }) {
    let channel: OtpChannel;
    let identifier: string;
    let intent: 'LOGIN' | 'REGISTER';
    try {
      const res = await otpService.verifyAndConsume(input.challengeId, input.otp, input.appType);
      channel = res.channel;
      identifier = res.identifier;
      intent = res.intent;
    } catch (err) {
      void recordAuthEvent({
        eventType: 'OTP_VERIFY_FAILED',
        appType: input.appType,
        outcome: 'FAILURE',
        reason: err instanceof Error ? err.message : 'OTP verification failed',
        requestId: input.requestId,
      });
      throw err;
    }

    const now = new Date();
    const { existingUser: existingBefore, lookupFilter, maskedTarget } =
      await checkAccountEligibilityForIntent({
        channel,
        identifier,
        appType: input.appType,
        intent,
        requestId: input.requestId,
      });

    const isNewEnrollment = !existingBefore || !existingBefore.roles.includes(input.appType);

    const updateSet: Record<string, unknown> =
      channel === 'EMAIL'
        ? { email: identifier, lastLoginAt: now, lastActivityAt: now }
        : { phoneVerifiedAt: now, lastLoginAt: now, lastActivityAt: now };

    const user = await UserModel.findOneAndUpdate(
      lookupFilter,
      {
        $set: updateSet,
        $addToSet: { roles: input.appType },
        $setOnInsert: {
          publicId: crypto.randomUUID(),
          accountStatus: 'ACTIVE',
          isProfileComplete: false,
        },
      },
      { upsert: true, new: true },
    );

    if (input.appType === 'CUSTOMER') {
      await CustomerModel.updateOne(
        { userId: user.publicId },
        {
          ...(channel === 'EMAIL' ? { $set: { email: identifier } } : {}),
          $setOnInsert: {
            userId: user.publicId,
            fullName: user.fullName,
            ...(channel === 'PHONE' ? { email: user.email } : {}),
            isProfileComplete: false,
            accountStatus: 'ACTIVE',
          },
        },
        { upsert: true },
      );
    } else {
      await DriverModel.updateOne(
        { userId: user.publicId },
        {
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
        },
        { upsert: true },
      );
    }

    const sessionId = crypto.randomUUID();
    const familyId = crypto.randomUUID();
    const refreshToken = generateOpaqueToken(32);
    const expiresAt = new Date(Date.now() + getEnv().AUTH_REFRESH_TTL_SECONDS * 1000);

    await SessionModel.create({
      publicId: sessionId,
      userId: user.publicId,
      appType: input.appType,
      familyId,
      refreshTokenHash: sha256Hex(refreshToken),
      expiresAt,
      lastActiveAt: now,
    });

    await Promise.all([
      recordAudit({
        actorType: 'USER',
        actorId: user.publicId,
        action: isNewEnrollment ? 'USER_ENROLLED' : 'USER_LOGIN',
        targetType: 'auth_session',
        targetId: sessionId,
        appType: input.appType,
        requestId: input.requestId,
      }),
      recordAuthEvent({
        eventType: 'OTP_VERIFY_SUCCEEDED',
        appType: input.appType,
        userId: user.publicId,
        maskedPhone: maskedTarget,
        outcome: 'SUCCESS',
        requestId: input.requestId,
      }),
      recordAuthEvent({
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
      accessToken: tokenService.signAccessToken(user.publicId, sessionId, input.appType),
      refreshToken,
      expiresIn: tokenService.getAccessTtlSeconds(),
      user: userDto,
    };
  },

  async refresh(input: { refreshToken: string; appType: AppType }) {
    const submittedHash = sha256Hex(input.refreshToken.trim());

    const replayedFamily = await otpService.getConsumedRefreshTokenFamily(submittedHash);
    if (replayedFamily) {
      await SessionModel.updateMany(
        { familyId: replayedFamily, revokedAt: null },
        { $set: { revokedAt: new Date(), revokeReason: 'TOKEN_REUSE_DETECTED' } },
      );
      throw unauthorized('TOKEN_REUSE_DETECTED', 'Session revoked due to refresh token reuse.');
    }

    const session = await SessionModel.findOne({ refreshTokenHash: submittedHash }).select(
      '+refreshTokenHash publicId userId appType familyId expiresAt revokedAt',
    );
    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      throw unauthorized('SESSION_REVOKED', 'Session expired or revoked. Please sign in again.');
    }
    if (session.appType !== input.appType) {
      throw forbidden('APP_MISMATCH', 'Refresh token cannot be used across different applications.');
    }

    const user = await UserModel.findOne({ publicId: session.userId })
      .select('roles')
      .lean<{ roles: AccountRole[] }>();
    if (!user || !user.roles.includes(session.appType)) {
      throw forbidden('ACCOUNT_RESTRICTED', 'Account is restricted or not authorized.');
    }

    const access = await evaluateEffectiveAccess(session.userId, session.appType);
    if (!access.allowed) {
      throw forbidden(access.code ?? 'ACCOUNT_RESTRICTED', access.message ?? 'This account is restricted.');
    }

    const nextToken = generateOpaqueToken(32);
    const nextHash = sha256Hex(nextToken);
    const remainingSec = Math.max(60, Math.floor((session.expiresAt.getTime() - Date.now()) / 1000));

    await otpService.markRefreshTokenConsumed(submittedHash, session.familyId, remainingSec);
    session.refreshTokenHash = nextHash;
    session.rotatedAt = new Date();
    session.lastActiveAt = new Date();
    await session.save();

    void recordAuthEvent({
      eventType: 'SESSION_REFRESHED',
      appType: session.appType,
      userId: session.userId,
      outcome: 'SUCCESS',
    });

    return {
      accessToken: tokenService.signAccessToken(session.userId, session.publicId, session.appType),
      refreshToken: nextToken,
      expiresIn: tokenService.getAccessTtlSeconds(),
    };
  },

  async logout(refreshToken: string, appType?: AppType, requestId?: string): Promise<void> {
    if (!refreshToken || refreshToken.trim().length < 16) return;
    const hash = sha256Hex(refreshToken.trim());
    const filter: Record<string, unknown> = { refreshTokenHash: hash, revokedAt: null };
    if (appType) filter.appType = appType;
    const revoked = await SessionModel.findOneAndUpdate(
      filter,
      { $set: { revokedAt: new Date(), revokeReason: 'USER_LOGOUT' } },
      { new: true },
    ).lean<{ publicId: string; userId: string; appType: string }>();
    if (revoked) {
      await recordAudit({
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

  async getMe(userId: string, appType: AppType) {
    return buildAuthUserDto(userId, appType);
  },
};
