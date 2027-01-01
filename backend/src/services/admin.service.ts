import crypto from 'node:crypto';
import { checkMongoHealth } from '../config/database';
import { getEnv } from '../config/env';
import { checkRedisHealth, getConnectedRedis, getRedisPrefix } from '../config/redis';
import { PERMISSIONS, type AdminRole, type Permission } from '../constants';
import {
  AdminModel,
  AdminRoleModel,
  AdminSessionModel,
  AuditLogModel,
  AuthEventModel,
  CustomerModel,
  DriverModel,
  SessionModel,
  SystemSettingModel,
  UserModel,
} from '../models';
import { generateOpaqueToken, hashPassword, sha256Hex, verifyPassword } from '../utils/crypto';
import { badRequest, conflict, forbidden, notFound, tooManyRequests, unauthorized } from '../utils/errors';
import { escapeRegex, maskPhoneNumber } from '../utils/formatters';
import { recordAudit, recordAuthEvent, type AuditActor } from './audit.service';
import { ensureSystemRolesSeeded, resolveAdminPermissions } from './rbac.service';
import { tokenService } from './token.service';

const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_WINDOW_SECONDS = 15 * 60;

async function checkRateLimit(email: string, ip: string): Promise<string | null> {
  try {
    const redis = await getConnectedRedis();
    const key = `${getRedisPrefix()}admin:login:${sha256Hex(`${email}:${ip}`)}`;
    const count = Number((await redis.get(key)) ?? 0);
    if (count >= MAX_LOGIN_ATTEMPTS) {
      throw tooManyRequests('RATE_LIMITED', 'Too many login attempts. Wait 15 minutes and retry.');
    }
    return key;
  } catch (err) {
    if (err instanceof Error && err.name === 'ApiError') throw err;
    return null;
  }
}

function buildDateFilter(from?: string, to?: string): Record<string, Date> | undefined {
  const f: Record<string, Date> = {};
  if (from && !Number.isNaN(Date.parse(from))) f.$gte = new Date(from);
  if (to && !Number.isNaN(Date.parse(to))) f.$lte = new Date(to);
  return Object.keys(f).length > 0 ? f : undefined;
}

