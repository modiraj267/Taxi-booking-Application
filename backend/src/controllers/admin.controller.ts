import type { Request, Response } from 'express';
import { getEnv } from '../config/env';
import { adminService } from '../services/admin.service';
import { parseCookieHeader } from '../utils/crypto';
import { unauthorized } from '../utils/errors';

export const adminController = {
  async login(req: Request, res: Response) {
    const env = getEnv();
    const result = await adminService.login(req.body.email, req.body.password, req.ip ?? '127.0.0.1', req.requestId);
    const secure = adminService.isSecureCookie();

    res.cookie(env.ADMIN_COOKIE_NAME, result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: env.ADMIN_ACCESS_TTL_SECONDS * 1000,
    });
    res.cookie(`${env.ADMIN_COOKIE_NAME}_rt`, result.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: `${env.API_PREFIX}/admin/auth`,
      maxAge: env.ADMIN_REFRESH_TTL_SECONDS * 1000,
    });

    res.status(200).json(result);
  },

  async refresh(req: Request, res: Response) {
    const env = getEnv();
    const cookies = parseCookieHeader(req.headers.cookie);
    const rt = req.body.refreshToken ?? cookies[`${env.ADMIN_COOKIE_NAME}_rt`];
    if (!rt) throw unauthorized('UNAUTHORIZED', 'Admin refresh token is required.');

    const result = await adminService.refresh(rt);
    const secure = adminService.isSecureCookie();
    res.cookie(env.ADMIN_COOKIE_NAME, result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: env.ADMIN_ACCESS_TTL_SECONDS * 1000,
    });
    res.status(200).json(result);
  },

  logout(_req: Request, res: Response) {
    const env = getEnv();
    res.clearCookie(env.ADMIN_COOKIE_NAME, { path: '/' });
    res.clearCookie(`${env.ADMIN_COOKIE_NAME}_rt`, { path: `${env.API_PREFIX}/admin/auth` });
    res.status(204).send();
  },

  me(req: Request, res: Response) {
    res.status(200).json({
      admin: {
        id: req.adminAuth!.adminId,
        email: req.adminAuth!.email,
        fullName: req.adminAuth!.fullName,
        role: req.adminAuth!.role,
      },
    });
  },

  async dashboard(req: Request, res: Response) {
    const days = Number(req.query.days ?? 14);
    res.status(200).json(await adminService.getDashboard(Number.isFinite(days) ? days : 14));
  },

  async listCustomers(req: Request, res: Response) {
    const q = req.query as unknown as { page: number; pageSize: number; search?: string; status?: string };
    res.status(200).json(await adminService.listCustomers(q));
  },

  async getCustomer(req: Request, res: Response) {
    res.status(200).json(await adminService.getCustomerDetail(String(req.params.id)));
  },

  async listDrivers(req: Request, res: Response) {
    const q = req.query as unknown as { page: number; pageSize: number; search?: string; status?: string };
    res.status(200).json(await adminService.listDrivers(q));
  },

  async getDriver(req: Request, res: Response) {
    res.status(200).json(await adminService.getDriverDetail(String(req.params.id)));
  },
};
