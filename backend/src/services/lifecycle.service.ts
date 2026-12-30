import crypto from 'node:crypto';
import type mongoose from 'mongoose';
import type { AccountStatus, ActionScope, AppType } from '../constants';
import {
  AccountDeletionRequestModel,
  AuditLogModel,
  AuthEventModel,
  CustomerModel,
  DriverModel,
  SessionModel,
  UserModel,
} from '../models';
import { getConnectedRedis, getRedisPrefix } from '../config/redis';
import { hmacSha256Hex } from '../utils/crypto';
import { getEnv } from '../config/env';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors';
import { recordAudit, recordAuthEvent, type AuditActor } from './audit.service';

interface RoleProfileDoc {
  userId: string;
  accountStatus: AccountStatus;
  blockReason: string | null;
  blockedAt: Date | null;
  blockedBy: string | null;
  suspendedFrom: Date | null;
  suspendedUntil: Date | null;
  suspensionReason: string | null;
  suspendedBy: string | null;
  deletedAt: Date | null;
  deletedBy: string | null;
  deletionReason: string | null;
  internalNote: string | null;
  save: () => Promise<unknown>;
}

function getProfileModel(scope: 'CUSTOMER' | 'DRIVER'): mongoose.Model<RoleProfileDoc> {
  return (scope === 'CUSTOMER' ? CustomerModel : DriverModel) as unknown as mongoose.Model<RoleProfileDoc>;
}

export interface EffectiveAccessResult {
  allowed: boolean;
  code?: 'ACCOUNT_BLOCKED' | 'ACCOUNT_SUSPENDED' | 'ACCOUNT_DELETED' | 'ACCOUNT_RESTRICTED';
  message?: string;
}

function isSuspensionActive(status: AccountStatus, suspendedUntil?: Date | null): boolean {
  if (status !== 'SUSPENDED') return false;
  if (!suspendedUntil) return true;
  return suspendedUntil.getTime() > Date.now();
}

export function checkStatusGate(
  label: string,
  status: AccountStatus | undefined,
  suspendedUntil?: Date | null,
  reason?: string | null,
): EffectiveAccessResult {
  const s = status ?? 'ACTIVE';
  if (s === 'DELETED') {
    return {
      allowed: false,
      code: 'ACCOUNT_DELETED',
      message: `${label} has been deleted. Contact support to request restoration.`,
    };
  }
  if (s === 'BLOCKED') {
    return {
      allowed: false,
      code: 'ACCOUNT_BLOCKED',
      message: reason
        ? `${label} is blocked: ${reason}`
        : `${label} is blocked. Contact support for assistance.`,
    };
  }
  if (isSuspensionActive(s, suspendedUntil)) {
    const until = suspendedUntil ? ` until ${suspendedUntil.toISOString()}` : '';
    return {
      allowed: false,
      code: 'ACCOUNT_SUSPENDED',
      message: `${label} is temporarily suspended${until}.${reason ? ` Reason: ${reason}` : ''}`,
    };
  }
  return { allowed: true };
}

