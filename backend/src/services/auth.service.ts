import crypto from 'node:crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { getEnv } from '../config/env';
import type { AppType, AccountRole, AccountStatus, DriverVerificationStatus } from '../constants';
import { AuditLogModel, CustomerModel, DriverModel, SessionModel, UserModel } from '../models';
import type { AuthUserDto } from '../types';
import { generateOpaqueToken, sha256Hex } from '../utils/crypto';
import { badRequest, forbidden, gone, unauthorized } from '../utils/errors';
import { maskPhoneNumber } from '../utils/formatters';
import { otpService } from './otp.service';
import { tokenService } from './token.service';

function normalizePhone(raw: string): string {
  const parsed = parsePhoneNumberFromString(raw.trim());
  if (!parsed || !parsed.isValid()) {
    throw badRequest('INVALID_PHONE', 'Enter a valid mobile number including country code.');
  }
  return parsed.format('E.164');
}

export async function buildAuthUserDto(userId: string, appType: AppType): Promise<AuthUserDto> {
  const user = await UserModel.findOne({ publicId: userId }).lean<{
    publicId: string;
    phoneE164: string;
    fullName: string | null;
    email: string | null;
    roles: AccountRole[];
    accountStatus: AccountStatus;
    isProfileComplete: boolean;
    createdAt: Date;
  }>();
  if (!user) throw unauthorized('ACCOUNT_NOT_FOUND', 'Account not found.');

  if (appType === 'DRIVER') {
    const drv = await DriverModel.findOne({ userId }).lean<{
      fullName: string | null;
      email: string | null;
      city: string | null;
      isProfileComplete: boolean;
      verificationStatus: DriverVerificationStatus;
      isVerified: boolean;
    }>();
    return {
      id: user.publicId,
      fullName: drv?.fullName ?? user.fullName,
      maskedPhone: maskPhoneNumber(user.phoneE164),
      email: drv?.email ?? user.email,
      isProfileComplete: Boolean(drv?.isProfileComplete),
      accountStatus: user.accountStatus,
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
    email: string | null;
    isProfileComplete: boolean;
  }>();
  return {
    id: user.publicId,
    fullName: cust?.fullName ?? user.fullName,
    maskedPhone: maskPhoneNumber(user.phoneE164),
    email: cust?.email ?? user.email,
    isProfileComplete: Boolean(cust?.isProfileComplete),
    accountStatus: user.accountStatus,
    roles: [...user.roles],
    appType: 'CUSTOMER',
    createdAt: user.createdAt.toISOString(),
  };
}

export const authService = {
  async sendOtp(input: { phone: string; appType: AppType; intent: 'LOGIN' | 'REGISTER'; clientIp: string }) {
    const phoneE164 = normalizePhone(input.phone);
    return otpService.issueChallenge({
      phoneE164,
      appType: input.appType,
      intent: input.intent,
      clientIp: input.clientIp,
    });
  },

  async resendOtp(input: { challengeId: string; appType: AppType; clientIp: string }) {
    const existing = await otpService.getChallenge(input.challengeId);
    if (!existing) throw gone('OTP_EXPIRED', 'Challenge expired. Enter your phone number again.');
    if (existing.appType !== input.appType) {
      throw forbidden('APP_MISMATCH', 'This challenge belongs to a different application.');
    }
    return otpService.issueChallenge({
      phoneE164: existing.phoneE164,
      appType: input.appType,
      intent: existing.intent,
      clientIp: input.clientIp,
    });
  },

  async verifyOtp(input: { challengeId: string; otp: string; appType: AppType; requestId?: string }) {
    const { phoneE164 } = await otpService.verifyAndConsume(input.challengeId, input.otp, input.appType);

    // Atomic single-identity upsert per verified mobile number.
    // Prevents concurrent duplicate-identity races and safely enrolls CUSTOMER/DRIVER role.
    const now = new Date();
    const existingBefore = await UserModel.findOne({ phoneE164 })
      .select('publicId roles accountStatus')
      .lean<{ publicId: string; roles: AccountRole[]; accountStatus: AccountStatus }>();

    if (existingBefore && existingBefore.accountStatus !== 'ACTIVE') {
      throw forbidden('ACCOUNT_RESTRICTED', 'This account is restricted. Contact support.');
    }

    const isNewEnrollment = !existingBefore || !existingBefore.roles.includes(input.appType);

    const user = await UserModel.findOneAndUpdate(
      { phoneE164 },
      {
        $set: { phoneVerifiedAt: now },
        $addToSet: { roles: input.appType },
        $setOnInsert: {
          publicId: crypto.randomUUID(),
          accountStatus: 'ACTIVE',
          isProfileComplete: false,
        },
      },
      { upsert: true, new: true },
    );

    if (user.accountStatus !== 'ACTIVE') {
      throw forbidden('ACCOUNT_RESTRICTED', 'This account is restricted. Contact support.');
    }

    if (input.appType === 'CUSTOMER') {
      await CustomerModel.updateOne(
        { userId: user.publicId },
        { $setOnInsert: { userId: user.publicId, fullName: user.fullName, email: user.email, isProfileComplete: false } },
        { upsert: true },
      );
    } else {
      await DriverModel.updateOne(
        { userId: user.publicId },
        {
          $setOnInsert: {
            userId: user.publicId,
            fullName: user.fullName,
            email: user.email,
            isProfileComplete: false,
            verificationStatus: 'PENDING_VERIFICATION',
            isVerified: false,
            isOperational: false, // Verification happens in a future phase.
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

    await AuditLogModel.create({
      publicId: crypto.randomUUID(),
      actorType: 'USER',
      actorId: user.publicId,
      action: isNewEnrollment ? 'USER_ENROLLED' : 'USER_LOGIN',
      targetType: 'auth_session',
      targetId: sessionId,
      appType: input.appType,
      requestId: input.requestId ?? null,
    });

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
      .select('accountStatus roles')
      .lean<{ accountStatus: AccountStatus; roles: AccountRole[] }>();
    if (!user || user.accountStatus !== 'ACTIVE' || !user.roles.includes(session.appType)) {
      throw forbidden('ACCOUNT_RESTRICTED', 'Account is restricted or not authorized.');
    }

    const nextToken = generateOpaqueToken(32);
    const nextHash = sha256Hex(nextToken);
    const remainingSec = Math.max(60, Math.floor((session.expiresAt.getTime() - Date.now()) / 1000));

    await otpService.markRefreshTokenConsumed(submittedHash, session.familyId, remainingSec);
    session.refreshTokenHash = nextHash;
    session.rotatedAt = new Date();
    session.lastActiveAt = new Date();
    await session.save();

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
      await AuditLogModel.create({
        publicId: crypto.randomUUID(),
        actorType: 'USER',
        actorId: revoked.userId,
        action: 'USER_LOGOUT',
        targetType: 'auth_session',
        targetId: revoked.publicId,
        appType: revoked.appType,
        requestId: requestId ?? null,
      });
    }
  },

  async getMe(userId: string, appType: AppType) {
    return buildAuthUserDto(userId, appType);
  },
};
