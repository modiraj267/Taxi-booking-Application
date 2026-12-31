"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminController = void 0;
const env_1 = require("../config/env");
const admin_service_1 = require("../services/admin.service");
const audit_service_1 = require("../services/audit.service");
const lifecycle_service_1 = require("../services/lifecycle.service");
const reports_service_1 = require("../services/reports.service");
const crypto_1 = require("../utils/crypto");
const errors_1 = require("../utils/errors");
function actorFrom(req) {
    return {
        adminId: req.adminAuth.adminId,
        role: req.adminAuth.role,
        email: req.adminAuth.email,
    };
}
exports.adminController = {
    async login(req, res) {
        const env = (0, env_1.getEnv)();
        const result = await admin_service_1.adminService.login(req.body.email, req.body.password, req.ip ?? '127.0.0.1', typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined, req.requestId);
        const secure = admin_service_1.adminService.isSecureCookie();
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
    async refresh(req, res) {
        const env = (0, env_1.getEnv)();
        const cookies = (0, crypto_1.parseCookieHeader)(req.headers.cookie);
        const rt = req.body.refreshToken ?? cookies[`${env.ADMIN_COOKIE_NAME}_rt`];
        if (!rt)
            throw (0, errors_1.unauthorized)('UNAUTHORIZED', 'Admin refresh token is required.');
        const result = await admin_service_1.adminService.refresh(rt);
        const secure = admin_service_1.adminService.isSecureCookie();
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
    async logout(req, res) {
        const env = (0, env_1.getEnv)();
        const cookies = (0, crypto_1.parseCookieHeader)(req.headers.cookie);
        await admin_service_1.adminService.logout(cookies[`${env.ADMIN_COOKIE_NAME}_rt`], req.adminAuth?.adminId, req.requestId);
        res.clearCookie(env.ADMIN_COOKIE_NAME, { path: '/' });
        res.clearCookie(`${env.ADMIN_COOKIE_NAME}_rt`, { path: `${env.API_PREFIX}/admin/auth` });
        res.status(204).send();
    },
    async logoutAll(req, res) {
        const out = await admin_service_1.adminService.logoutAllAdminSessions(req.adminAuth.adminId, actorFrom(req), req.requestId);
        const env = (0, env_1.getEnv)();
        res.clearCookie(env.ADMIN_COOKIE_NAME, { path: '/' });
        res.clearCookie(`${env.ADMIN_COOKIE_NAME}_rt`, { path: `${env.API_PREFIX}/admin/auth` });
        res.status(200).json({ success: true, data: out });
    },
    async reauthenticate(req, res) {
        const out = await admin_service_1.adminService.reauthenticate(req.adminAuth.adminId, req.body.password, req.ip ?? '127.0.0.1', req.requestId);
        res.status(200).json({ success: true, data: out });
    },
    async changePassword(req, res) {
        const out = await admin_service_1.adminService.changePassword(req.adminAuth.adminId, req.body.currentPassword, req.body.newPassword, req.requestId);
        res.status(200).json({ success: true, message: 'Password updated successfully.', data: out });
    },
    me(req, res) {
        res.status(200).json({
            admin: {
                id: req.adminAuth.adminId,
                email: req.adminAuth.email,
                fullName: req.adminAuth.fullName,
                role: req.adminAuth.role,
                permissions: req.adminAuth.permissions,
            },
        });
    },
    async dashboard(req, res) {
        const days = Number(req.query.days ?? 14);
        res.status(200).json(await admin_service_1.adminService.getDashboard({
            days: Number.isFinite(days) ? days : 14,
            from: typeof req.query.from === 'string' ? req.query.from : undefined,
            to: typeof req.query.to === 'string' ? req.query.to : undefined,
        }));
    },
    async listUsers(req, res) {
        const q = req.query;
        res.status(200).json(await admin_service_1.adminService.listUsers({
            page: Number(q.page ?? 1),
            pageSize: Number(q.pageSize ?? 20),
            search: q.search,
            status: q.status,
            role: q.role,
            from: q.from,
            to: q.to,
            sortBy: q.sortBy,
            sortDir: q.sortDir,
            excludeDeleted: !q.status || q.status === 'ALL',
        }));
    },
    async listBlockedUsers(req, res) {
        const q = req.query;
        res.status(200).json(await admin_service_1.adminService.listUsers({
            page: Number(q.page ?? 1),
            pageSize: Number(q.pageSize ?? 20),
            search: q.search,
            status: 'BLOCKED',
        }));
    },
    async listSuspendedUsers(req, res) {
        const q = req.query;
        res.status(200).json(await admin_service_1.adminService.listUsers({
            page: Number(q.page ?? 1),
            pageSize: Number(q.pageSize ?? 20),
            search: q.search,
            status: 'SUSPENDED',
        }));
    },
    async listDeletedUsers(req, res) {
        const q = req.query;
        res.status(200).json(await admin_service_1.adminService.listUsers({
            page: Number(q.page ?? 1),
            pageSize: Number(q.pageSize ?? 20),
            search: q.search,
            status: 'DELETED',
            from: q.from,
            to: q.to,
        }));
    },
    async getUser(req, res) {
        res.status(200).json(await admin_service_1.adminService.getUserDetail(String(req.params.id)));
    },
    async updateUser(req, res) {
        res.status(200).json(await admin_service_1.adminService.updateUser(String(req.params.id), req.body, actorFrom(req), req.requestId, 'GLOBAL'));
    },
    async blockUser(req, res) {
        const data = await lifecycle_service_1.lifecycleService.blockAccount({
            userId: String(req.params.id),
            scope: req.body.scope,
            reason: req.body.reason,
            internalNote: req.body.internalNote,
            actor: actorFrom(req),
            requestId: req.requestId,
        });
        res.status(200).json({ success: true, message: 'Account blocked successfully.', data });
    },
    async unblockUser(req, res) {
        const data = await lifecycle_service_1.lifecycleService.unblockAccount({
            userId: String(req.params.id),
            scope: req.body.scope,
            reason: req.body.reason,
            actor: actorFrom(req),
            requestId: req.requestId,
        });
        res.status(200).json({ success: true, message: 'Account unblocked successfully.', data });
    },
    async suspendUser(req, res) {
        const data = await lifecycle_service_1.lifecycleService.suspendAccount({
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
    async unsuspendUser(req, res) {
        const data = await lifecycle_service_1.lifecycleService.unsuspendAccount({
            userId: String(req.params.id),
            scope: req.body.scope,
            reason: req.body.reason,
            actor: actorFrom(req),
            requestId: req.requestId,
        });
        res.status(200).json({ success: true, message: 'Account unsuspended successfully.', data });
    },
    async softDeleteUser(req, res) {
        const data = await lifecycle_service_1.lifecycleService.softDeleteAccount({
            userId: String(req.params.id),
            scope: req.body.scope,
            reason: req.body.reason,
            actor: actorFrom(req),
            requestId: req.requestId,
        });
        res.status(200).json({ success: true, message: 'Account moved to Deleted Accounts.', data });
    },
    async restoreUser(req, res) {
        const data = await lifecycle_service_1.lifecycleService.restoreAccount({
            userId: String(req.params.id),
            scope: req.body.scope,
            reason: req.body.reason,
            actor: actorFrom(req),
            requestId: req.requestId,
        });
        res.status(200).json({ success: true, message: 'Account restored. User must sign in again.', data });
    },
    async inspectPermanentDelete(req, res) {
        const scope = (typeof req.query.scope === 'string' ? req.query.scope.toUpperCase() : 'GLOBAL');
        const safeScope = scope === 'CUSTOMER' || scope === 'DRIVER' ? scope : 'GLOBAL';
        res.status(200).json(await lifecycle_service_1.lifecycleService.inspectPermanentDelete(String(req.params.id), safeScope));
    },
    async permanentDeleteUser(req, res) {
        const data = await lifecycle_service_1.lifecycleService.permanentDeleteAccount({
            userId: String(req.params.id),
            scope: req.body.scope,
            reason: req.body.reason,
            confirmationText: req.body.confirmationText,
            actor: actorFrom(req),
            requestId: req.requestId,
        });
        res.status(200).json({ success: true, message: 'Account permanently deleted.', data });
    },
    async bulkAction(req, res) {
        const data = await lifecycle_service_1.lifecycleService.bulkAction({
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
    async listCustomers(req, res) {
        const q = req.query;
        res.status(200).json(await admin_service_1.adminService.listCustomers(q));
    },
    async getCustomer(req, res) {
        res.status(200).json(await admin_service_1.adminService.getCustomerDetail(String(req.params.id)));
    },
    async updateCustomer(req, res) {
        res.status(200).json(await admin_service_1.adminService.updateUser(String(req.params.id), req.body, actorFrom(req), req.requestId, 'CUSTOMER'));
    },
    async listDrivers(req, res) {
        const q = req.query;
        res.status(200).json(await admin_service_1.adminService.listDrivers(q));
    },
    async getDriver(req, res) {
        res.status(200).json(await admin_service_1.adminService.getDriverDetail(String(req.params.id)));
    },
    async updateDriver(req, res) {
        res.status(200).json(await admin_service_1.adminService.updateUser(String(req.params.id), req.body, actorFrom(req), req.requestId, 'DRIVER'));
    },
    async listSessions(req, res) {
        const q = req.query;
        res.status(200).json(await admin_service_1.adminService.listSessions({
            page: Number(q.page ?? 1),
            pageSize: Number(q.pageSize ?? 20),
            appType: q.appType,
            activeOnly: q.activeOnly === 'true',
        }));
    },
    async revokeSession(req, res) {
        const data = await admin_service_1.adminService.revokeSession(String(req.params.id), req.body.type ?? 'MOBILE', req.body.reason ?? 'Revoked by administrator', actorFrom(req), req.requestId);
        res.status(200).json({ success: true, message: 'Session revoked.', data });
    },
    async revokeUserSessions(req, res) {
        const data = await admin_service_1.adminService.revokeUserSessions(String(req.params.id), req.body.scope ?? 'GLOBAL', req.body.reason ?? 'Revoked by administrator', actorFrom(req), req.requestId);
        res.status(200).json({ success: true, message: `Revoked ${data.revokedCount} active session(s).`, data });
    },
    async listAdmins(_req, res) {
        res.status(200).json(await admin_service_1.adminService.listAdmins());
    },
    async getAdmin(req, res) {
        res.status(200).json(await admin_service_1.adminService.getAdminDetail(String(req.params.id)));
    },
    async createAdmin(req, res) {
        const data = await admin_service_1.adminService.createAdmin(req.body, actorFrom(req), req.adminAuth.permissions, req.requestId);
        res.status(201).json({ success: true, message: 'Administrator created.', data });
    },
    async updateAdmin(req, res) {
        const data = await admin_service_1.adminService.updateAdmin(String(req.params.id), req.body, actorFrom(req), req.adminAuth.permissions, req.requestId);
        res.status(200).json({ success: true, message: 'Administrator updated.', data });
    },
    async disableAdmin(req, res) {
        const data = await admin_service_1.adminService.setAdminActive(String(req.params.id), false, actorFrom(req), req.requestId);
        res.status(200).json({ success: true, message: 'Administrator disabled.', data });
    },
    async enableAdmin(req, res) {
        const data = await admin_service_1.adminService.setAdminActive(String(req.params.id), true, actorFrom(req), req.requestId);
        res.status(200).json({ success: true, message: 'Administrator enabled.', data });
    },
    async listRoles(_req, res) {
        res.status(200).json(await admin_service_1.adminService.listRoles());
    },
    async createRole(req, res) {
        const data = await admin_service_1.adminService.createRole(req.body, actorFrom(req), req.requestId);
        res.status(201).json({ success: true, message: 'Role created.', data });
    },
    async updateRole(req, res) {
        const data = await admin_service_1.adminService.updateRole(String(req.params.id), req.body, actorFrom(req), req.requestId);
        res.status(200).json({ success: true, message: 'Role updated.', data });
    },
    listPermissions(_req, res) {
        res.status(200).json(admin_service_1.adminService.listPermissions());
    },
    async listAuditLogs(req, res) {
        const q = req.query;
        res.status(200).json(await admin_service_1.adminService.listAuditLogs({
            page: Number(q.page ?? 1),
            pageSize: Number(q.pageSize ?? 25),
            search: q.search,
            action: q.action,
            actorId: q.actorId,
            targetId: q.targetId,
            from: q.from,
            to: q.to,
        }));
    },
    async getAuditLog(req, res) {
        res.status(200).json(await admin_service_1.adminService.getAuditLogDetail(String(req.params.id)));
    },
    async listAuthEvents(req, res) {
        const q = req.query;
        res.status(200).json(await admin_service_1.adminService.listAuthEvents({
            page: Number(q.page ?? 1),
            pageSize: Number(q.pageSize ?? 25),
            appType: q.appType,
            eventType: q.eventType,
            outcome: q.outcome,
            from: q.from,
            to: q.to,
            search: q.search,
        }));
    },
    async registrationReport(req, res) {
        const groupBy = req.query.groupBy === 'month' || req.query.groupBy === 'week' ? req.query.groupBy : 'day';
        res.status(200).json(await reports_service_1.reportsService.getRegistrationReport({
            from: typeof req.query.from === 'string' ? req.query.from : undefined,
            to: typeof req.query.to === 'string' ? req.query.to : undefined,
            groupBy,
        }));
    },
    async accountStatusReport(_req, res) {
        res.status(200).json(await reports_service_1.reportsService.getAccountStatusReport());
    },
    async exportReport(req, res) {
        const csv = await reports_service_1.reportsService.exportUsersCsv({
            role: typeof req.query.role === 'string' ? req.query.role : undefined,
            status: typeof req.query.status === 'string' ? req.query.status : undefined,
            from: typeof req.query.from === 'string' ? req.query.from : undefined,
            to: typeof req.query.to === 'string' ? req.query.to : undefined,
        });
        await (0, audit_service_1.recordAudit)({
            actorType: 'ADMIN',
            actorId: req.adminAuth.adminId,
            actorRole: req.adminAuth.role,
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
    async systemHealth(_req, res) {
        res.status(200).json(await admin_service_1.adminService.getSystemHealth());
    },
    async getSettings(_req, res) {
        res.status(200).json(await admin_service_1.adminService.getSettings());
    },
    async updateSettings(req, res) {
        res.status(200).json(await admin_service_1.adminService.updateSettings(req.body, actorFrom(req), req.requestId));
    },
};
//# sourceMappingURL=admin.controller.js.map