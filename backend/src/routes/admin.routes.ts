import { Router } from 'express';
import { adminController } from '../controllers/admin.controller';
import { authenticateAdmin, requirePermission, requireRecentReauth } from '../middlewares/auth.middleware';
import { authRateLimiter } from '../middlewares/rateLimit.middleware';
import { validateBody, validateQuery } from '../middlewares/validation.middleware';
import {
  accountBlockSchema,
  accountPermanentDeleteSchema,
  accountReasonSchema,
  accountSuspendSchema,
  adminChangePasswordSchema,
  adminLoginSchema,
  adminReauthSchema,
  adminRefreshSchema,
  bulkActionSchema,
  createAdminSchema,
  createRoleSchema,
  driverReviewSchema,
  listQuerySchema,
  revokeSessionSchema,
  revokeUserSessionsSchema,
  updateAdminSchema,
  updateRoleSchema,
  updateSettingsSchema,
  updateUserProfileSchema,
} from '../validations/admin.validation';

export const adminRoutes = Router();

// Admin Authentication
adminRoutes.post('/auth/login', authRateLimiter, validateBody(adminLoginSchema), adminController.login);
adminRoutes.post('/auth/refresh', authRateLimiter, validateBody(adminRefreshSchema), adminController.refresh);
adminRoutes.post('/auth/logout', adminController.logout);
adminRoutes.post('/auth/logout-all', authenticateAdmin, adminController.logoutAll);
adminRoutes.post('/auth/reauthenticate', authenticateAdmin, authRateLimiter, validateBody(adminReauthSchema), adminController.reauthenticate);
adminRoutes.post('/auth/change-password', authenticateAdmin, authRateLimiter, validateBody(adminChangePasswordSchema), adminController.changePassword);
adminRoutes.get('/auth/me', authenticateAdmin, adminController.me);

// Dashboard
adminRoutes.get('/dashboard', authenticateAdmin, requirePermission('dashboard.read'), adminController.dashboard);

