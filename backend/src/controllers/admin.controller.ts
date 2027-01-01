import type { Request, Response } from 'express';
import { getEnv } from '../config/env';
import type { ActionScope } from '../constants';
import { adminService } from '../services/admin.service';
import { recordAudit } from '../services/audit.service';
import { lifecycleService } from '../services/lifecycle.service';
import { reportsService } from '../services/reports.service';
import { parseCookieHeader } from '../utils/crypto';
import { unauthorized } from '../utils/errors';

function actorFrom(req: Request) {
  return {
    adminId: req.adminAuth!.adminId,
    role: req.adminAuth!.role,
    email: req.adminAuth!.email,
  };
}

export const adminController = {
  async login(req: Request, res: Response) {
    const env = getEnv();
    const result = await adminService.login(
      req.body.email,
      req.body.password,
      req.ip ?? '127.0.0.1',
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
      req.requestId,
    );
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
    if (result.refreshToken) {
      res.cookie(`${env.ADMIN_COOKIE_NAME}_rt`, result.refreshToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure,
        path: `${env.API_PREFIX}/admin/auth`,
        maxAge: env.ADMIN_REFRESH_TTL_SECONDS * 1000,
      });
    }
    res.status(200).json(result);
  },

  async logout(req: Request, res: Response) {
    const env = getEnv();
    const cookies = parseCookieHeader(req.headers.cookie);
    await adminService.logout(cookies[`${env.ADMIN_COOKIE_NAME}_rt`], req.adminAuth?.adminId, req.requestId);
    res.clearCookie(env.ADMIN_COOKIE_NAME, { path: '/' });
    res.clearCookie(`${env.ADMIN_COOKIE_NAME}_rt`, { path: `${env.API_PREFIX}/admin/auth` });
    res.status(204).send();
  },

  async logoutAll(req: Request, res: Response) {
    const out = await adminService.logoutAllAdminSessions(req.adminAuth!.adminId, actorFrom(req), req.requestId);
    const env = getEnv();
    res.clearCookie(env.ADMIN_COOKIE_NAME, { path: '/' });
    res.clearCookie(`${env.ADMIN_COOKIE_NAME}_rt`, { path: `${env.API_PREFIX}/admin/auth` });
    res.status(200).json({ success: true, data: out });
  },

  async reauthenticate(req: Request, res: Response) {
    const out = await adminService.reauthenticate(
      req.adminAuth!.adminId,
      req.body.password,
      req.ip ?? '127.0.0.1',
      req.requestId,
    );
    res.status(200).json({ success: true, data: out });
  },

  async changePassword(req: Request, res: Response) {
    const out = await adminService.changePassword(
      req.adminAuth!.adminId,
      req.body.currentPassword,
      req.body.newPassword,
      req.requestId,
    );
    res.status(200).json({ success: true, message: 'Password updated successfully.', data: out });
  },

  me(req: Request, res: Response) {
    res.status(200).json({
      admin: {
        id: req.adminAuth!.adminId,
        email: req.adminAuth!.email,
        fullName: req.adminAuth!.fullName,
        role: req.adminAuth!.role,
        permissions: req.adminAuth!.permissions,
      },
    });
  },

  async dashboard(req: Request, res: Response) {
    const days = Number(req.query.days ?? 14);
    res.status(200).json(
      await adminService.getDashboard({
        days: Number.isFinite(days) ? days : 14,
        from: typeof req.query.from === 'string' ? req.query.from : undefined,
        to: typeof req.query.to === 'string' ? req.query.to : undefined,
      }),
    );
  },

  async listUsers(req: Request, res: Response) {
    const q = req.query as unknown as Record<string, string | number | undefined>;
    res.status(200).json(
      await adminService.listUsers({
        page: Number(q.page ?? 1),
        pageSize: Number(q.pageSize ?? 20),
        search: q.search as string | undefined,
        status: q.status as string | undefined,
        role: q.role as string | undefined,
        from: q.from as string | undefined,
        to: q.to as string | undefined,
        sortBy: q.sortBy as string | undefined,
        sortDir: q.sortDir as 'asc' | 'desc' | undefined,
        excludeDeleted: !q.status || q.status === 'ALL',
      }),
    );
  },

  async listBlockedUsers(req: Request, res: Response) {
    const q = req.query as unknown as Record<string, string | number | undefined>;
    res.status(200).json(
      await adminService.listUsers({
        page: Number(q.page ?? 1),
        pageSize: Number(q.pageSize ?? 20),
        search: q.search as string | undefined,
        status: 'BLOCKED',
      }),
    );
  },

  async listSuspendedUsers(req: Request, res: Response) {
    const q = req.query as unknown as Record<string, string | number | undefined>;
    res.status(200).json(
      await adminService.listUsers({
        page: Number(q.page ?? 1),
        pageSize: Number(q.pageSize ?? 20),
        search: q.search as string | undefined,
        status: 'SUSPENDED',
      }),
    );
  },

  async listDeletedUsers(req: Request, res: Response) {
    const q = req.query as unknown as Record<string, string | number | undefined>;
    res.status(200).json(
      await adminService.listUsers({
        page: Number(q.page ?? 1),
        pageSize: Number(q.pageSize ?? 20),
        search: q.search as string | undefined,
        status: 'DELETED',
        from: q.from as string | undefined,
        to: q.to as string | undefined,
      }),
    );
  },

  async getUser(req: Request, res: Response) {
    res.status(200).json(await adminService.getUserDetail(String(req.params.id)));
  },

  async updateUser(req: Request, res: Response) {
    res.status(200).json(
      await adminService.updateUser(String(req.params.id), req.body, actorFrom(req), req.requestId, 'GLOBAL'),
    );
  },

  async blockUser(req: Request, res: Response) {
    const data = await lifecycleService.blockAccount({
      userId: String(req.params.id),
      scope: req.body.scope,
      reason: req.body.reason,
      internalNote: req.body.internalNote,
      actor: actorFrom(req),
      requestId: req.requestId,
    });
    res.status(200).json({ success: true, message: 'Account blocked successfully.', data });
  },

  async unblockUser(req: Request, res: Response) {
    const data = await lifecycleService.unblockAccount({
      userId: String(req.params.id),
      scope: req.body.scope,
      reason: req.body.reason,
      actor: actorFrom(req),
      requestId: req.requestId,
    });
    res.status(200).json({ success: true, message: 'Account unblocked successfully.', data });
  },

  async suspendUser(req: Request, res: Response) {
    const data = await lifecycleService.suspendAccount({
      userId: String(req.params.id),
      scope: req.body.scope,
      reason: req.body.reason,
      suspendedUntil: new Date(req.body.suspendedUntil),
      internalNote: req.body.internalNote,
      actor: actorFrom(req),
      requestId: req.requestId,
    });
    res.status(200).json({ success: true, message: 'Account suspended successfully.', data });
  },

  async unsuspendUser(req: Request, res: Response) {
    const data = await lifecycleService.unsuspendAccount({
      userId: String(req.params.id),
      scope: req.body.scope,
      reason: req.body.reason,
      actor: actorFrom(req),
      requestId: req.requestId,
    });
    res.status(200).json({ success: true, message: 'Account unsuspended successfully.', data });
  },

  async softDeleteUser(req: Request, res: Response) {
    const data = await lifecycleService.softDeleteAccount({
      userId: String(req.params.id),
      scope: req.body.scope,
      reason: req.body.reason,
      actor: actorFrom(req),
      requestId: req.requestId,
    });
    res.status(200).json({ success: true, message: 'Account moved to Deleted Accounts.', data });
  },

  async restoreUser(req: Request, res: Response) {
    const data = await lifecycleService.restoreAccount({
      userId: String(req.params.id),
      scope: req.body.scope,
      reason: req.body.reason,
      actor: actorFrom(req),
      requestId: req.requestId,
    });
    res.status(200).json({ success: true, message: 'Account restored. User must sign in again.', data });
  },

  async inspectPermanentDelete(req: Request, res: Response) {
    const scope = (typeof req.query.scope === 'string' ? req.query.scope.toUpperCase() : 'GLOBAL') as ActionScope;
    const safeScope: ActionScope = scope === 'CUSTOMER' || scope === 'DRIVER' ? scope : 'GLOBAL';
    res.status(200).json(await lifecycleService.inspectPermanentDelete(String(req.params.id), safeScope));
  },

  async permanentDeleteUser(req: Request, res: Response) {
    const data = await lifecycleService.permanentDeleteAccount({
      userId: String(req.params.id),
      scope: req.body.scope,
      reason: req.body.reason,
      actor: actorFrom(req),
      requestId: req.requestId,
    });
    res.status(200).json({ success: true, message: 'Account permanently deleted.', data });
  },

  async bulkAction(req: Request, res: Response) {
    const data = await lifecycleService.bulkAction({
      userIds: req.body.userIds,
      action: req.body.action,
      scope: req.body.scope,
      reason: req.body.reason,
      suspendedUntil: req.body.suspendedUntil ? new Date(req.body.suspendedUntil) : undefined,
      actor: actorFrom(req),
      requestId: req.requestId,
    });
    res.status(200).json({ success: true, message: `Processed ${data.succeededCount}/${data.requestedCount} account(s).`, data });
  },

  async listCustomers(req: Request, res: Response) {
    const q = req.query as unknown as { page: number; pageSize: number; search?: string; status?: string };
    res.status(200).json(await adminService.listCustomers(q));
  },

  async getCustomer(req: Request, res: Response) {
    res.status(200).json(await adminService.getCustomerDetail(String(req.params.id)));
  },

  async updateCustomer(req: Request, res: Response) {
    res.status(200).json(
      await adminService.updateUser(String(req.params.id), req.body, actorFrom(req), req.requestId, 'CUSTOMER'),
    );
  },

  async listDrivers(req: Request, res: Response) {
    const q = req.query as unknown as { page: number; pageSize: number; search?: string; status?: string };
    res.status(200).json(await adminService.listDrivers(q));
  },

  async getDriver(req: Request, res: Response) {
    res.status(200).json(await adminService.getDriverDetail(String(req.params.id)));
  },

  async reviewDriver(req: Request, res: Response) {
    res.json(await adminService.reviewDriver(String(req.params.id), req.body, actorFrom(req), req.requestId));
  },

  async updateDriver(req: Request, res: Response) {
    res.status(200).json(
      await adminService.updateUser(String(req.params.id), req.body, actorFrom(req), req.requestId, 'DRIVER'),
    );
  },

  async listSessions(req: Request, res: Response) {
    const q = req.query as unknown as Record<string, string | number | undefined>;
    res.status(200).json(
      await adminService.listSessions({
        page: Number(q.page ?? 1),
        pageSize: Number(q.pageSize ?? 20),
        appType: q.appType as string | undefined,
        activeOnly: q.activeOnly === 'true',
      }),
    );
  },

  async revokeSession(req: Request, res: Response) {
    const data = await adminService.revokeSession(
      String(req.params.id),
      req.body.type ?? 'MOBILE',
      req.body.reason ?? 'Revoked by administrator',
      actorFrom(req),
      req.requestId,
    );
    res.status(200).json({ success: true, message: 'Session revoked.', data });
  },

  async revokeUserSessions(req: Request, res: Response) {
    const data = await adminService.revokeUserSessions(
      String(req.params.id),
      req.body.scope ?? 'GLOBAL',
      req.body.reason ?? 'Revoked by administrator',
      actorFrom(req),
      req.requestId,
    );
    res.status(200).json({ success: true, message: `Revoked ${data.revokedCount} active session(s).`, data });
  },

  async listAdmins(_req: Request, res: Response) {
    res.status(200).json(await adminService.listAdmins());
  },

  async getAdmin(req: Request, res: Response) {
    res.status(200).json(await adminService.getAdminDetail(String(req.params.id)));
  },

  async createAdmin(req: Request, res: Response) {
    const data = await adminService.createAdmin(
      req.body,
      actorFrom(req),
      req.adminAuth!.permissions,
      req.requestId,
    );
    res.status(201).json({ success: true, message: 'Administrator created.', data });
  },

  async updateAdmin(req: Request, res: Response) {
    const data = await adminService.updateAdmin(
      String(req.params.id),
      req.body,
      actorFrom(req),
      req.adminAuth!.permissions,
      req.requestId,
    );
    res.status(200).json({ success: true, message: 'Administrator updated.', data });
  },

  async disableAdmin(req: Request, res: Response) {
    const data = await adminService.setAdminActive(String(req.params.id), false, actorFrom(req), req.requestId);
    res.status(200).json({ success: true, message: 'Administrator disabled.', data });
  },

  async enableAdmin(req: Request, res: Response) {
    const data = await adminService.setAdminActive(String(req.params.id), true, actorFrom(req), req.requestId);
    res.status(200).json({ success: true, message: 'Administrator enabled.', data });
  },

  async listRoles(_req: Request, res: Response) {
    res.status(200).json(await adminService.listRoles());
  },

  async createRole(req: Request, res: Response) {
    const data = await adminService.createRole(req.body, actorFrom(req), req.requestId);
    res.status(201).json({ success: true, message: 'Role created.', data });
  },

  async updateRole(req: Request, res: Response) {
    const data = await adminService.updateRole(String(req.params.id), req.body, actorFrom(req), req.requestId);
    res.status(200).json({ success: true, message: 'Role updated.', data });
  },

  listPermissions(_req: Request, res: Response) {
    res.status(200).json(adminService.listPermissions());
  },

  async listAuditLogs(req: Request, res: Response) {
    const q = req.query as unknown as Record<string, string | number | undefined>;
    res.status(200).json(
      await adminService.listAuditLogs({
        page: Number(q.page ?? 1),
        pageSize: Number(q.pageSize ?? 25),
        search: q.search as string | undefined,
        action: q.action as string | undefined,
        actorId: q.actorId as string | undefined,
        targetId: q.targetId as string | undefined,
        from: q.from as string | undefined,
        to: q.to as string | undefined,
      }),
    );
  },

  async getAuditLog(req: Request, res: Response) {
    res.status(200).json(await adminService.getAuditLogDetail(String(req.params.id)));
  },

  async listAuthEvents(req: Request, res: Response) {
    const q = req.query as unknown as Record<string, string | number | undefined>;
    res.status(200).json(
      await adminService.listAuthEvents({
        page: Number(q.page ?? 1),
        pageSize: Number(q.pageSize ?? 25),
        appType: q.appType as string | undefined,
        eventType: q.eventType as string | undefined,
        outcome: q.outcome as string | undefined,
        from: q.from as string | undefined,
        to: q.to as string | undefined,
        search: q.search as string | undefined,
      }),
    );
  },

  async registrationReport(req: Request, res: Response) {
    const groupBy = req.query.groupBy === 'month' || req.query.groupBy === 'week' ? req.query.groupBy : 'day';
    res.status(200).json(
      await reportsService.getRegistrationReport({
        from: typeof req.query.from === 'string' ? req.query.from : undefined,
        to: typeof req.query.to === 'string' ? req.query.to : undefined,
        groupBy,
      }),
    );
  },

  async accountStatusReport(_req: Request, res: Response) {
    res.status(200).json(await reportsService.getAccountStatusReport());
  },

  async exportReport(req: Request, res: Response) {
    const csv = await reportsService.exportUsersCsv({
      role: typeof req.query.role === 'string' ? req.query.role : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
    });
    await recordAudit({
      actorType: 'ADMIN',
      actorId: req.adminAuth!.adminId,
      actorRole: req.adminAuth!.role,
      action: 'DATA_EXPORT_CSV',
      targetType: 'users_report',
      targetId: 'export',
      metadata: {
        role: req.query.role ?? 'ALL',
        status: req.query.status ?? 'ALL',
      },
      requestId: req.requestId,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="taxi-users-export-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.status(200).send(csv);
  },

  async systemHealth(_req: Request, res: Response) {
    res.status(200).json(await adminService.getSystemHealth());
  },

  async getSettings(_req: Request, res: Response) {
    res.status(200).json(await adminService.getSettings());
  },

  async updateSettings(req: Request, res: Response) {
    res.status(200).json(await adminService.updateSettings(req.body, actorFrom(req), req.requestId));
  },
};