export async function evaluateEffectiveAccess(userId: string, appType: AppType): Promise<EffectiveAccessResult> {
  const user = await UserModel.findOne({ publicId: userId })
    .select('accountStatus suspendedUntil blockReason suspensionReason deletedAt')
    .lean<{
      accountStatus: AccountStatus;
      suspendedUntil?: Date | null;
      blockReason?: string | null;
      suspensionReason?: string | null;
      deletedAt?: Date | null;
    }>();

  if (!user) {
    return { allowed: false, code: 'ACCOUNT_RESTRICTED', message: 'Account not found.' };
  }

  // Server-side automatic expiry of lapsed global suspension (no reliance on frontend/cron)
  if (user.accountStatus === 'SUSPENDED' && user.suspendedUntil && user.suspendedUntil.getTime() <= Date.now()) {
    await UserModel.updateOne(
      { publicId: userId, accountStatus: 'SUSPENDED' },
      { $set: { accountStatus: 'ACTIVE', suspendedFrom: null, suspendedUntil: null, suspensionReason: null } },
    );
    user.accountStatus = 'ACTIVE';
  }

  const globalGate = checkStatusGate(
    'Your account',
    user.deletedAt ? 'DELETED' : user.accountStatus,
    user.suspendedUntil,
    user.accountStatus === 'BLOCKED' ? user.blockReason : user.suspensionReason,
  );
  if (!globalGate.allowed) return globalGate;

  const model = getProfileModel(appType);
  const profile = await model
    .findOne({ userId })
    .select('accountStatus suspendedUntil blockReason suspensionReason deletedAt')
    .lean<{
      accountStatus?: AccountStatus;
      suspendedUntil?: Date | null;
      blockReason?: string | null;
      suspensionReason?: string | null;
      deletedAt?: Date | null;
    }>();

  if (profile) {
    if (
      profile.accountStatus === 'SUSPENDED' &&
      profile.suspendedUntil &&
      profile.suspendedUntil.getTime() <= Date.now()
    ) {
      await model.updateOne(
        { userId, accountStatus: 'SUSPENDED' },
        { $set: { accountStatus: 'ACTIVE', suspendedFrom: null, suspendedUntil: null, suspensionReason: null } },
      );
      profile.accountStatus = 'ACTIVE';
    }

    const appLabel = appType === 'CUSTOMER' ? 'Your Customer account' : 'Your Driver account';
    const roleGate = checkStatusGate(
      appLabel,
      profile.deletedAt ? 'DELETED' : profile.accountStatus,
      profile.suspendedUntil,
      profile.accountStatus === 'BLOCKED' ? profile.blockReason : profile.suspensionReason,
    );
    if (!roleGate.allowed) return roleGate;
  }

  return { allowed: true };
}

async function revokeSessionsForScope(userId: string, scope: ActionScope, reason: string): Promise<number> {
  const filter: Record<string, unknown> = { userId, revokedAt: null };
  if (scope === 'CUSTOMER' || scope === 'DRIVER') {
    filter.appType = scope;
  }
  const result = await SessionModel.updateMany(filter, {
    $set: { revokedAt: new Date(), revokeReason: reason },
  });
  return result.modifiedCount ?? 0;
}

async function assertUserExists(userId: string) {
  const user = await UserModel.findOne({ publicId: userId });
  if (!user) throw notFound('ACCOUNT_NOT_FOUND', 'User account not found.');
  return user;
}

async function clearRedisOtpKeysForUser(
  phoneE164: string | null | undefined,
  email: string | null | undefined,
  scope: ActionScope,
): Promise<void> {
  try {
    const env = getEnv();
    if (!env.OTP_HMAC_SECRET) return;
    const redis = await getConnectedRedis();
    const p = `${getRedisPrefix()}otp:`;
    const apps: AppType[] = scope === 'GLOBAL' ? ['CUSTOMER', 'DRIVER'] : [scope];
    const hashes: string[] = [];
    if (phoneE164) hashes.push(hmacSha256Hex(env.OTP_HMAC_SECRET, `phone:${phoneE164}`));
    if (email) hashes.push(hmacSha256Hex(env.OTP_HMAC_SECRET, `email:${email.trim().toLowerCase()}`));
    const keys: string[] = [];
    for (const app of apps) {
      for (const h of hashes) {
        keys.push(`${p}active:${app}:${h}`);
        keys.push(`${p}cd:${app}:${h}`);
      }
    }
    if (keys.length) await redis.del(...keys);
  } catch {
    // non-fatal
  }
}