export const adminService = {
  async login(
    emailRaw: string,
    password: string,
    ip: string,
    userAgent?: string,
    requestId?: string,
  ) {
    const email = emailRaw.trim().toLowerCase();
    const rateKey = await checkRateLimit(email, ip || 'loopback');

    const admin = await AdminModel.findOne({ email }).select(
      '+passwordHash publicId email fullName role permissions isActive',
    );
    if (!admin || !admin.isActive || !verifyPassword(password, admin.passwordHash)) {
      if (rateKey) {
        try {
          const redis = await getConnectedRedis();
          const c = await redis.incr(rateKey);
          if (c === 1) await redis.expire(rateKey, LOGIN_WINDOW_SECONDS);
        } catch {
          // non-fatal
        }
      }
      void recordAuthEvent({
        eventType: 'ADMIN_LOGIN_FAILED',
        appType: 'ADMIN',
        outcome: 'FAILURE',
        reason: !admin ? 'UNKNOWN_EMAIL' : !admin.isActive ? 'ADMIN_DISABLED' : 'INVALID_PASSWORD',
        ipAddress: ip,
        requestId,
      });
      throw unauthorized('INVALID_CREDENTIALS', 'Invalid admin email or password.');
    }

    if (rateKey) {
      try {
        const redis = await getConnectedRedis();
        await redis.del(rateKey);
      } catch {
        // non-fatal
      }
    }

    await ensureSystemRolesSeeded().catch(() => undefined);

    admin.lastLoginAt = new Date();
    await admin.save();

    const env = getEnv();
    const sessionId = crypto.randomUUID();
    const opaqueRefresh = generateOpaqueToken(32);
    const refreshExpires = new Date(Date.now() + env.ADMIN_REFRESH_TTL_SECONDS * 1000);

    await AdminSessionModel.create({
      publicId: sessionId,
      adminId: admin.publicId,
      refreshTokenHash: sha256Hex(opaqueRefresh),
      ipAddress: ip || null,
      userAgent: userAgent ? userAgent.slice(0, 240) : null,
      expiresAt: refreshExpires,
      lastActiveAt: new Date(),
    });

    const tokens = tokenService.signAdminTokens(admin.publicId, admin.role as AdminRole, sessionId);
    const permissions = await resolveAdminPermissions(admin.role, admin.permissions);

    await Promise.all([
      recordAudit({
        actorType: 'ADMIN',
        actorId: admin.publicId,
        actorRole: admin.role,
        action: 'ADMIN_LOGIN',
        targetType: 'admin_user',
        targetId: admin.publicId,
        requestId,
      }),
      recordAuthEvent({
        eventType: 'ADMIN_LOGIN_SUCCEEDED',
        appType: 'ADMIN',
        userId: admin.publicId,
        outcome: 'SUCCESS',
        ipAddress: ip,
        requestId,
      }),
    ]);

    return {
      accessToken: tokens.accessToken,
      refreshToken: opaqueRefresh,
      expiresIn: tokens.expiresIn,
      admin: {
        id: admin.publicId,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role as AdminRole,
        permissions,
      },
    };
  },

  async refresh(refreshToken: string) {
    // Support both new opaque DB-tracked admin sessions and legacy JWT refresh tokens gracefully
    const hash = sha256Hex(refreshToken);
    const dbSession = await AdminSessionModel.findOne({ refreshTokenHash: hash }).select(
      '+refreshTokenHash publicId adminId expiresAt revokedAt',
    );
    if (dbSession) {
      if (dbSession.revokedAt || dbSession.expiresAt.getTime() <= Date.now()) {
        throw unauthorized('SESSION_REVOKED', 'Admin session expired or revoked.');
      }
      const admin = await AdminModel.findOne({ publicId: dbSession.adminId, isActive: true })
        .select('publicId email fullName role permissions')
        .lean<{ publicId: string; email: string; fullName: string; role: AdminRole; permissions?: Permission[] | null }>();
      if (!admin) throw unauthorized('UNAUTHORIZED', 'Admin account is inactive or missing.');

      const nextOpaque = generateOpaqueToken(32);
      dbSession.refreshTokenHash = sha256Hex(nextOpaque);
      dbSession.lastActiveAt = new Date();
      await dbSession.save();

      const tokens = tokenService.signAdminTokens(admin.publicId, admin.role, dbSession.publicId);
      const permissions = await resolveAdminPermissions(admin.role, admin.permissions);
      return {
        accessToken: tokens.accessToken,
        refreshToken: nextOpaque,
        expiresIn: tokens.expiresIn,
        admin: {
          id: admin.publicId,
          email: admin.email,
          fullName: admin.fullName,
          role: admin.role,
          permissions,
        },
      };
    }

    // Legacy JWT fallback
    const claims = tokenService.verifyAdminRefreshToken(refreshToken);
    const admin = await AdminModel.findOne({ publicId: claims.sub, isActive: true })
      .select('publicId email fullName role permissions')
      .lean<{ publicId: string; email: string; fullName: string; role: AdminRole; permissions?: Permission[] | null }>();
    if (!admin) throw unauthorized('UNAUTHORIZED', 'Admin account is inactive or missing.');
    const permissions = await resolveAdminPermissions(admin.role, admin.permissions);
    return {
      ...tokenService.signAdminTokens(admin.publicId, admin.role, crypto.randomUUID()),
      admin: {
        id: admin.publicId,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
        permissions,
      },
    };
  },

  async logout(refreshToken: string | undefined, adminId?: string, requestId?: string) {
    if (refreshToken) {
      await AdminSessionModel.updateOne(
        { refreshTokenHash: sha256Hex(refreshToken), revokedAt: null },
        { $set: { revokedAt: new Date(), revokeReason: 'ADMIN_LOGOUT' } },
      );
    }
    if (adminId) {
      void recordAuthEvent({
        eventType: 'ADMIN_LOGOUT',
        appType: 'ADMIN',
        userId: adminId,
        outcome: 'SUCCESS',
        requestId,
      });
    }
  },

  async logoutAllAdminSessions(adminId: string, actor: AuditActor, requestId?: string) {
    const res = await AdminSessionModel.updateMany(
      { adminId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: 'ADMIN_LOGOUT_ALL' } },
    );
    await recordAudit({
      actorType: 'ADMIN',
      actorId: actor.adminId,
      actorRole: actor.role,
      action: 'ADMIN_LOGOUT_ALL',
      targetType: 'admin_user',
      targetId: adminId,
      changes: { after: { revokedCount: res.modifiedCount } },
      requestId,
    });
    return { revokedCount: res.modifiedCount ?? 0 };
  },

  async reauthenticate(adminId: string, password: string, ip: string, requestId?: string) {
    const admin = await AdminModel.findOne({ publicId: adminId, isActive: true }).select('+passwordHash role');
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      void recordAuthEvent({
        eventType: 'ADMIN_REAUTH_FAILED',
        appType: 'ADMIN',
        userId: adminId,
        outcome: 'FAILURE',
        ipAddress: ip,
        requestId,
      });
      throw unauthorized('INVALID_CREDENTIALS', 'Incorrect administrator password.');
    }
    const now = new Date();
    admin.lastReauthAt = now;
    await admin.save();
    void recordAuthEvent({
      eventType: 'ADMIN_REAUTH_SUCCEEDED',
      appType: 'ADMIN',
      userId: adminId,
      outcome: 'SUCCESS',
      ipAddress: ip,
      requestId,
    });
    return { reauthenticatedAt: now.toISOString(), expiresInSeconds: 900 };
  },

  async changePassword(adminId: string, currentPassword: string, newPassword: string, requestId?: string) {
    const admin = await AdminModel.findOne({ publicId: adminId, isActive: true }).select('+passwordHash role');
    if (!admin || !verifyPassword(currentPassword, admin.passwordHash)) {
      throw unauthorized('INVALID_CREDENTIALS', 'Current password is incorrect.');
    }
    admin.passwordHash = hashPassword(newPassword);
    admin.passwordChangedAt = new Date();
    await admin.save();
    await recordAudit({
      actorType: 'ADMIN',
      actorId: adminId,
      actorRole: admin.role,
      action: 'ADMIN_PASSWORD_CHANGED',
      targetType: 'admin_user',
      targetId: adminId,
      requestId,
    });
    return { changed: true };
  },

  isSecureCookie: () => getEnv().NODE_ENV === 'production',

  async getDashboard(params: { days?: number; from?: string; to?: string } = {}) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const days = Math.min(90, Math.max(1, Math.floor(params.days ?? 14)));
    const trendEnd = params.to && !Number.isNaN(Date.parse(params.to)) ? new Date(params.to) : now;
    const trendStart =
      params.from && !Number.isNaN(Date.parse(params.from))
        ? new Date(params.from)
        : new Date(trendEnd.getTime() - days * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalCustomers,
      totalDrivers,
      activeAccounts,
      blockedAccounts,
      suspendedAccounts,
      deletedAccounts,
      todayRegistrations,
      weekRegistrations,
      monthRegistrations,
      activeSessions,
      recentCustomers,
      recentDrivers,
      recentAudit,
      userTrend,
      custTrend,
      drvTrend,
      mongoHealth,
      redisHealth,
    ] = await Promise.all([
      UserModel.countDocuments({ accountStatus: { $ne: 'DELETED' } }),
      CustomerModel.countDocuments({ accountStatus: { $ne: 'DELETED' } }),
      DriverModel.countDocuments({ accountStatus: { $ne: 'DELETED' } }),
      UserModel.countDocuments({ accountStatus: 'ACTIVE' }),
      UserModel.countDocuments({ accountStatus: 'BLOCKED' }),
      UserModel.countDocuments({ accountStatus: 'SUSPENDED' }),
      UserModel.countDocuments({ accountStatus: 'DELETED' }),
      UserModel.countDocuments({ createdAt: { $gte: startOfToday } }),
      UserModel.countDocuments({ createdAt: { $gte: startOfWeek } }),
      UserModel.countDocuments({ createdAt: { $gte: startOfMonth } }),
      SessionModel.countDocuments({ revokedAt: null, expiresAt: { $gt: now } }),
      CustomerModel.find({ accountStatus: { $ne: 'DELETED' } })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean<Array<{ userId: string; fullName: string | null; accountStatus?: string; isProfileComplete: boolean; createdAt: Date }>>(),
      DriverModel.find({ accountStatus: { $ne: 'DELETED' } })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean<Array<{ userId: string; fullName: string | null; city: string | null; accountStatus?: string; verificationStatus: string; isProfileComplete: boolean; createdAt: Date }>>(),
      AuditLogModel.find({})
        .sort({ createdAt: -1 })
        .limit(8)
        .lean<Array<{ publicId: string; actorId: string; actorRole: string | null; action: string; targetType: string; targetId: string; scope: string | null; reason: string | null; createdAt: Date }>>(),
      UserModel.aggregate([
        { $match: { createdAt: { $gte: trendStart, $lte: trendEnd } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      CustomerModel.aggregate([
        { $match: { createdAt: { $gte: trendStart, $lte: trendEnd } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      DriverModel.aggregate([
        { $match: { createdAt: { $gte: trendStart, $lte: trendEnd } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      checkMongoHealth(),
      checkRedisHealth(),
    ]);

    const userIds = [...new Set([...recentCustomers.map((c) => c.userId), ...recentDrivers.map((d) => d.userId)])];
    const users = await UserModel.find({ publicId: { $in: userIds } })
      .select('publicId phoneE164 accountStatus')
      .lean<Array<{ publicId: string; phoneE164: string; accountStatus: string }>>();
    const userMap = new Map(users.map((u) => [u.publicId, u]));

    const trendMap = new Map<string, { date: string; count: number; customers: number; drivers: number }>();
    const ensure = (d: string) => {
      if (!trendMap.has(d)) trendMap.set(d, { date: d, count: 0, customers: 0, drivers: 0 });
      return trendMap.get(d)!;
    };
    for (const r of userTrend as Array<{ _id: string; count: number }>) ensure(r._id).count = r.count;
    for (const r of custTrend as Array<{ _id: string; count: number }>) ensure(r._id).customers = r.count;
    for (const r of drvTrend as Array<{ _id: string; count: number }>) ensure(r._id).drivers = r.count;

    return {
      metrics: {
        totalUsers,
        totalCustomers,
        totalDrivers,
        activeAccounts,
        blockedAccounts,
        suspendedAccounts,
        deletedAccounts,
        todayRegistrations,
        weekRegistrations,
        monthRegistrations,
        activeSessions,
      },
      statusDistribution: [
        { name: 'Active', value: activeAccounts },
        { name: 'Blocked', value: blockedAccounts },
        { name: 'Suspended', value: suspendedAccounts },
        { name: 'Deleted', value: deletedAccounts },
      ],
      registrationTrend: [...trendMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
      recentCustomers: recentCustomers.map((c) => {
        const u = userMap.get(c.userId);
        return {
          id: c.userId,
          fullName: c.fullName ?? 'Unnamed',
          maskedPhone: u ? maskPhoneNumber(u.phoneE164) : '—',
          accountStatus: c.accountStatus && c.accountStatus !== 'ACTIVE' ? c.accountStatus : (u?.accountStatus ?? 'ACTIVE'),
          isProfileComplete: c.isProfileComplete,
          createdAt: c.createdAt.toISOString(),
        };
      }),
      recentDrivers: recentDrivers.map((d) => {
        const u = userMap.get(d.userId);
        return {
          id: d.userId,
          fullName: d.fullName ?? 'Unnamed',
          maskedPhone: u ? maskPhoneNumber(u.phoneE164) : '—',
          city: d.city,
          accountStatus: d.accountStatus && d.accountStatus !== 'ACTIVE' ? d.accountStatus : (u?.accountStatus ?? 'ACTIVE'),
          verificationStatus: d.verificationStatus,
          isProfileComplete: d.isProfileComplete,
          createdAt: d.createdAt.toISOString(),
        };
      }),
      recentAdminActions: recentAudit.map((a) => ({
        id: a.publicId,
        actorId: a.actorId,
        actorRole: a.actorRole,
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        scope: a.scope,
        reason: a.reason,
        createdAt: a.createdAt.toISOString(),
      })),
      health: {
        backend: 'healthy',
        mongodb: mongoHealth.status === 'up' ? 'healthy' : 'unavailable',
        redis: redisHealth.status === 'up' ? 'healthy' : 'unavailable',
      },
      generatedAt: now.toISOString(),
    };
  },

  async listUsers(params: {
    page: number;
    pageSize: number;
    search?: string;
    status?: string;
    role?: string;
    from?: string;
    to?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
    excludeDeleted?: boolean;
  }) {
    const filter: Record<string, unknown> = {};
    if (params.status && params.status !== 'ALL') {
      filter.accountStatus = params.status;
    } else if (params.excludeDeleted) {
      filter.accountStatus = { $ne: 'DELETED' };
    }
    if (params.role && params.role !== 'ALL') {
      filter.roles = params.role;
    }
    const createdAt = buildDateFilter(params.from, params.to);
    if (createdAt) filter.createdAt = createdAt;

    if (params.search) {
      const rx = new RegExp(escapeRegex(params.search), 'i');
      filter.$or = [{ fullName: rx }, { email: rx }, { publicId: rx }, { phoneE164: rx }];
    }

    const allowedSort = new Set(['createdAt', 'fullName', 'lastLoginAt', 'accountStatus']);
    const sortField = params.sortBy && allowedSort.has(params.sortBy) ? params.sortBy : 'createdAt';
    const sortDir = params.sortDir === 'asc' ? 1 : -1;

    const skip = (params.page - 1) * params.pageSize;
    const [total, users] = await Promise.all([
      UserModel.countDocuments(filter),
      UserModel.find(filter)
        .sort({ [sortField]: sortDir })
        .skip(skip)
        .limit(params.pageSize)
        .select('publicId fullName phoneE164 email roles accountStatus phoneVerifiedAt lastLoginAt deletedAt deletedBy deletionReason deletionScope blockedAt blockReason suspendedUntil suspensionReason createdAt')
        .lean<Array<{
          publicId: string;
          fullName: string | null;
          phoneE164: string;
          email: string | null;
          roles: string[];
          accountStatus: string;
          phoneVerifiedAt: Date | null;
          lastLoginAt: Date | null;
          deletedAt?: Date | null;
          deletedBy?: string | null;
          deletionReason?: string | null;
          deletionScope?: string | null;
          blockedAt?: Date | null;
          blockReason?: string | null;
          suspendedUntil?: Date | null;
          suspensionReason?: string | null;
          createdAt: Date;
        }>>(),
    ]);

    return {
      items: users.map((u) => ({
        id: u.publicId,
        fullName: u.fullName,
        maskedPhone: maskPhoneNumber(u.phoneE164),
        email: u.email,
        roles: u.roles,
        accountStatus: u.accountStatus,
        phoneVerified: Boolean(u.phoneVerifiedAt),
        lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
        blockReason: u.blockReason ?? null,
        suspendedUntil: u.suspendedUntil?.toISOString() ?? null,
        suspensionReason: u.suspensionReason ?? null,
        deletedAt: u.deletedAt?.toISOString() ?? null,
        deletedBy: u.deletedBy ?? null,
        deletionReason: u.deletionReason ?? null,
        deletionScope: u.deletionScope ?? null,
        createdAt: u.createdAt.toISOString(),
      })),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  },

  async getUserDetail(userId: string) {
    const [user, customer, driver, sessions, authEvents, auditLogs] = await Promise.all([
      UserModel.findOne({ publicId: userId }).lean<{
        publicId: string;
        phoneE164: string;
        fullName: string | null;
        email: string | null;
        roles: string[];
        accountStatus: string;
        isProfileComplete: boolean;
        phoneVerifiedAt: Date | null;
        lastLoginAt?: Date | null;
        lastActivityAt?: Date | null;
        blockReason?: string | null;
        blockedAt?: Date | null;
        blockedBy?: string | null;
        suspendedFrom?: Date | null;
        suspendedUntil?: Date | null;
        suspensionReason?: string | null;
        suspendedBy?: string | null;
        deletedAt?: Date | null;
        deletedBy?: string | null;
        deletionReason?: string | null;
        deletionScope?: string | null;
        internalNote?: string | null;
        createdAt: Date;
        updatedAt: Date;
      }>(),
      CustomerModel.findOne({ userId }).lean(),
      DriverModel.findOne({ userId }).lean(),
      SessionModel.find({ userId })
        .sort({ createdAt: -1 })
        .limit(20)
        .select('publicId appType expiresAt revokedAt revokeReason lastActiveAt createdAt')
        .lean<Array<{
          publicId: string;
          appType: string;
          expiresAt: Date;
          revokedAt: Date | null;
          revokeReason: string | null;
          lastActiveAt: Date;
          createdAt: Date;
        }>>(),
      AuthEventModel.find({ userId }).sort({ createdAt: -1 }).limit(30).lean(),
      AuditLogModel.find({ targetId: userId }).sort({ createdAt: -1 }).limit(30).lean(),
    ]);
    if (!user) throw notFound('ACCOUNT_NOT_FOUND', 'User not found.');

    return {
      user: {
        id: user.publicId,
        fullName: user.fullName,
        maskedPhone: maskPhoneNumber(user.phoneE164),
        email: user.email,
        roles: user.roles,
        accountStatus: user.accountStatus,
        isProfileComplete: user.isProfileComplete,
        phoneVerifiedAt: user.phoneVerifiedAt?.toISOString() ?? null,
        lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
        lastActivityAt: user.lastActivityAt?.toISOString() ?? null,
        blockReason: user.blockReason ?? null,
        blockedAt: user.blockedAt?.toISOString() ?? null,
        suspendedUntil: user.suspendedUntil?.toISOString() ?? null,
        suspensionReason: user.suspensionReason ?? null,
        deletedAt: user.deletedAt?.toISOString() ?? null,
        deletedBy: user.deletedBy ?? null,
        deletionReason: user.deletionReason ?? null,
        deletionScope: user.deletionScope ?? null,
        internalNote: user.internalNote ?? null,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
      customerProfile: customer
        ? {
            fullName: customer.fullName,
            email: customer.email,
            isProfileComplete: customer.isProfileComplete,
            accountStatus: customer.accountStatus ?? 'ACTIVE',
            blockReason: customer.blockReason ?? null,
            suspendedUntil: customer.suspendedUntil?.toISOString() ?? null,
            suspensionReason: customer.suspensionReason ?? null,
            deletedAt: customer.deletedAt?.toISOString() ?? null,
            deletionReason: customer.deletionReason ?? null,
            createdAt: customer.createdAt.toISOString(),
          }
        : null,
      driverProfile: driver
        ? {
            fullName: driver.fullName,
            email: driver.email,
            city: driver.city,
            isProfileComplete: driver.isProfileComplete,
            accountStatus: driver.accountStatus ?? 'ACTIVE',
            verificationStatus: driver.verificationStatus,
            isVerified: driver.isVerified,
            isOperational: driver.isOperational,
            blockReason: driver.blockReason ?? null,
            suspendedUntil: driver.suspendedUntil?.toISOString() ?? null,
            suspensionReason: driver.suspensionReason ?? null,
            deletedAt: driver.deletedAt?.toISOString() ?? null,
            deletionReason: driver.deletionReason ?? null,
            createdAt: driver.createdAt.toISOString(),
          }
        : null,
      sessions: sessions.map((s) => ({
        id: s.publicId,
        appType: s.appType,
        expiresAt: s.expiresAt.toISOString(),
        revokedAt: s.revokedAt?.toISOString() ?? null,
        revokeReason: s.revokeReason,
        lastActiveAt: s.lastActiveAt.toISOString(),
        createdAt: s.createdAt.toISOString(),
        isActive: !s.revokedAt && s.expiresAt.getTime() > Date.now(),
      })),
      authEvents: authEvents.map((e) => ({
        id: e.publicId,
        eventType: e.eventType,
        appType: e.appType,
        outcome: e.outcome,
        reason: e.reason,
        ipAddress: e.ipAddress,
        createdAt: e.createdAt.toISOString(),
      })),
      auditLogs: auditLogs.map((a) => ({
        id: a.publicId,
        actorId: a.actorId,
        actorRole: a.actorRole,
        action: a.action,
        scope: a.scope,
        reason: a.reason,
        changes: a.changes,
        createdAt: a.createdAt.toISOString(),
      })),
    };
  },

  async updateUser(
    userId: string,
    input: { fullName?: string; email?: string | null; city?: string | null; internalNote?: string | null },
    actor: AuditActor,
    requestId?: string,
    scope: 'GLOBAL' | 'CUSTOMER' | 'DRIVER' = 'GLOBAL',
  ) {
    const user = await UserModel.findOne({ publicId: userId });
    if (!user) throw notFound('ACCOUNT_NOT_FOUND', 'User not found.');

    const before: Record<string, unknown> = { fullName: user.fullName, email: user.email };
    if (input.fullName !== undefined) user.fullName = input.fullName;
    if (input.email !== undefined) user.email = input.email;
    if (input.internalNote !== undefined) user.internalNote = input.internalNote;
    await user.save();

    if (scope === 'GLOBAL' || scope === 'CUSTOMER') {
      const cu: Record<string, unknown> = {};
      if (input.fullName !== undefined) cu.fullName = input.fullName;
      if (input.email !== undefined) cu.email = input.email;
      if (Object.keys(cu).length) await CustomerModel.updateOne({ userId }, { $set: cu });
    }
    if (scope === 'GLOBAL' || scope === 'DRIVER') {
      const du: Record<string, unknown> = {};
      if (input.fullName !== undefined) du.fullName = input.fullName;
      if (input.email !== undefined) du.email = input.email;
      if (input.city !== undefined) du.city = input.city;
      if (Object.keys(du).length) await DriverModel.updateOne({ userId }, { $set: du });
    }

    await recordAudit({
      actorType: 'ADMIN',
      actorId: actor.adminId,
      actorRole: actor.role,
      action: 'USER_PROFILE_UPDATED',
      targetType: 'user',
      targetId: userId,
      scope,
      changes: { before, after: input },
      requestId,
    });

    return this.getUserDetail(userId);
  },

  async listCustomers(params: { page: number; pageSize: number; search?: string; status?: string }) {
    const custFilter: Record<string, unknown> = {};
    if (params.status && params.status !== 'ALL') {
      custFilter.accountStatus = params.status;
    } else {
      custFilter.accountStatus = { $ne: 'DELETED' };
    }
    if (params.search) {
      const rx = new RegExp(escapeRegex(params.search), 'i');
      custFilter.$or = [{ fullName: rx }, { email: rx }, { userId: rx }];
    }
    const skip = (params.page - 1) * params.pageSize;
    const [total, profiles] = await Promise.all([
      CustomerModel.countDocuments(custFilter),
      CustomerModel.find(custFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(params.pageSize)
        .lean<Array<{
          userId: string;
          fullName: string | null;
          email: string | null;
          accountStatus?: string;
          isProfileComplete: boolean;
          deletedAt?: Date | null;
          createdAt: Date;
        }>>(),
    ]);

    const userIds = profiles.map((p) => p.userId);
    const users = await UserModel.find({ publicId: { $in: userIds } })
      .select('publicId phoneE164 roles accountStatus lastLoginAt')
      .lean<Array<{ publicId: string; phoneE164: string; roles: string[]; accountStatus: string; lastLoginAt?: Date | null }>>();
    const userMap = new Map(users.map((u) => [u.publicId, u]));

    return {
      items: profiles.map((p) => {
        const u = userMap.get(p.userId);
        return {
          id: p.userId,
          fullName: p.fullName,
          email: p.email,
          maskedPhone: u ? maskPhoneNumber(u.phoneE164) : '—',
          roles: u?.roles ?? ['CUSTOMER'],
          accountStatus: p.accountStatus && p.accountStatus !== 'ACTIVE' ? p.accountStatus : (u?.accountStatus ?? 'ACTIVE'),
          profileStatus: p.accountStatus ?? 'ACTIVE',
          isProfileComplete: p.isProfileComplete,
          lastLoginAt: u?.lastLoginAt?.toISOString() ?? null,
          deletedAt: p.deletedAt?.toISOString() ?? null,
          createdAt: p.createdAt.toISOString(),
        };
      }),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  },

  async getCustomerDetail(id: string) {
    const [user, profile] = await Promise.all([
      UserModel.findOne({ publicId: id }).lean(),
      CustomerModel.findOne({ userId: id }).lean(),
    ]);
    if (!user || !profile) throw notFound('NOT_FOUND', 'Customer not found.');
    return {
      id: user.publicId,
      fullName: profile.fullName ?? user.fullName,
      email: profile.email ?? user.email,
      maskedPhone: maskPhoneNumber(user.phoneE164),
      roles: user.roles,
      accountStatus: profile.accountStatus && profile.accountStatus !== 'ACTIVE' ? profile.accountStatus : user.accountStatus,
      globalStatus: user.accountStatus,
      profileStatus: profile.accountStatus ?? 'ACTIVE',
      isProfileComplete: profile.isProfileComplete,
      phoneVerifiedAt: user.phoneVerifiedAt?.toISOString() ?? null,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: profile.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  },

  async listDrivers(params: { page: number; pageSize: number; search?: string; status?: string }) {
    const drvFilter: Record<string, unknown> = {};
    if (params.status && params.status !== 'ALL') {
      if (['ACTIVE', 'BLOCKED', 'SUSPENDED', 'DELETED'].includes(params.status)) {
        drvFilter.accountStatus = params.status;
      } else {
        drvFilter.verificationStatus = params.status;
      }
    } else {
      drvFilter.accountStatus = { $ne: 'DELETED' };
    }
    if (params.search) {
      const rx = new RegExp(escapeRegex(params.search), 'i');
      drvFilter.$or = [{ fullName: rx }, { email: rx }, { city: rx }, { userId: rx }];
    }
    const skip = (params.page - 1) * params.pageSize;
    const [total, profiles] = await Promise.all([
      DriverModel.countDocuments(drvFilter),
      DriverModel.find(drvFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(params.pageSize)
        .lean<Array<{
          userId: string;
          fullName: string | null;
          email: string | null;
          city: string | null;
          accountStatus?: string;
          isProfileComplete: boolean;
          verificationStatus: string;
          isVerified: boolean;
          deletedAt?: Date | null;
          createdAt: Date;
        }>>(),
    ]);
    const userIds = profiles.map((p) => p.userId);
    const users = await UserModel.find({ publicId: { $in: userIds } })
      .select('publicId phoneE164 roles accountStatus lastLoginAt')
      .lean<Array<{ publicId: string; phoneE164: string; roles: string[]; accountStatus: string; lastLoginAt?: Date | null }>>();
    const userMap = new Map(users.map((u) => [u.publicId, u]));

    return {
      items: profiles.map((p) => {
        const u = userMap.get(p.userId);
        return {
          id: p.userId,
          fullName: p.fullName,
          email: p.email,
          city: p.city,
          maskedPhone: u ? maskPhoneNumber(u.phoneE164) : '—',
          roles: u?.roles ?? ['DRIVER'],
          accountStatus: p.accountStatus && p.accountStatus !== 'ACTIVE' ? p.accountStatus : (u?.accountStatus ?? 'ACTIVE'),
          profileStatus: p.accountStatus ?? 'ACTIVE',
          isProfileComplete: p.isProfileComplete,
          verificationStatus: p.verificationStatus,
          isVerified: p.isVerified,
          lastLoginAt: u?.lastLoginAt?.toISOString() ?? null,
          deletedAt: p.deletedAt?.toISOString() ?? null,
          createdAt: p.createdAt.toISOString(),
        };
      }),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  },

  async reviewDriver(
    userId: string,
    input: { decision: 'APPROVE' | 'REJECT'; expectedStatus: 'PENDING_VERIFICATION' | 'REJECTED' },
    actor: AuditActor,
    requestId?: string,
  ) {
    const approve = input.decision === 'APPROVE';
    const active = await UserModel.exists({ publicId: userId, roles: 'DRIVER', accountStatus: 'ACTIVE', deletedAt: null });
    if (!active || (!approve && input.expectedStatus === 'REJECTED')) {
      throw conflict('CONFLICT', 'This driver is unavailable for review.');
    }
    const after = {
      verificationStatus: approve ? 'VERIFIED' : 'REJECTED',
      isVerified: approve,
      isOperational: approve,
    };
    // Compare the reviewed status in the write so concurrent decisions cannot overwrite one another.
    const result = await DriverModel.updateOne({
      userId, accountStatus: 'ACTIVE', deletedAt: null, isProfileComplete: true,
      verificationStatus: input.expectedStatus, isVerified: false, isOperational: false,
    }, { $set: after }, { runValidators: true });
    if (!result.modifiedCount) {
      throw conflict('CONFLICT', 'Driver profile is incomplete, restricted or already reviewed. Refresh the list.');
    }
    await recordAudit({
      actorType: 'ADMIN', actorId: actor.adminId, actorRole: actor.role,
      action: approve ? 'DRIVER_APPROVED' : 'DRIVER_REJECTED',
      targetType: 'user', targetId: userId, scope: 'DRIVER', requestId,
      changes: { before: { verificationStatus: input.expectedStatus }, after },
    });
    return after;
  },

  async getDriverDetail(id: string) {
    const [user, profile] = await Promise.all([
      UserModel.findOne({ publicId: id }).lean(),
      DriverModel.findOne({ userId: id }).lean(),
    ]);
    if (!user || !profile) throw notFound('NOT_FOUND', 'Driver not found.');
    return {
      id: user.publicId,
      fullName: profile.fullName ?? user.fullName,
      email: profile.email ?? user.email,
      city: profile.city,
      maskedPhone: maskPhoneNumber(user.phoneE164),
      roles: user.roles,
      accountStatus: profile.accountStatus && profile.accountStatus !== 'ACTIVE' ? profile.accountStatus : user.accountStatus,
      globalStatus: user.accountStatus,
      profileStatus: profile.accountStatus ?? 'ACTIVE',
      isProfileComplete: profile.isProfileComplete,
      verificationStatus: profile.verificationStatus,
      isVerified: profile.isVerified,
      isOperational: profile.isOperational,
      phoneVerifiedAt: user.phoneVerifiedAt?.toISOString() ?? null,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: profile.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  },

  async listSessions(params: { page: number; pageSize: number; appType?: string; activeOnly?: boolean }) {
    const mobileFilter: Record<string, unknown> = {};
    if (params.activeOnly) {
      mobileFilter.revokedAt = null;
      mobileFilter.expiresAt = { $gt: new Date() };
    }
    if (params.appType === 'CUSTOMER' || params.appType === 'DRIVER') {
      mobileFilter.appType = params.appType;
    }

    const adminFilter: Record<string, unknown> = {};
    if (params.activeOnly) {
      adminFilter.revokedAt = null;
      adminFilter.expiresAt = { $gt: new Date() };
    }

    const includeMobile = params.appType !== 'ADMIN';
    const includeAdmin = !params.appType || params.appType === 'ALL' || params.appType === 'ADMIN';

    const skip = (params.page - 1) * params.pageSize;
    const [mobileTotal, mobileSessions, adminTotal, adminSessions] = await Promise.all([
      includeMobile ? SessionModel.countDocuments(mobileFilter) : Promise.resolve(0),
      includeMobile ? SessionModel.find(mobileFilter).sort({ lastActiveAt: -1 }).skip(skip).limit(params.pageSize).lean() : Promise.resolve([]),
      includeAdmin ? AdminSessionModel.countDocuments(adminFilter) : Promise.resolve(0),
      includeAdmin ? AdminSessionModel.find(adminFilter).sort({ lastActiveAt: -1 }).limit(params.pageSize).lean() : Promise.resolve([]),
    ]);

    const userIds = mobileSessions.map((s) => s.userId);
    const adminIds = adminSessions.map((s) => s.adminId);
    const [users, admins] = await Promise.all([
      UserModel.find({ publicId: { $in: userIds } }).select('publicId fullName phoneE164 email').lean(),
      AdminModel.find({ publicId: { $in: adminIds } }).select('publicId fullName email').lean(),
    ]);
    const userMap = new Map(users.map((u) => [u.publicId, u]));
    const adminMap = new Map(admins.map((a) => [a.publicId, a]));

    const items = [
      ...mobileSessions.map((s) => {
        const u = userMap.get(s.userId);
        return {
          id: s.publicId,
          type: 'MOBILE' as const,
          appType: s.appType,
          accountId: s.userId,
          accountLabel: u ? `${u.fullName ?? 'Unnamed'} (${u.phoneE164 ? maskPhoneNumber(u.phoneE164) : (u.email ?? '—')})` : s.userId,
          createdAt: s.createdAt.toISOString(),
          lastActiveAt: s.lastActiveAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          revokedAt: s.revokedAt?.toISOString() ?? null,
          revokeReason: s.revokeReason,
          isActive: !s.revokedAt && s.expiresAt.getTime() > Date.now(),
        };
      }),
      ...adminSessions.map((s) => {
        const a = adminMap.get(s.adminId);
        return {
          id: s.publicId,
          type: 'ADMIN' as const,
          appType: 'ADMIN',
          accountId: s.adminId,
          accountLabel: a ? `${a.fullName} (${a.email})` : s.adminId,
          createdAt: s.createdAt.toISOString(),
          lastActiveAt: s.lastActiveAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          revokedAt: s.revokedAt?.toISOString() ?? null,
          revokeReason: s.revokeReason,
          isActive: !s.revokedAt && s.expiresAt.getTime() > Date.now(),
        };
      }),
    ];

    return { items, total: mobileTotal + adminTotal, page: params.page, pageSize: params.pageSize };
  },

  async revokeSession(sessionId: string, type: 'MOBILE' | 'ADMIN', reason: string, actor: AuditActor, requestId?: string) {
    if (type === 'ADMIN') {
      const s = await AdminSessionModel.findOneAndUpdate(
        { publicId: sessionId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokeReason: reason } },
        { new: true },
      );
      if (!s) throw notFound('NOT_FOUND', 'Active admin session not found.');
      await recordAudit({
        actorType: 'ADMIN',
        actorId: actor.adminId,
        actorRole: actor.role,
        action: 'ADMIN_SESSION_REVOKED',
        targetType: 'admin_session',
        targetId: sessionId,
        reason,
        requestId,
      });
      return { id: sessionId, type, revoked: true };
    }

    const s = await SessionModel.findOneAndUpdate(
      { publicId: sessionId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: reason } },
      { new: true },
    );
    if (!s) throw notFound('NOT_FOUND', 'Active session not found.');
    await Promise.all([
      recordAudit({
        actorType: 'ADMIN',
        actorId: actor.adminId,
        actorRole: actor.role,
        action: 'SESSION_REVOKED',
        targetType: 'auth_session',
        targetId: sessionId,
        appType: s.appType,
        reason,
        requestId,
      }),
      recordAuthEvent({
        eventType: 'SESSION_REVOKED',
        appType: s.appType,
        userId: s.userId,
        outcome: 'SUCCESS',
        reason,
        requestId,
      }),
    ]);
    return { id: sessionId, type, revoked: true };
  },

  async revokeUserSessions(userId: string, scope: 'CUSTOMER' | 'DRIVER' | 'GLOBAL', reason: string, actor: AuditActor, requestId?: string) {
    const filter: Record<string, unknown> = { userId, revokedAt: null };
    if (scope === 'CUSTOMER' || scope === 'DRIVER') filter.appType = scope;
    const res = await SessionModel.updateMany(filter, { $set: { revokedAt: new Date(), revokeReason: reason } });
    await recordAudit({
      actorType: 'ADMIN',
      actorId: actor.adminId,
      actorRole: actor.role,
      action: 'USER_SESSIONS_REVOKED',
      targetType: 'user',
      targetId: userId,
      scope,
      reason,
      changes: { after: { revokedCount: res.modifiedCount } },
      requestId,
    });
    return { userId, scope, revokedCount: res.modifiedCount ?? 0 };
  },

  async listAdmins() {
    const admins = await AdminModel.find({})
      .sort({ createdAt: -1 })
      .select('publicId email fullName role permissions isActive lastLoginAt createdAt disabledAt')
      .lean();
    return {
      items: admins.map((a) => ({
        id: a.publicId,
        email: a.email,
        fullName: a.fullName,
        role: a.role,
        permissions: a.permissions ?? null,
        isActive: a.isActive,
        lastLoginAt: a.lastLoginAt?.toISOString() ?? null,
        disabledAt: a.disabledAt?.toISOString() ?? null,
        createdAt: a.createdAt.toISOString(),
      })),
    };
  },

  async getAdminDetail(id: string) {
    const admin = await AdminModel.findOne({ publicId: id })
      .select('publicId email fullName role permissions isActive lastLoginAt createdAt updatedAt disabledAt')
      .lean();
    if (!admin) throw notFound('NOT_FOUND', 'Admin user not found.');
    const resolvedPermissions = await resolveAdminPermissions(admin.role, admin.permissions);
    const activity = await AuditLogModel.find({ actorId: id }).sort({ createdAt: -1 }).limit(20).lean();
    return {
      id: admin.publicId,
      email: admin.email,
      fullName: admin.fullName,
      role: admin.role,
      permissions: resolvedPermissions,
      isActive: admin.isActive,
      lastLoginAt: admin.lastLoginAt?.toISOString() ?? null,
      disabledAt: admin.disabledAt?.toISOString() ?? null,
      createdAt: admin.createdAt.toISOString(),
      recentActivity: activity.map((a) => ({
        id: a.publicId,
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        reason: a.reason,
        createdAt: a.createdAt.toISOString(),
      })),
    };
  },

  async createAdmin(
    input: { email: string; fullName: string; password: string; role: AdminRole; permissions?: Permission[] },
    actor: AuditActor,
    actorPermissions: readonly Permission[],
    requestId?: string,
  ) {
    const email = input.email.trim().toLowerCase();
    if (await AdminModel.findOne({ email }).select('publicId').lean()) {
      throw conflict('CONFLICT', 'An administrator with this email already exists.');
    }
    // Prevent granting permissions the creator doesn't possess
    if (input.permissions) {
      const granted = new Set(actorPermissions);
      if (input.permissions.some((p) => !granted.has(p))) {
        throw forbidden('FORBIDDEN', 'You cannot assign permissions you do not possess.');
      }
    }
    if (input.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      throw forbidden('FORBIDDEN', 'Only Super Admin may create another Super Admin.');
    }

    const admin = await AdminModel.create({
      publicId: crypto.randomUUID(),
      email,
      fullName: input.fullName,
      passwordHash: hashPassword(input.password),
      role: input.role,
      permissions: input.permissions ?? null,
      isActive: true,
    });

    await recordAudit({
      actorType: 'ADMIN',
      actorId: actor.adminId,
      actorRole: actor.role,
      action: 'ADMIN_CREATED',
      targetType: 'admin_user',
      targetId: admin.publicId,
      changes: { after: { email, fullName: input.fullName, role: input.role } },
      requestId,
    });

    return { id: admin.publicId, email: admin.email, fullName: admin.fullName, role: admin.role, isActive: admin.isActive };
  },

  async updateAdmin(
    id: string,
    input: { fullName?: string; role?: AdminRole; permissions?: Permission[] | null },
    actor: AuditActor,
    actorPermissions: readonly Permission[],
    requestId?: string,
  ) {
    const admin = await AdminModel.findOne({ publicId: id });
    if (!admin) throw notFound('NOT_FOUND', 'Admin user not found.');
    if (id === actor.adminId && input.role && input.role !== admin.role) {
      throw forbidden('FORBIDDEN', 'You cannot change your own role.');
    }
    if (input.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      throw forbidden('FORBIDDEN', 'Only Super Admin may assign SUPER_ADMIN.');
    }
    if (input.permissions) {
      const granted = new Set(actorPermissions);
      if (input.permissions.some((p) => !granted.has(p))) {
        throw forbidden('FORBIDDEN', 'You cannot assign permissions you do not possess.');
      }
    }
    if (admin.role === 'SUPER_ADMIN' && input.role && input.role !== 'SUPER_ADMIN') {
      const superCount = await AdminModel.countDocuments({ role: 'SUPER_ADMIN', isActive: true });
      if (superCount <= 1) {
        throw conflict('LAST_SUPER_ADMIN', 'Cannot demote the last active Super Admin.');
      }
    }

    if (input.fullName !== undefined) admin.fullName = input.fullName;
    if (input.role !== undefined) admin.role = input.role;
    if (input.permissions !== undefined) admin.permissions = input.permissions;
    await admin.save();

    await recordAudit({
      actorType: 'ADMIN',
      actorId: actor.adminId,
      actorRole: actor.role,
      action: 'ADMIN_UPDATED',
      targetType: 'admin_user',
      targetId: id,
      changes: { after: input },
      requestId,
    });

    return { id: admin.publicId, email: admin.email, fullName: admin.fullName, role: admin.role, isActive: admin.isActive };
  },

  async setAdminActive(id: string, isActive: boolean, actor: AuditActor, requestId?: string) {
    const admin = await AdminModel.findOne({ publicId: id });
    if (!admin) throw notFound('NOT_FOUND', 'Admin user not found.');
    if (!isActive) {
      if (id === actor.adminId) throw forbidden('FORBIDDEN', 'You cannot disable your own admin account.');
      if (admin.role === 'SUPER_ADMIN') {
        const activeSupers = await AdminModel.countDocuments({ role: 'SUPER_ADMIN', isActive: true });
        if (activeSupers <= 1) {
          throw conflict('LAST_SUPER_ADMIN', 'Cannot disable the last active Super Admin.');
        }
      }
    }

    admin.isActive = isActive;
    admin.disabledAt = isActive ? null : new Date();
    admin.disabledBy = isActive ? null : actor.adminId;
    await admin.save();

    if (!isActive) {
      await AdminSessionModel.updateMany(
        { adminId: id, revokedAt: null },
        { $set: { revokedAt: new Date(), revokeReason: 'ADMIN_DISABLED' } },
      );
    }

    await recordAudit({
      actorType: 'ADMIN',
      actorId: actor.adminId,
      actorRole: actor.role,
      action: isActive ? 'ADMIN_ENABLED' : 'ADMIN_DISABLED',
      targetType: 'admin_user',
      targetId: id,
      requestId,
    });

    return { id: admin.publicId, isActive };
  },

  async listRoles() {
    await ensureSystemRolesSeeded();
    const roles = await AdminRoleModel.find({}).sort({ isSystem: -1, key: 1 }).lean();
    return {
      items: roles.map((r) => ({
        id: String(r._id),
        key: r.key,
        name: r.name,
        description: r.description,
        permissions: r.permissions,
        isSystem: r.isSystem,
      })),
    };
  },

  async createRole(input: { key: string; name: string; description?: string; permissions: Permission[] }, actor: AuditActor, requestId?: string) {
    const exists = await AdminRoleModel.findOne({ key: input.key }).lean();
    if (exists) throw conflict('CONFLICT', 'A role with this key already exists.');
    const role = await AdminRoleModel.create({
      key: input.key,
      name: input.name,
      description: input.description ?? '',
      permissions: input.permissions,
      isSystem: false,
    });
    await recordAudit({
      actorType: 'ADMIN',
      actorId: actor.adminId,
      actorRole: actor.role,
      action: 'ROLE_CREATED',
      targetType: 'admin_role',
      targetId: role.key,
      changes: { after: input },
      requestId,
    });
    return { id: String(role._id), key: role.key, name: role.name, description: role.description, permissions: role.permissions, isSystem: role.isSystem };
  },

  async updateRole(id: string, input: { name?: string; description?: string; permissions?: Permission[] }, actor: AuditActor, requestId?: string) {
    const role = await AdminRoleModel.findOne({ $or: [{ key: id.toUpperCase() }, ...(id.match(/^[a-f0-9]{24}$/i) ? [{ _id: id }] : [])] });
    if (!role) throw notFound('NOT_FOUND', 'Role not found.');
    if (role.key === 'SUPER_ADMIN' && input.permissions) {
      throw badRequest('VALIDATION_ERROR', 'Super Admin permissions cannot be restricted.');
    }
    if (input.name !== undefined) role.name = input.name;
    if (input.description !== undefined) role.description = input.description;
    if (input.permissions !== undefined) role.permissions = input.permissions;
    await role.save();
    await recordAudit({
      actorType: 'ADMIN',
      actorId: actor.adminId,
      actorRole: actor.role,
      action: 'ROLE_UPDATED',
      targetType: 'admin_role',
      targetId: role.key,
      changes: { after: input },
      requestId,
    });
    return { id: String(role._id), key: role.key, name: role.name, description: role.description, permissions: role.permissions, isSystem: role.isSystem };
  },

  listPermissions: () => ({ items: [...PERMISSIONS] }),

  async listAuditLogs(params: {
    page: number;
    pageSize: number;
    search?: string;
    action?: string;
    actorId?: string;
    targetId?: string;
    from?: string;
    to?: string;
  }) {
    const filter: Record<string, unknown> = {};
    if (params.action && params.action !== 'ALL') filter.action = params.action;
    if (params.actorId) filter.actorId = params.actorId;
    if (params.targetId) filter.targetId = params.targetId;
    const createdAt = buildDateFilter(params.from, params.to);
    if (createdAt) filter.createdAt = createdAt;
    if (params.search) {
      const rx = new RegExp(escapeRegex(params.search), 'i');
      filter.$or = [{ action: rx }, { targetId: rx }, { actorId: rx }, { reason: rx }];
    }

    const skip = (params.page - 1) * params.pageSize;
    const [total, items] = await Promise.all([
      AuditLogModel.countDocuments(filter),
      AuditLogModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(params.pageSize).lean(),
    ]);

    return {
      items: items.map((a) => ({
        id: a.publicId,
        actorType: a.actorType,
        actorId: a.actorId,
        actorRole: a.actorRole,
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        scope: a.scope,
        reason: a.reason,
        changes: a.changes,
        outcome: a.outcome ?? 'SUCCESS',
        requestId: a.requestId,
        createdAt: a.createdAt.toISOString(),
      })),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  },

  async getAuditLogDetail(id: string) {
    const a = await AuditLogModel.findOne({ publicId: id }).lean();
    if (!a) throw notFound('NOT_FOUND', 'Audit log not found.');
    return {
      id: a.publicId,
      actorType: a.actorType,
      actorId: a.actorId,
      actorRole: a.actorRole,
      action: a.action,
      targetType: a.targetType,
      targetId: a.targetId,
      scope: a.scope,
      reason: a.reason,
      changes: a.changes,
      outcome: a.outcome ?? 'SUCCESS',
      requestId: a.requestId,
      createdAt: a.createdAt.toISOString(),
    };
  },

  async listAuthEvents(params: {
    page: number;
    pageSize: number;
    appType?: string;
    eventType?: string;
    outcome?: string;
    from?: string;
    to?: string;
    search?: string;
  }) {
    const filter: Record<string, unknown> = {};
    if (params.appType && params.appType !== 'ALL') filter.appType = params.appType;
    if (params.eventType && params.eventType !== 'ALL') filter.eventType = params.eventType;
    if (params.outcome && params.outcome !== 'ALL') filter.outcome = params.outcome;
    const createdAt = buildDateFilter(params.from, params.to);
    if (createdAt) filter.createdAt = createdAt;
    if (params.search) {
      const rx = new RegExp(escapeRegex(params.search), 'i');
      filter.$or = [{ userId: rx }, { maskedPhone: rx }, { reason: rx }, { requestId: rx }];
    }

    const skip = (params.page - 1) * params.pageSize;
    const [total, items] = await Promise.all([
      AuthEventModel.countDocuments(filter),
      AuthEventModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(params.pageSize).lean(),
    ]);

    return {
      items: items.map((e) => ({
        id: e.publicId,
        eventType: e.eventType,
        appType: e.appType,
        userId: e.userId,
        maskedPhone: e.maskedPhone,
        outcome: e.outcome,
        reason: e.reason,
        ipAddress: e.ipAddress,
        requestId: e.requestId,
        createdAt: e.createdAt.toISOString(),
      })),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  },

  async getSystemHealth() {
    const env = getEnv();
    const start = Date.now();
    const [mongo, redis] = await Promise.all([checkMongoHealth(), checkRedisHealth()]);
    const mem = process.memoryUsage();
    return {
      status: mongo.status === 'up' && redis.status === 'up' ? 'healthy' : 'degraded',
      uptimeSeconds: Math.floor(process.uptime()),
      apiVersion: '1.0.0',
      environment: env.NODE_ENV,
      otpDeliveryMode: env.OTP_DELIVERY_MODE,
      smsProviderStatus: env.OTP_DELIVERY_MODE === 'sms' ? 'configured' : 'not_configured',
      services: {
        backend: { status: 'healthy', latencyMs: Date.now() - start },
        mongodb: { status: mongo.status === 'up' ? 'healthy' : 'unavailable', latencyMs: mongo.latencyMs ?? null },
        redis: { status: redis.status === 'up' ? 'healthy' : 'unavailable', latencyMs: redis.latencyMs ?? null },
      },
      memory: {
        rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
        heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
        heapTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
      },
      checkedAt: new Date().toISOString(),
    };
  },

  async getSettings() {
    const env = getEnv();
    let doc = await SystemSettingModel.findOne({ key: 'global' }).lean();
    if (!doc) {
      await SystemSettingModel.create({ key: 'global' });
      doc = await SystemSettingModel.findOne({ key: 'global' }).lean();
    }
    return {
      editable: {
        appDisplayName: doc?.appDisplayName ?? 'Taxi Booking Platform',
        supportEmail: doc?.supportEmail ?? 'support@example.com',
        supportPhone: doc?.supportPhone ?? '',
        timezone: doc?.timezone ?? 'Asia/Kolkata',
        dateFormat: doc?.dateFormat ?? 'DD MMM YYYY',
        retentionDays: doc?.retentionDays ?? 30,
        updatedAt: doc?.updatedAt?.toISOString() ?? null,
      },
      policiesReadOnly: {
        accessTokenTtlSeconds: env.AUTH_ACCESS_TTL_SECONDS,
        refreshTokenTtlSeconds: env.AUTH_REFRESH_TTL_SECONDS,
        otpExpirySeconds: env.OTP_EXPIRY_SECONDS,
        otpResendSeconds: env.OTP_RESEND_SECONDS,
        otpMaxAttempts: env.OTP_MAX_ATTEMPTS,
        otpDeliveryMode: env.OTP_DELIVERY_MODE,
        consoleOtpEnabledInEnv: env.NODE_ENV === 'development' && env.OTP_DELIVERY_MODE === 'console',
      },
    };
  },

  async updateSettings(
    input: Partial<{
      appDisplayName: string;
      supportEmail: string;
      supportPhone: string;
      timezone: string;
      dateFormat: string;
      retentionDays: number;
    }>,
    actor: AuditActor,
    requestId?: string,
  ) {
    await SystemSettingModel.updateOne(
      { key: 'global' },
      { $set: { ...input, updatedBy: actor.adminId }, $setOnInsert: { key: 'global' } },
      { upsert: true },
    );
    await recordAudit({
      actorType: 'ADMIN',
      actorId: actor.adminId,
      actorRole: actor.role,
      action: 'SETTINGS_UPDATED',
      targetType: 'system_settings',
      targetId: 'global',
      changes: { after: input },
      requestId,
    });
    return this.getSettings();
  },
};
