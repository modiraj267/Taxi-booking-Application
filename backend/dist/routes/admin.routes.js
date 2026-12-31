"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRoutes = void 0;
const express_1 = require("express");
const admin_controller_1 = require("../controllers/admin.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const rateLimit_middleware_1 = require("../middlewares/rateLimit.middleware");
const validation_middleware_1 = require("../middlewares/validation.middleware");
const admin_validation_1 = require("../validations/admin.validation");
exports.adminRoutes = (0, express_1.Router)();
// Admin Authentication
exports.adminRoutes.post('/auth/login', rateLimit_middleware_1.authRateLimiter, (0, validation_middleware_1.validateBody)(admin_validation_1.adminLoginSchema), admin_controller_1.adminController.login);
exports.adminRoutes.post('/auth/refresh', rateLimit_middleware_1.authRateLimiter, (0, validation_middleware_1.validateBody)(admin_validation_1.adminRefreshSchema), admin_controller_1.adminController.refresh);
exports.adminRoutes.post('/auth/logout', admin_controller_1.adminController.logout);
exports.adminRoutes.post('/auth/logout-all', auth_middleware_1.authenticateAdmin, admin_controller_1.adminController.logoutAll);
exports.adminRoutes.post('/auth/reauthenticate', auth_middleware_1.authenticateAdmin, rateLimit_middleware_1.authRateLimiter, (0, validation_middleware_1.validateBody)(admin_validation_1.adminReauthSchema), admin_controller_1.adminController.reauthenticate);
exports.adminRoutes.post('/auth/change-password', auth_middleware_1.authenticateAdmin, rateLimit_middleware_1.authRateLimiter, (0, validation_middleware_1.validateBody)(admin_validation_1.adminChangePasswordSchema), admin_controller_1.adminController.changePassword);
exports.adminRoutes.get('/auth/me', auth_middleware_1.authenticateAdmin, admin_controller_1.adminController.me);
// Dashboard
exports.adminRoutes.get('/dashboard', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('dashboard.read'), admin_controller_1.adminController.dashboard);
// User Management & Lifecycle
exports.adminRoutes.get('/users', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.read'), (0, validation_middleware_1.validateQuery)(admin_validation_1.listQuerySchema), admin_controller_1.adminController.listUsers);
exports.adminRoutes.get('/blocked-users', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.read'), (0, validation_middleware_1.validateQuery)(admin_validation_1.listQuerySchema), admin_controller_1.adminController.listBlockedUsers);
exports.adminRoutes.get('/suspended-users', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.read'), (0, validation_middleware_1.validateQuery)(admin_validation_1.listQuerySchema), admin_controller_1.adminController.listSuspendedUsers);
exports.adminRoutes.get('/deleted-users', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.read'), (0, validation_middleware_1.validateQuery)(admin_validation_1.listQuerySchema), admin_controller_1.adminController.listDeletedUsers);
exports.adminRoutes.post('/users/bulk-action', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.read'), (0, validation_middleware_1.validateBody)(admin_validation_1.bulkActionSchema), (req, res, next) => {
    const permMap = {
        BLOCK: 'users.block',
        UNBLOCK: 'users.unblock',
        SUSPEND: 'users.suspend',
        UNSUSPEND: 'users.unsuspend',
        SOFT_DELETE: 'users.delete',
        RESTORE: 'users.restore',
        REVOKE_SESSIONS: 'sessions.revoke',
    };
    const required = permMap[req.body.action];
    if (!required) {
        next();
        return;
    }
    (0, auth_middleware_1.requirePermission)(required)(req, res, next);
}, admin_controller_1.adminController.bulkAction);
exports.adminRoutes.get('/users/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.read'), admin_controller_1.adminController.getUser);
exports.adminRoutes.patch('/users/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.update'), (0, validation_middleware_1.validateBody)(admin_validation_1.updateUserProfileSchema), admin_controller_1.adminController.updateUser);
exports.adminRoutes.post('/users/:id/block', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.block'), (0, validation_middleware_1.validateBody)(admin_validation_1.accountBlockSchema), admin_controller_1.adminController.blockUser);
exports.adminRoutes.post('/users/:id/unblock', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.unblock'), (0, validation_middleware_1.validateBody)(admin_validation_1.accountReasonSchema), admin_controller_1.adminController.unblockUser);
exports.adminRoutes.post('/users/:id/suspend', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.suspend'), (0, validation_middleware_1.validateBody)(admin_validation_1.accountSuspendSchema), admin_controller_1.adminController.suspendUser);
exports.adminRoutes.post('/users/:id/unsuspend', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.unsuspend'), (0, validation_middleware_1.validateBody)(admin_validation_1.accountReasonSchema), admin_controller_1.adminController.unsuspendUser);
exports.adminRoutes.delete('/users/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.delete'), (0, validation_middleware_1.validateBody)(admin_validation_1.accountReasonSchema), admin_controller_1.adminController.softDeleteUser);
exports.adminRoutes.post('/users/:id/restore', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.restore'), (0, validation_middleware_1.validateBody)(admin_validation_1.accountReasonSchema), admin_controller_1.adminController.restoreUser);
exports.adminRoutes.get('/users/:id/permanent-delete-preview', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.permanent_delete'), admin_controller_1.adminController.inspectPermanentDelete);
exports.adminRoutes.delete('/users/:id/permanent', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('users.permanent_delete'), auth_middleware_1.requireRecentReauth, (0, validation_middleware_1.validateBody)(admin_validation_1.accountPermanentDeleteSchema), admin_controller_1.adminController.permanentDeleteUser);
exports.adminRoutes.post('/users/:id/revoke-sessions', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('sessions.revoke'), (0, validation_middleware_1.validateBody)(admin_validation_1.revokeUserSessionsSchema), admin_controller_1.adminController.revokeUserSessions);
// Customers & Drivers
exports.adminRoutes.get('/customers', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('customers.read'), (0, validation_middleware_1.validateQuery)(admin_validation_1.listQuerySchema), admin_controller_1.adminController.listCustomers);
exports.adminRoutes.get('/customers/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('customers.read'), admin_controller_1.adminController.getCustomer);
exports.adminRoutes.patch('/customers/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('customers.manage'), (0, validation_middleware_1.validateBody)(admin_validation_1.updateUserProfileSchema), admin_controller_1.adminController.updateCustomer);
exports.adminRoutes.get('/drivers', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('drivers.read'), (0, validation_middleware_1.validateQuery)(admin_validation_1.listQuerySchema), admin_controller_1.adminController.listDrivers);
exports.adminRoutes.get('/drivers/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('drivers.read'), admin_controller_1.adminController.getDriver);
exports.adminRoutes.patch('/drivers/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('drivers.manage'), (0, validation_middleware_1.validateBody)(admin_validation_1.updateUserProfileSchema), admin_controller_1.adminController.updateDriver);
// Sessions
exports.adminRoutes.get('/sessions', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('sessions.read'), (0, validation_middleware_1.validateQuery)(admin_validation_1.listQuerySchema), admin_controller_1.adminController.listSessions);
exports.adminRoutes.post('/sessions/:id/revoke', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('sessions.revoke'), (0, validation_middleware_1.validateBody)(admin_validation_1.revokeSessionSchema), admin_controller_1.adminController.revokeSession);
// Admin Users & RBAC
exports.adminRoutes.get('/admins', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('admins.read'), admin_controller_1.adminController.listAdmins);
exports.adminRoutes.post('/admins', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('admins.create'), auth_middleware_1.requireRecentReauth, (0, validation_middleware_1.validateBody)(admin_validation_1.createAdminSchema), admin_controller_1.adminController.createAdmin);
exports.adminRoutes.get('/admins/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('admins.read'), admin_controller_1.adminController.getAdmin);
exports.adminRoutes.patch('/admins/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('admins.update'), auth_middleware_1.requireRecentReauth, (0, validation_middleware_1.validateBody)(admin_validation_1.updateAdminSchema), admin_controller_1.adminController.updateAdmin);
exports.adminRoutes.post('/admins/:id/disable', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('admins.disable'), auth_middleware_1.requireRecentReauth, admin_controller_1.adminController.disableAdmin);
exports.adminRoutes.post('/admins/:id/enable', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('admins.disable'), auth_middleware_1.requireRecentReauth, admin_controller_1.adminController.enableAdmin);
exports.adminRoutes.get('/roles', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('roles.read'), admin_controller_1.adminController.listRoles);
exports.adminRoutes.post('/roles', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('roles.manage'), auth_middleware_1.requireRecentReauth, (0, validation_middleware_1.validateBody)(admin_validation_1.createRoleSchema), admin_controller_1.adminController.createRole);
exports.adminRoutes.patch('/roles/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('roles.manage'), auth_middleware_1.requireRecentReauth, (0, validation_middleware_1.validateBody)(admin_validation_1.updateRoleSchema), admin_controller_1.adminController.updateRole);
exports.adminRoutes.get('/permissions', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('roles.read'), admin_controller_1.adminController.listPermissions);
// Security Activity & Audit Logs
exports.adminRoutes.get('/audit-logs', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('audit_logs.read'), (0, validation_middleware_1.validateQuery)(admin_validation_1.listQuerySchema), admin_controller_1.adminController.listAuditLogs);
exports.adminRoutes.get('/audit-logs/:id', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('audit_logs.read'), admin_controller_1.adminController.getAuditLog);
exports.adminRoutes.get('/authentication-events', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('audit_logs.read'), (0, validation_middleware_1.validateQuery)(admin_validation_1.listQuerySchema), admin_controller_1.adminController.listAuthEvents);
// Reports & CSV Export
exports.adminRoutes.get('/reports/registrations', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('reports.read'), admin_controller_1.adminController.registrationReport);
exports.adminRoutes.get('/reports/accounts', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('reports.read'), admin_controller_1.adminController.accountStatusReport);
exports.adminRoutes.get('/reports/export', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('reports.export'), admin_controller_1.adminController.exportReport);
// System Health & Settings
exports.adminRoutes.get('/system/health', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('system_health.read'), admin_controller_1.adminController.systemHealth);
exports.adminRoutes.get('/settings', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('settings.read'), admin_controller_1.adminController.getSettings);
exports.adminRoutes.patch('/settings', auth_middleware_1.authenticateAdmin, (0, auth_middleware_1.requirePermission)('settings.update'), (0, validation_middleware_1.validateBody)(admin_validation_1.updateSettingsSchema), admin_controller_1.adminController.updateSettings);
//# sourceMappingURL=admin.routes.js.map