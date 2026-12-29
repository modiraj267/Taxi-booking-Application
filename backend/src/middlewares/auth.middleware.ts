import type { NextFunction, Request, Response } from 'express';
import { getEnv } from '../config/env';
import type { AdminRole, AppType } from '../constants';
import { AdminModel, SessionModel, UserModel } from '../models';
import { tokenService } from '../services/token.service';
import { parseCookieHeader } from '../utils/crypto';
import { forbidden, unauthorized } from '../utils/errors';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId?: string;
      auth?: {
        userId: string;
        sessionId: string;
        appType: AppType;
      };
      adminAuth?: {
        adminId: string;
        email: string;
        fullName: string;
        role: AdminRole;
      };
    }
  }
}

export async function authenticateMobile(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw unauthorized('UNAUTHORIZED', 'Missing Bearer access token.');
    }
    const token = header.slice('Bearer '.length).trim();
    const claims = tokenService.verifyAccessToken(token);

    const session = await SessionModel.findOne({
      publicId: claims.sid,
      userId: claims.sub,
      appType: claims.app,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .select('publicId userId appType')
      .lean<{ publicId: string; userId: string; appType: AppType }>();

    if (!session) {
      throw unauthorized('SESSION_REVOKED', 'Session is expired or revoked.');
    }

    // Optional cross-app guard: if caller sends X-App-Type header, it MUST match session appType!
    const headerApp = req.headers['x-app-type'];
    if (typeof headerApp === 'string' && headerApp.toUpperCase() !== session.appType) {
      throw forbidden('APP_MISMATCH', 'This session cannot be used across different applications.');
    }

    const user = await UserModel.findOne({ publicId: claims.sub })
      .select('publicId accountStatus roles')
      .lean<{ publicId: string; accountStatus: string; roles: string[] }>();

    if (!user || user.accountStatus !== 'ACTIVE') {
      throw forbidden('ACCOUNT_RESTRICTED', 'This account is restricted. Contact support.');
    }

    if (!user.roles.includes(session.appType)) {
      throw forbidden('FORBIDDEN', `Account is not enrolled for the ${session.appType} application.`);
    }

    req.auth = {
      userId: session.userId,
      sessionId: session.publicId,
      appType: session.appType,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export async function authenticateAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const env = getEnv();
    const bearer = req.headers.authorization;
    const cookies = parseCookieHeader(req.headers.cookie);

    const token =
      typeof bearer === 'string' && bearer.startsWith('Bearer ')
        ? bearer.slice('Bearer '.length).trim()
        : cookies[env.ADMIN_COOKIE_NAME];

    if (!token) {
      throw unauthorized('UNAUTHORIZED', 'Admin authentication required.');
    }

    const claims = tokenService.verifyAdminAccessToken(token);
    const admin = await AdminModel.findOne({ publicId: claims.sub, isActive: true })
      .select('publicId email fullName role')
      .lean<{ publicId: string; email: string; fullName: string; role: AdminRole }>();

    if (!admin) {
      throw unauthorized('UNAUTHORIZED', 'Admin account is inactive or missing.');
    }

    req.adminAuth = {
      adminId: admin.publicId,
      email: admin.email,
      fullName: admin.fullName,
      role: admin.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}
