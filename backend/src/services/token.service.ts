import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env';
import type { AdminRole, AppType } from '../constants';
import { serviceUnavailable, unauthorized } from '../utils/errors';

export interface MobileAccessClaims {
  sub: string;
  sid: string;
  app: AppType;
  iss: string;
  aud: string;
  exp: number;
  iat: number;
}

export interface AdminAccessClaims {
  sub: string;
  role: AdminRole;
  scope: 'admin';
  iss: string;
  exp: number;
  iat: number;
}

export interface AdminRefreshClaims {
  sub: string;
  jti: string;
  scope: 'admin-refresh';
  iss: string;
  exp: number;
  iat: number;
}

function getAccessSecret(): string {
  const s = getEnv().JWT_ACCESS_SECRET;
  if (!s || s.length < 32) throw serviceUnavailable('SERVICE_UNAVAILABLE', 'JWT access secret not configured.');
  return s;
}

function getRefreshSecret(): string {
  const s = getEnv().JWT_REFRESH_SECRET;
  if (!s || s.length < 32) throw serviceUnavailable('SERVICE_UNAVAILABLE', 'JWT refresh secret not configured.');
  return s;
}

export const tokenService = {
  getAccessTtlSeconds: () => getEnv().AUTH_ACCESS_TTL_SECONDS,
  getAdminAccessTtlSeconds: () => getEnv().ADMIN_ACCESS_TTL_SECONDS,

  signAccessToken(userId: string, sessionId: string, appType: AppType): string {
    const env = getEnv();
    return jwt.sign({ sid: sessionId, app: appType }, getAccessSecret(), {
      algorithm: 'HS256',
      subject: userId,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: env.AUTH_ACCESS_TTL_SECONDS,
    });
  },

  verifyAccessToken(token: string): MobileAccessClaims {
    const env = getEnv();
    try {
      const decoded = jwt.verify(token, getAccessSecret(), {
        algorithms: ['HS256'],
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
      }) as Partial<MobileAccessClaims>;
      if (
        typeof decoded.sub !== 'string' ||
        typeof decoded.sid !== 'string' ||
        (decoded.app !== 'CUSTOMER' && decoded.app !== 'DRIVER')
      ) {
        throw new Error('Malformed mobile token claims');
      }
      return decoded as MobileAccessClaims;
    } catch {
      throw unauthorized('UNAUTHORIZED', 'Invalid or expired access token.');
    }
  },

  signAdminTokens(adminId: string, role: AdminRole, jti: string) {
    const env = getEnv();
    const accessToken = jwt.sign({ role, scope: 'admin' }, getAccessSecret(), {
      algorithm: 'HS256',
      subject: adminId,
      issuer: env.JWT_ISSUER,
      expiresIn: env.ADMIN_ACCESS_TTL_SECONDS,
    });
    const refreshToken = jwt.sign({ jti, scope: 'admin-refresh' }, getRefreshSecret(), {
      algorithm: 'HS256',
      subject: adminId,
      issuer: env.JWT_ISSUER,
      expiresIn: env.ADMIN_REFRESH_TTL_SECONDS,
    });
    return { accessToken, refreshToken, expiresIn: env.ADMIN_ACCESS_TTL_SECONDS };
  },

  verifyAdminAccessToken(token: string): AdminAccessClaims {
    try {
      const decoded = jwt.verify(token, getAccessSecret(), {
        algorithms: ['HS256'],
        issuer: getEnv().JWT_ISSUER,
      }) as Partial<AdminAccessClaims>;
      if (decoded.scope !== 'admin' || typeof decoded.sub !== 'string' || typeof decoded.role !== 'string') {
        throw new Error('Invalid admin token');
      }
      return decoded as AdminAccessClaims;
    } catch {
      throw unauthorized('UNAUTHORIZED', 'Invalid or expired admin session.');
    }
  },

  verifyAdminRefreshToken(token: string): AdminRefreshClaims {
    try {
      const decoded = jwt.verify(token, getRefreshSecret(), {
        algorithms: ['HS256'],
        issuer: getEnv().JWT_ISSUER,
      }) as Partial<AdminRefreshClaims>;
      if (decoded.scope !== 'admin-refresh' || typeof decoded.sub !== 'string' || typeof decoded.jti !== 'string') {
        throw new Error('Invalid admin refresh token');
      }
      return decoded as AdminRefreshClaims;
    } catch {
      throw unauthorized('UNAUTHORIZED', 'Invalid or expired admin refresh token.');
    }
  },
};
