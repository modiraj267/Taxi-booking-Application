import type { NextFunction, Request, Response } from 'express';
import type { AdminRole, AppType } from '../constants';
import { forbidden, unauthorized } from '../utils/errors';

export function requireAppType(appType: AppType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(unauthorized('UNAUTHORIZED', 'Authentication required.'));
      return;
    }
    if (req.auth.appType !== appType) {
      next(forbidden('APP_MISMATCH', `This endpoint requires a ${appType} app session.`));
      return;
    }
    next();
  };
}

export function requireAdminRoles(...roles: AdminRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.adminAuth) {
      next(unauthorized('UNAUTHORIZED', 'Admin authentication required.'));
      return;
    }
    if (!roles.includes(req.adminAuth.role)) {
      next(forbidden('FORBIDDEN', 'Insufficient admin permissions.'));
      return;
    }
    next();
  };
}