// User Management & Lifecycle
adminRoutes.get('/users', authenticateAdmin, requirePermission('users.read'), validateQuery(listQuerySchema), adminController.listUsers);
adminRoutes.get('/blocked-users', authenticateAdmin, requirePermission('users.read'), validateQuery(listQuerySchema), adminController.listBlockedUsers);
adminRoutes.get('/suspended-users', authenticateAdmin, requirePermission('users.read'), validateQuery(listQuerySchema), adminController.listSuspendedUsers);
adminRoutes.get('/deleted-users', authenticateAdmin, requirePermission('users.read'), validateQuery(listQuerySchema), adminController.listDeletedUsers);
adminRoutes.post('/users/bulk-action', authenticateAdmin, requirePermission('users.read'), validateBody(bulkActionSchema), (req, res, next) => {
  const permMap: Record<string, Parameters<typeof requirePermission>[0]> = {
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
  requirePermission(required)(req, res, next);
}, adminController.bulkAction);
adminRoutes.get('/users/:id', authenticateAdmin, requirePermission('users.read'), adminController.getUser);
adminRoutes.patch('/users/:id', authenticateAdmin, requirePermission('users.update'), validateBody(updateUserProfileSchema), adminController.updateUser);
adminRoutes.post('/users/:id/block', authenticateAdmin, requirePermission('users.block'), validateBody(accountBlockSchema), adminController.blockUser);
adminRoutes.post('/users/:id/unblock', authenticateAdmin, requirePermission('users.unblock'), validateBody(accountReasonSchema), adminController.unblockUser);
adminRoutes.post('/users/:id/suspend', authenticateAdmin, requirePermission('users.suspend'), validateBody(accountSuspendSchema), adminController.suspendUser);
adminRoutes.post('/users/:id/unsuspend', authenticateAdmin, requirePermission('users.unsuspend'), validateBody(accountReasonSchema), adminController.unsuspendUser);
adminRoutes.delete('/users/:id', authenticateAdmin, requirePermission('users.delete'), validateBody(accountReasonSchema), adminController.softDeleteUser);
adminRoutes.post('/users/:id/restore', authenticateAdmin, requirePermission('users.restore'), validateBody(accountReasonSchema), adminController.restoreUser);
adminRoutes.get('/users/:id/permanent-delete-preview', authenticateAdmin, requirePermission('users.permanent_delete'), adminController.inspectPermanentDelete);
adminRoutes.delete('/users/:id/permanent', authenticateAdmin, requirePermission('users.permanent_delete'), requireRecentReauth, validateBody(accountPermanentDeleteSchema), adminController.permanentDeleteUser);
adminRoutes.post('/users/:id/revoke-sessions', authenticateAdmin, requirePermission('sessions.revoke'), validateBody(revokeUserSessionsSchema), adminController.revokeUserSessions);

// Customers & Drivers
adminRoutes.get('/customers', authenticateAdmin, requirePermission('customers.read'), validateQuery(listQuerySchema), adminController.listCustomers);
adminRoutes.get('/customers/:id', authenticateAdmin, requirePermission('customers.read'), adminController.getCustomer);
adminRoutes.patch('/customers/:id', authenticateAdmin, requirePermission('customers.manage'), validateBody(updateUserProfileSchema), adminController.updateCustomer);
adminRoutes.get('/drivers', authenticateAdmin, requirePermission('drivers.read'), validateQuery(listQuerySchema), adminController.listDrivers);
adminRoutes.get('/drivers/:id', authenticateAdmin, requirePermission('drivers.read'), adminController.getDriver);
adminRoutes.patch('/drivers/:id', authenticateAdmin, requirePermission('drivers.manage'), validateBody(updateUserProfileSchema), adminController.updateDriver);
adminRoutes.post('/drivers/:id/verification', authenticateAdmin, requirePermission('drivers.manage'), validateBody(driverReviewSchema), adminController.reviewDriver);

// Sessions
adminRoutes.get('/sessions', authenticateAdmin, requirePermission('sessions.read'), validateQuery(listQuerySchema), adminController.listSessions);
adminRoutes.post('/sessions/:id/revoke', authenticateAdmin, requirePermission('sessions.revoke'), validateBody(revokeSessionSchema), adminController.revokeSession);

// Admin Users & RBAC
adminRoutes.get('/admins', authenticateAdmin, requirePermission('admins.read'), adminController.listAdmins);
adminRoutes.post('/admins', authenticateAdmin, requirePermission('admins.create'), requireRecentReauth, validateBody(createAdminSchema), adminController.createAdmin);
adminRoutes.get('/admins/:id', authenticateAdmin, requirePermission('admins.read'), adminController.getAdmin);
adminRoutes.patch('/admins/:id', authenticateAdmin, requirePermission('admins.update'), requireRecentReauth, validateBody(updateAdminSchema), adminController.updateAdmin);
adminRoutes.post('/admins/:id/disable', authenticateAdmin, requirePermission('admins.disable'), requireRecentReauth, adminController.disableAdmin);
adminRoutes.post('/admins/:id/enable', authenticateAdmin, requirePermission('admins.disable'), requireRecentReauth, adminController.enableAdmin);

adminRoutes.get('/roles', authenticateAdmin, requirePermission('roles.read'), adminController.listRoles);
adminRoutes.post('/roles', authenticateAdmin, requirePermission('roles.manage'), requireRecentReauth, validateBody(createRoleSchema), adminController.createRole);
adminRoutes.patch('/roles/:id', authenticateAdmin, requirePermission('roles.manage'), requireRecentReauth, validateBody(updateRoleSchema), adminController.updateRole);
adminRoutes.get('/permissions', authenticateAdmin, requirePermission('roles.read'), adminController.listPermissions);

// Security Activity & Audit Logs
adminRoutes.get('/audit-logs', authenticateAdmin, requirePermission('audit_logs.read'), validateQuery(listQuerySchema), adminController.listAuditLogs);
adminRoutes.get('/audit-logs/:id', authenticateAdmin, requirePermission('audit_logs.read'), adminController.getAuditLog);
adminRoutes.get('/authentication-events', authenticateAdmin, requirePermission('audit_logs.read'), validateQuery(listQuerySchema), adminController.listAuthEvents);

// Reports & CSV Export
adminRoutes.get('/reports/registrations', authenticateAdmin, requirePermission('reports.read'), adminController.registrationReport);
adminRoutes.get('/reports/accounts', authenticateAdmin, requirePermission('reports.read'), adminController.accountStatusReport);
adminRoutes.get('/reports/export', authenticateAdmin, requirePermission('reports.export'), adminController.exportReport);

// System Health & Settings
adminRoutes.get('/system/health', authenticateAdmin, requirePermission('system_health.read'), adminController.systemHealth);
adminRoutes.get('/settings', authenticateAdmin, requirePermission('settings.read'), adminController.getSettings);
adminRoutes.patch('/settings', authenticateAdmin, requirePermission('settings.update'), validateBody(updateSettingsSchema), adminController.updateSettings);