export const lifecycleService = {
  evaluateEffectiveAccess,

  async blockAccount(input: {
    userId: string;
    scope: ActionScope;
    reason: string;
    internalNote?: string;
    actor: AuditActor;
    requestId?: string;
  }) {
    const user = await assertUserExists(input.userId);
    const now = new Date();

    if (input.scope === 'GLOBAL') {
      if (user.accountStatus === 'DELETED') {
        throw conflict('ACCOUNT_DELETED', 'Cannot block a deleted account.');
      }
      user.accountStatus = 'BLOCKED';
      user.blockReason = input.reason;
      user.blockedAt = now;
      user.blockedBy = input.actor.adminId;
      if (input.internalNote !== undefined) user.internalNote = input.internalNote;
      await user.save();
    } else {
      const model = getProfileModel(input.scope);
      const profile = await model.findOne({ userId: input.userId });
      if (!profile) throw notFound('NOT_FOUND', `${input.scope} profile not found for this user.`);
      if (profile.accountStatus === 'DELETED') {
        throw conflict('ACCOUNT_DELETED', `Cannot block a deleted ${input.scope} profile.`);
      }
      profile.accountStatus = 'BLOCKED';
      profile.blockReason = input.reason;
      profile.blockedAt = now;
      profile.blockedBy = input.actor.adminId;
      if (input.internalNote !== undefined) profile.internalNote = input.internalNote;
      await profile.save();
    }

    const revokedSessions = await revokeSessionsForScope(input.userId, input.scope, 'ADMIN_BLOCKED');

    await Promise.all([
      recordAudit({
        actorType: 'ADMIN',
        actorId: input.actor.adminId,
        actorRole: input.actor.role,
        action: 'ACCOUNT_BLOCKED',
        targetType: 'user',
        targetId: input.userId,
        scope: input.scope,
        reason: input.reason,
        changes: { after: { accountStatus: 'BLOCKED', revokedSessions } },
        requestId: input.requestId,
      }),
      recordAuthEvent({
        eventType: 'ACCOUNT_BLOCKED',
        appType: input.scope === 'DRIVER' ? 'DRIVER' : 'CUSTOMER',
        userId: input.userId,
        outcome: 'SUCCESS',
        reason: input.reason,
        requestId: input.requestId,
      }),
    ]);

    return { userId: input.userId, scope: input.scope, status: 'BLOCKED' as AccountStatus, revokedSessions };
  },

  async unblockAccount(input: {
    userId: string;
    scope: ActionScope;
    reason: string;
    actor: AuditActor;
    requestId?: string;
  }) {
    const user = await assertUserExists(input.userId);

    if (input.scope === 'GLOBAL') {
      if (user.accountStatus === 'DELETED') {
        throw conflict('ACCOUNT_DELETED', 'Deleted accounts cannot be reactivated via unblock. Use Restore instead.');
      }
      user.accountStatus = 'ACTIVE';
      user.blockReason = null;
      user.blockedAt = null;
      user.blockedBy = null;
      await user.save();
    } else {
      const model = getProfileModel(input.scope);
      const profile = await model.findOne({ userId: input.userId });
      if (!profile) throw notFound('NOT_FOUND', `${input.scope} profile not found for this user.`);
      if (profile.accountStatus === 'DELETED') {
        throw conflict('ACCOUNT_DELETED', `Deleted ${input.scope} profile cannot be unblocked. Use Restore instead.`);
      }
      profile.accountStatus = 'ACTIVE';
      profile.blockReason = null;
      profile.blockedAt = null;
      profile.blockedBy = null;
      await profile.save();
    }

    await Promise.all([
      recordAudit({
        actorType: 'ADMIN',
        actorId: input.actor.adminId,
        actorRole: input.actor.role,
        action: 'ACCOUNT_UNBLOCKED',
        targetType: 'user',
        targetId: input.userId,
        scope: input.scope,
        reason: input.reason,
        changes: { after: { accountStatus: 'ACTIVE' } },
        requestId: input.requestId,
      }),
      recordAuthEvent({
        eventType: 'ACCOUNT_UNBLOCKED',
        appType: input.scope === 'DRIVER' ? 'DRIVER' : 'CUSTOMER',
        userId: input.userId,
        outcome: 'SUCCESS',
        reason: input.reason,
        requestId: input.requestId,
      }),
    ]);

    return { userId: input.userId, scope: input.scope, status: 'ACTIVE' as AccountStatus };
  },

  async suspendAccount(input: {
    userId: string;
    scope: ActionScope;
    reason: string;
    suspendedUntil: Date;
    internalNote?: string;
    actor: AuditActor;
    requestId?: string;
  }) {
    if (input.suspendedUntil.getTime() <= Date.now()) {
      throw badRequest('VALIDATION_ERROR', 'Suspension end time must be in the future.');
    }
    const user = await assertUserExists(input.userId);
    const now = new Date();

    if (input.scope === 'GLOBAL') {
      if (user.accountStatus === 'DELETED') {
        throw conflict('ACCOUNT_DELETED', 'Cannot suspend a deleted account.');
      }
      user.accountStatus = 'SUSPENDED';
      user.suspendedFrom = now;
      user.suspendedUntil = input.suspendedUntil;
      user.suspensionReason = input.reason;
      user.suspendedBy = input.actor.adminId;
      if (input.internalNote !== undefined) user.internalNote = input.internalNote;
      await user.save();
    } else {
      const model = getProfileModel(input.scope);
      const profile = await model.findOne({ userId: input.userId });
      if (!profile) throw notFound('NOT_FOUND', `${input.scope} profile not found for this user.`);
      if (profile.accountStatus === 'DELETED') {
        throw conflict('ACCOUNT_DELETED', `Cannot suspend a deleted ${input.scope} profile.`);
      }
      profile.accountStatus = 'SUSPENDED';
      profile.suspendedFrom = now;
      profile.suspendedUntil = input.suspendedUntil;
      profile.suspensionReason = input.reason;
      profile.suspendedBy = input.actor.adminId;
      if (input.internalNote !== undefined) profile.internalNote = input.internalNote;
      await profile.save();
    }

    const revokedSessions = await revokeSessionsForScope(input.userId, input.scope, 'ADMIN_SUSPENDED');

    await Promise.all([
      recordAudit({
        actorType: 'ADMIN',
        actorId: input.actor.adminId,
        actorRole: input.actor.role,
        action: 'ACCOUNT_SUSPENDED',
        targetType: 'user',
        targetId: input.userId,
        scope: input.scope,
        reason: input.reason,
        changes: {
          after: {
            accountStatus: 'SUSPENDED',
            suspendedUntil: input.suspendedUntil.toISOString(),
            revokedSessions,
          },
        },
        requestId: input.requestId,
      }),
      recordAuthEvent({
        eventType: 'ACCOUNT_SUSPENDED',
        appType: input.scope === 'DRIVER' ? 'DRIVER' : 'CUSTOMER',
        userId: input.userId,
        outcome: 'SUCCESS',
        reason: input.reason,
        requestId: input.requestId,
      }),
    ]);

    return {
      userId: input.userId,
      scope: input.scope,
      status: 'SUSPENDED' as AccountStatus,
      suspendedUntil: input.suspendedUntil.toISOString(),
      revokedSessions,
    };
  },

  async unsuspendAccount(input: {
    userId: string;
    scope: ActionScope;
    reason: string;
    actor: AuditActor;
    requestId?: string;
  }) {
    const user = await assertUserExists(input.userId);

    if (input.scope === 'GLOBAL') {
      if (user.accountStatus === 'DELETED') {
        throw conflict('ACCOUNT_DELETED', 'Deleted accounts cannot be unsuspended. Use Restore instead.');
      }
      user.accountStatus = 'ACTIVE';
      user.suspendedFrom = null;
      user.suspendedUntil = null;
      user.suspensionReason = null;
      user.suspendedBy = null;
      await user.save();
    } else {
      const model = getProfileModel(input.scope);
      const profile = await model.findOne({ userId: input.userId });
      if (!profile) throw notFound('NOT_FOUND', `${input.scope} profile not found for this user.`);
      if (profile.accountStatus === 'DELETED') {
        throw conflict('ACCOUNT_DELETED', `Deleted ${input.scope} profile cannot be unsuspended. Use Restore instead.`);
      }
      profile.accountStatus = 'ACTIVE';
      profile.suspendedFrom = null;
      profile.suspendedUntil = null;
      profile.suspensionReason = null;
      profile.suspendedBy = null;
      await profile.save();
    }

    await Promise.all([
      recordAudit({
        actorType: 'ADMIN',
        actorId: input.actor.adminId,
        actorRole: input.actor.role,
        action: 'ACCOUNT_UNSUSPENDED',
        targetType: 'user',
        targetId: input.userId,
        scope: input.scope,
        reason: input.reason,
        changes: { after: { accountStatus: 'ACTIVE' } },
        requestId: input.requestId,
      }),
      recordAuthEvent({
        eventType: 'ACCOUNT_UNSUSPENDED',
        appType: input.scope === 'DRIVER' ? 'DRIVER' : 'CUSTOMER',
        userId: input.userId,
        outcome: 'SUCCESS',
        reason: input.reason,
        requestId: input.requestId,
      }),
    ]);

    return { userId: input.userId, scope: input.scope, status: 'ACTIVE' as AccountStatus };
  },

  async softDeleteAccount(input: {
    userId: string;
    scope: ActionScope;
    reason: string;
    actor: AuditActor;
    requestId?: string;
  }) {
    const user = await assertUserExists(input.userId);
    const now = new Date();

    if (input.scope === 'GLOBAL') {
      user.accountStatus = 'DELETED';
      user.deletedAt = now;
      user.deletedBy = input.actor.adminId;
      user.deletionReason = input.reason;
      user.deletionScope = 'GLOBAL';
      await user.save();

      await Promise.all([
        CustomerModel.updateOne(
          { userId: input.userId },
          {
            $set: {
              accountStatus: 'DELETED',
              deletedAt: now,
              deletedBy: input.actor.adminId,
              deletionReason: input.reason,
            },
          },
        ),
        DriverModel.updateOne(
          { userId: input.userId },
          {
            $set: {
              accountStatus: 'DELETED',
              deletedAt: now,
              deletedBy: input.actor.adminId,
              deletionReason: input.reason,
            },
          },
        ),
      ]);
    } else {
      // NEVER delete the shared identity when only one role profile is selected.
      const model = getProfileModel(input.scope);
      const profile = await model.findOne({ userId: input.userId });
      if (!profile) throw notFound('NOT_FOUND', `${input.scope} profile not found for this user.`);
      profile.accountStatus = 'DELETED';
      profile.deletedAt = now;
      profile.deletedBy = input.actor.adminId;
      profile.deletionReason = input.reason;
      await profile.save();
    }

    const revokedSessions = await revokeSessionsForScope(input.userId, input.scope, 'ADMIN_SOFT_DELETED');
    await clearRedisOtpKeysForUser(user.phoneE164, user.email, input.scope);

    await Promise.all([
      AccountDeletionRequestModel.create({
        publicId: crypto.randomUUID(),
        userId: input.userId,
        scope: input.scope,
        source: 'ADMIN',
        status: 'COMPLETED',
        reason: input.reason,
        requestedAt: now,
        processedAt: now,
        processedBy: input.actor.adminId,
      }),
      recordAudit({
        actorType: 'ADMIN',
        actorId: input.actor.adminId,
        actorRole: input.actor.role,
        action: 'ACCOUNT_SOFT_DELETED',
        targetType: 'user',
        targetId: input.userId,
        scope: input.scope,
        reason: input.reason,
        changes: { after: { accountStatus: 'DELETED', deletedAt: now.toISOString(), revokedSessions } },
        requestId: input.requestId,
      }),
      recordAuthEvent({
        eventType: 'ACCOUNT_DELETED',
        appType: input.scope === 'DRIVER' ? 'DRIVER' : 'CUSTOMER',
        userId: input.userId,
        outcome: 'SUCCESS',
        reason: input.reason,
        requestId: input.requestId,
      }),
    ]);

    return {
      userId: input.userId,
      scope: input.scope,
      status: 'DELETED' as AccountStatus,
      deletedAt: now.toISOString(),
      revokedSessions,
    };
  },

  async restoreAccount(input: {
    userId: string;
    scope: ActionScope;
    reason: string;
    actor: AuditActor;
    requestId?: string;
  }) {
    const user = await assertUserExists(input.userId);

    // Prevent silent merging if another active user owns the normalized phone (guarded by unique index too)
    if (user.phoneE164) {
      const phoneConflict = await UserModel.findOne({
        phoneE164: user.phoneE164,
        publicId: { $ne: input.userId },
      })
        .select('publicId')
        .lean();
      if (phoneConflict) {
        throw conflict('CONFLICT', 'Cannot restore: phone number conflicts with another existing user identity.');
      }
    }

    if (input.scope === 'GLOBAL') {
      user.accountStatus = user.blockedAt ? 'BLOCKED' : 'ACTIVE';
      user.deletedAt = null;
      user.deletedBy = null;
      user.deletionReason = null;
      user.deletionScope = null;
      await user.save();

      // Restore profiles that were deleted alongside the identity
      for (const scopeKey of ['CUSTOMER', 'DRIVER'] as const) {
        const p = await getProfileModel(scopeKey).findOne({ userId: input.userId });
        if (p && p.deletedAt) {
          p.accountStatus = p.blockedAt ? 'BLOCKED' : 'ACTIVE';
          p.deletedAt = null;
          p.deletedBy = null;
          p.deletionReason = null;
          await p.save();
        }
      }
    } else {
      const model = getProfileModel(input.scope);
      const profile = await model.findOne({ userId: input.userId });
      if (!profile) throw notFound('NOT_FOUND', `${input.scope} profile not found for this user.`);
      if (!profile.deletedAt && profile.accountStatus !== 'DELETED') {
        throw conflict('CONFLICT', `${input.scope} profile is not deleted.`);
      }
      profile.accountStatus = profile.blockedAt ? 'BLOCKED' : 'ACTIVE';
      profile.deletedAt = null;
      profile.deletedBy = null;
      profile.deletionReason = null;
      await profile.save();

      // Do NOT clear a GLOBAL deletion/block on the shared identity silently
    }

    // Never restore previously revoked sessions — restored user must sign in again.
    await Promise.all([
      recordAudit({
        actorType: 'ADMIN',
        actorId: input.actor.adminId,
        actorRole: input.actor.role,
        action: 'ACCOUNT_RESTORED',
        targetType: 'user',
        targetId: input.userId,
        scope: input.scope,
        reason: input.reason,
        changes: { after: { restored: true, sessionsRestored: false } },
        requestId: input.requestId,
      }),
      recordAuthEvent({
        eventType: 'ACCOUNT_RESTORED',
        appType: input.scope === 'DRIVER' ? 'DRIVER' : 'CUSTOMER',
        userId: input.userId,
        outcome: 'SUCCESS',
        reason: input.reason,
        requestId: input.requestId,
      }),
    ]);

    return { userId: input.userId, scope: input.scope, restored: true, mustReauthenticate: true };
  },

  async inspectPermanentDelete(userId: string, scope: ActionScope) {
    const user = await assertUserExists(userId);
    const [customer, driver, sessions, authEvents, auditLogs] = await Promise.all([
      CustomerModel.findOne({ userId }).lean(),
      DriverModel.findOne({ userId }).lean(),
      SessionModel.countDocuments({ userId }),
      AuthEventModel.countDocuments({ userId }),
      AuditLogModel.countDocuments({ targetId: userId }),
    ]);

    const willDeleteIdentity =
      scope === 'GLOBAL' ||
      (scope === 'CUSTOMER' && !driver) ||
      (scope === 'DRIVER' && !customer);

    return {
      userId,
      scope,
      currentStatus: user.accountStatus,
      hasCustomerProfile: Boolean(customer),
      hasDriverProfile: Boolean(driver),
      relatedSessions: sessions,
      relatedAuthEvents: authEvents,
      relatedAuditLogs: auditLogs,
      willDeleteSharedIdentity: willDeleteIdentity,
      expectedConfirmationText: `DELETE ${userId.slice(0, 8).toUpperCase()}`,
      retentionNote: 'Audit logs are preserved for security and legal accountability (no raw PII secrets stored).',
    };
  },

  async permanentDeleteAccount(input: {
    userId: string;
    scope: ActionScope;
    reason: string;
    confirmationText: string;
    actor: AuditActor;
    requestId?: string;
  }) {
    if (input.actor.role !== 'SUPER_ADMIN') {
      throw forbidden('FORBIDDEN', 'Only Super Admin may permanently delete accounts.');
    }
    const inspection = await this.inspectPermanentDelete(input.userId, input.scope);
    if (input.confirmationText.trim().toUpperCase() !== inspection.expectedConfirmationText) {
      throw badRequest(
        'CONFIRMATION_MISMATCH',
        `Type exactly "${inspection.expectedConfirmationText}" to confirm permanent deletion.`,
      );
    }

    const user = await assertUserExists(input.userId);
    await clearRedisOtpKeysForUser(user.phoneE164, user.email, input.scope);

    let identityDeleted = false;
    if (input.scope === 'GLOBAL') {
      await Promise.all([
        CustomerModel.deleteOne({ userId: input.userId }),
        DriverModel.deleteOne({ userId: input.userId }),
        SessionModel.deleteMany({ userId: input.userId }),
        UserModel.deleteOne({ publicId: input.userId }),
      ]);
      identityDeleted = true;
    } else if (input.scope === 'CUSTOMER') {
      await CustomerModel.deleteOne({ userId: input.userId });
      await SessionModel.deleteMany({ userId: input.userId, appType: 'CUSTOMER' });
      const remainingRoles = user.roles.filter((r) => r !== 'CUSTOMER');
      if (remainingRoles.length === 0 && !inspection.hasDriverProfile) {
        await SessionModel.deleteMany({ userId: input.userId });
        await UserModel.deleteOne({ publicId: input.userId });
        identityDeleted = true;
      } else {
        user.roles = remainingRoles;
        await user.save();
      }
    } else {
      await DriverModel.deleteOne({ userId: input.userId });
      await SessionModel.deleteMany({ userId: input.userId, appType: 'DRIVER' });
      const remainingRoles = user.roles.filter((r) => r !== 'DRIVER');
      if (remainingRoles.length === 0 && !inspection.hasCustomerProfile) {
        await SessionModel.deleteMany({ userId: input.userId });
        await UserModel.deleteOne({ publicId: input.userId });
        identityDeleted = true;
      } else {
        user.roles = remainingRoles;
        await user.save();
      }
    }

    await recordAudit({
      actorType: 'ADMIN',
      actorId: input.actor.adminId,
      actorRole: input.actor.role,
      action: 'ACCOUNT_PERMANENTLY_DELETED',
      targetType: 'user',
      targetId: input.userId,
      scope: input.scope,
      reason: input.reason,
      changes: { after: { identityDeleted, removedScope: input.scope } },
      requestId: input.requestId,
    });
    await recordAuthEvent({
      eventType: 'ACCOUNT_PERMANENTLY_DELETED',
      appType: input.scope === 'DRIVER' ? 'DRIVER' : 'CUSTOMER',
      userId: input.userId,
      outcome: 'SUCCESS',
      reason: input.reason,
      requestId: input.requestId,
    });

    return {
      userId: input.userId,
      scope: input.scope,
      permanentlyDeleted: true,
      identityDeleted,
    };
  },

  async bulkAction(input: {
    userIds: string[];
    action: 'BLOCK' | 'UNBLOCK' | 'SUSPEND' | 'UNSUSPEND' | 'SOFT_DELETE' | 'RESTORE' | 'REVOKE_SESSIONS';
    scope: ActionScope;
    reason: string;
    suspendedUntil?: Date;
    actor: AuditActor;
    requestId?: string;
  }) {
    const uniqueIds = [...new Set(input.userIds)];
    if (uniqueIds.length === 0 || uniqueIds.length > 50) {
      throw badRequest('VALIDATION_ERROR', 'Bulk action requires between 1 and 50 user IDs.');
    }

    const succeeded: string[] = [];
    const failed: Array<{ userId: string; error: string }> = [];

    for (const userId of uniqueIds) {
      try {
        switch (input.action) {
          case 'BLOCK':
            await this.blockAccount({ userId, scope: input.scope, reason: input.reason, actor: input.actor, requestId: input.requestId });
            break;
          case 'UNBLOCK':
            await this.unblockAccount({ userId, scope: input.scope, reason: input.reason, actor: input.actor, requestId: input.requestId });
            break;
          case 'SUSPEND':
            if (!input.suspendedUntil) throw badRequest('VALIDATION_ERROR', 'suspendedUntil is required for SUSPEND.');
            await this.suspendAccount({
              userId,
              scope: input.scope,
              reason: input.reason,
              suspendedUntil: input.suspendedUntil,
              actor: input.actor,
              requestId: input.requestId,
            });
            break;
          case 'UNSUSPEND':
            await this.unsuspendAccount({ userId, scope: input.scope, reason: input.reason, actor: input.actor, requestId: input.requestId });
            break;
          case 'SOFT_DELETE':
            await this.softDeleteAccount({ userId, scope: input.scope, reason: input.reason, actor: input.actor, requestId: input.requestId });
            break;
          case 'RESTORE':
            await this.restoreAccount({ userId, scope: input.scope, reason: input.reason, actor: input.actor, requestId: input.requestId });
            break;
          case 'REVOKE_SESSIONS':
            await assertUserExists(userId);
            await revokeSessionsForScope(userId, input.scope, 'ADMIN_BULK_REVOKE');
            await recordAudit({
              actorType: 'ADMIN',
              actorId: input.actor.adminId,
              actorRole: input.actor.role,
              action: 'SESSIONS_REVOKED',
              targetType: 'user',
              targetId: userId,
              scope: input.scope,
              reason: input.reason,
              requestId: input.requestId,
            });
            break;
        }
        succeeded.push(userId);
      } catch (err) {
        failed.push({ userId, error: err instanceof Error ? err.message : 'Action failed' });
      }
    }

    return {
      action: input.action,
      scope: input.scope,
      requestedCount: uniqueIds.length,
      succeededCount: succeeded.length,
      failedCount: failed.length,
      succeeded,
      failed,
    };
  },
};
