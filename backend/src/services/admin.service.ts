import crypto from 'node:crypto';
import { getEnv } from '../config/env';
import { getConnectedRedis, getRedisPrefix } from '../config/redis';
import type { AdminRole } from '../constants';
import { AdminModel, AuditLogModel, CustomerModel, DriverModel, UserModel } from '../models';
import { sha256Hex, verifyPassword } from '../utils/crypto';
import { notFound, tooManyRequests, unauthorized } from '../utils/errors';
import { escapeRegex, maskPhoneNumber } from '../utils/formatters';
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

export const adminService = {
  async login(emailRaw: string, password: string, ip: string, requestId?: string) {
    const email = emailRaw.trim().toLowerCase();
    const rateKey = await checkRateLimit(email, ip || 'loopback');

    const admin = await AdminModel.findOne({ email }).select('+passwordHash publicId email fullName role isActive');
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

    admin.lastLoginAt = new Date();
    await admin.save();

    const jti = crypto.randomUUID();
    const tokens = tokenService.signAdminTokens(admin.publicId, admin.role as AdminRole, jti);

    await AuditLogModel.create({
      publicId: crypto.randomUUID(),
      actorType: 'ADMIN',
      actorId: admin.publicId,
      action: 'ADMIN_LOGIN',
      targetType: 'admin_user',
      targetId: admin.publicId,
      requestId: requestId ?? null,
    });

    return {
      ...tokens,
      admin: {
        id: admin.publicId,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role as AdminRole,
      },
    };
  },

  async refresh(refreshToken: string) {
    const claims = tokenService.verifyAdminRefreshToken(refreshToken);
    const admin = await AdminModel.findOne({ publicId: claims.sub, isActive: true })
      .select('publicId email fullName role')
      .lean<{ publicId: string; email: string; fullName: string; role: AdminRole }>();
    if (!admin) throw unauthorized('UNAUTHORIZED', 'Admin account is inactive or missing.');
    const jti = crypto.randomUUID();
    return {
      ...tokenService.signAdminTokens(admin.publicId, admin.role, jti),
      admin: {
        id: admin.publicId,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
      },
    };
  },

  isSecureCookie: () => getEnv().NODE_ENV === 'production',

  async getDashboard(daysRaw = 14) {
    const days = Math.min(90, Math.max(7, Math.floor(daysRaw)));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalCustomers,
      totalDrivers,
      recentCustomers,
      recentDrivers,
      registrationTrend,
    ] = await Promise.all([
      UserModel.countDocuments({}),
      CustomerModel.countDocuments({}),
      DriverModel.countDocuments({}),
      CustomerModel.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .lean<Array<{ userId: string; fullName: string | null; isProfileComplete: boolean; createdAt: Date }>>(),
      DriverModel.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .lean<Array<{ userId: string; fullName: string | null; city: string | null; verificationStatus: string; isProfileComplete: boolean; createdAt: Date }>>(),
      UserModel.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const userIds = [...new Set([...recentCustomers.map((c) => c.userId), ...recentDrivers.map((d) => d.userId)])];
    const users = await UserModel.find({ publicId: { $in: userIds } })
      .select('publicId phoneE164 accountStatus')
      .lean<Array<{ publicId: string; phoneE164: string; accountStatus: string }>>();
    const userMap = new Map(users.map((u) => [u.publicId, u]));

    return {
      metrics: {
        totalUsers,
        totalCustomers,
        totalDrivers,
      },
      registrationTrend: registrationTrend.map((r: { _id: string; count: number }) => ({
        date: r._id,
        count: r.count,
      })),
      recentCustomers: recentCustomers.map((c) => {
        const u = userMap.get(c.userId);
        return {
          id: c.userId,
          fullName: c.fullName ?? 'Unnamed',
          maskedPhone: u ? maskPhoneNumber(u.phoneE164) : '—',
          accountStatus: u?.accountStatus ?? 'ACTIVE',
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
          verificationStatus: d.verificationStatus,
          isProfileComplete: d.isProfileComplete,
          createdAt: d.createdAt.toISOString(),
        };
      }),
      generatedAt: new Date().toISOString(),
    };
  },

  async listCustomers(params: { page: number; pageSize: number; search?: string; status?: string }) {
    const custFilter: Record<string, unknown> = {};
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
        .lean<Array<{ userId: string; fullName: string | null; email: string | null; isProfileComplete: boolean; createdAt: Date }>>(),
    ]);

    const userIds = profiles.map((p) => p.userId);
    const users = await UserModel.find({ publicId: { $in: userIds } })
      .select('publicId phoneE164 roles accountStatus')
      .lean<Array<{ publicId: string; phoneE164: string; roles: string[]; accountStatus: string }>>();
    const userMap = new Map(users.map((u) => [u.publicId, u]));

    let items = profiles.map((p) => {
      const u = userMap.get(p.userId);
      return {
        id: p.userId,
        fullName: p.fullName,
        email: p.email,
        maskedPhone: u ? maskPhoneNumber(u.phoneE164) : '—',
        roles: u?.roles ?? ['CUSTOMER'],
        accountStatus: u?.accountStatus ?? 'ACTIVE',
        isProfileComplete: p.isProfileComplete,
        createdAt: p.createdAt.toISOString(),
      };
    });
    if (params.status && params.status !== 'ALL') {
      items = items.filter((i) => i.accountStatus === params.status);
    }
    return { items, total, page: params.page, pageSize: params.pageSize };
  },

  async getCustomerDetail(id: string) {
    const [user, profile] = await Promise.all([
      UserModel.findOne({ publicId: id }).lean<{
        publicId: string;
        phoneE164: string;
        fullName: string | null;
        email: string | null;
        roles: string[];
        accountStatus: string;
        phoneVerifiedAt: Date | null;
        createdAt: Date;
        updatedAt: Date;
      }>(),
      CustomerModel.findOne({ userId: id }).lean<{
        fullName: string | null;
        email: string | null;
        isProfileComplete: boolean;
        createdAt: Date;
      }>(),
    ]);
    if (!user || !profile) throw notFound('NOT_FOUND', 'Customer not found.');
    return {
      id: user.publicId,
      fullName: profile.fullName ?? user.fullName,
      email: profile.email ?? user.email,
      maskedPhone: maskPhoneNumber(user.phoneE164),
      roles: user.roles,
      accountStatus: user.accountStatus,
      isProfileComplete: profile.isProfileComplete,
      phoneVerifiedAt: user.phoneVerifiedAt?.toISOString() ?? null,
      createdAt: profile.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  },

  async listDrivers(params: { page: number; pageSize: number; search?: string; status?: string }) {
    const drvFilter: Record<string, unknown> = {};
    if (params.status && params.status !== 'ALL') drvFilter.verificationStatus = params.status;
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
        .lean<
          Array<{
            userId: string;
            fullName: string | null;
            email: string | null;
            city: string | null;
            isProfileComplete: boolean;
            verificationStatus: string;
            isVerified: boolean;
            createdAt: Date;
          }>
        >(),
    ]);
    const userIds = profiles.map((p) => p.userId);
    const users = await UserModel.find({ publicId: { $in: userIds } })
      .select('publicId phoneE164 roles accountStatus')
      .lean<Array<{ publicId: string; phoneE164: string; roles: string[]; accountStatus: string }>>();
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
          accountStatus: u?.accountStatus ?? 'ACTIVE',
          isProfileComplete: p.isProfileComplete,
          verificationStatus: p.verificationStatus,
          isVerified: p.isVerified,
          createdAt: p.createdAt.toISOString(),
        };
      }),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  },

  async getDriverDetail(id: string) {
    const [user, profile] = await Promise.all([
      UserModel.findOne({ publicId: id }).lean<{
        publicId: string;
        phoneE164: string;
        fullName: string | null;
        email: string | null;
        roles: string[];
        accountStatus: string;
        phoneVerifiedAt: Date | null;
        createdAt: Date;
        updatedAt: Date;
      }>(),
      DriverModel.findOne({ userId: id }).lean<{
        fullName: string | null;
        email: string | null;
        city: string | null;
        isProfileComplete: boolean;
        verificationStatus: string;
        isVerified: boolean;
        isOperational: boolean;
        createdAt: Date;
      }>(),
    ]);
    if (!user || !profile) throw notFound('NOT_FOUND', 'Driver not found.');
    return {
      id: user.publicId,
      fullName: profile.fullName ?? user.fullName,
      email: profile.email ?? user.email,
      city: profile.city,
      maskedPhone: maskPhoneNumber(user.phoneE164),
      roles: user.roles,
      accountStatus: user.accountStatus,
      isProfileComplete: profile.isProfileComplete,
      verificationStatus: profile.verificationStatus,
      isVerified: profile.isVerified,
      isOperational: profile.isOperational,
      phoneVerifiedAt: user.phoneVerifiedAt?.toISOString() ?? null,
      createdAt: profile.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  },
};
