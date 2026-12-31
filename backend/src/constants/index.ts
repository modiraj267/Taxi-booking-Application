export const APP_TYPES = ['CUSTOMER', 'DRIVER'] as const;
export type AppType = (typeof APP_TYPES)[number];

export const ACCOUNT_ROLES = ['CUSTOMER', 'DRIVER'] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const ACCOUNT_STATUSES = ['ACTIVE', 'BLOCKED', 'SUSPENDED', 'DELETED'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const ACTION_SCOPES = ['CUSTOMER', 'DRIVER', 'GLOBAL'] as const;
export type ActionScope = (typeof ACTION_SCOPES)[number];

export const DRIVER_VERIFICATION_STATUSES = [
  'PENDING_VERIFICATION',
  'VERIFIED',
  'SUSPENDED',
] as const;
export type DriverVerificationStatus = (typeof DRIVER_VERIFICATION_STATUSES)[number];

export const ADMIN_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'SUPPORT_ADMIN',
  'ANALYST',
  'VIEWER',
  'READ_ONLY', // legacy alias mapped to VIEWER permissions
] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const PERMISSIONS = [
  'dashboard.read',
  'users.read',
  'users.update',
  'users.block',
  'users.unblock',
  'users.suspend',
  'users.unsuspend',
  'users.delete',
  'users.restore',
  'users.permanent_delete',
  'users.export',
  'customers.read',
  'customers.manage',
  'drivers.read',
  'drivers.manage',
  'sessions.read',
  'sessions.revoke',
  'admins.read',
  'admins.create',
  'admins.update',
  'admins.disable',
  'roles.read',
  'roles.manage',
  'audit_logs.read',
  'reports.read',
  'reports.export',
  'settings.read',
  'settings.update',
  'system_health.read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_DEFAULT_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSIONS,
  ADMIN: [
    'dashboard.read',
    'users.read',
    'users.update',
    'users.block',
    'users.unblock',
    'users.suspend',
    'users.unsuspend',
    'users.delete',
    'users.restore',
    'users.export',
    'customers.read',
    'customers.manage',
    'drivers.read',
    'drivers.manage',
    'sessions.read',
    'sessions.revoke',
    'audit_logs.read',
    'reports.read',
    'reports.export',
    'system_health.read',
    'settings.read',
  ],
  SUPPORT_ADMIN: [
    'dashboard.read',
    'users.read',
    'customers.read',
    'drivers.read',
    'sessions.read',
    'sessions.revoke',
    'audit_logs.read',
  ],
  ANALYST: [
    'dashboard.read',
    'users.read',
    'customers.read',
    'drivers.read',
    'reports.read',
    'reports.export',
    'system_health.read',
  ],
  VIEWER: [
    'dashboard.read',
    'users.read',
    'customers.read',
    'drivers.read',
    'reports.read',
    'system_health.read',
  ],
  READ_ONLY: [
    'dashboard.read',
    'users.read',
    'customers.read',
    'drivers.read',
    'reports.read',
    'system_health.read',
  ],
};

export const AUTH_EVENT_TYPES = [
  'OTP_REQUESTED',
  'OTP_RESENT',
  'OTP_VERIFY_SUCCEEDED',
  'OTP_VERIFY_FAILED',
  'AUTH_SUCCEEDED',
  'AUTH_FAILED',
  'SESSION_CREATED',
  'SESSION_REFRESHED',
  'SESSION_REVOKED',
  'ACCOUNT_BLOCKED',
  'ACCOUNT_UNBLOCKED',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_UNSUSPENDED',
  'ACCOUNT_DELETED',
  'ACCOUNT_RESTORED',
  'ACCOUNT_PERMANENTLY_DELETED',
  'ADMIN_LOGIN_SUCCEEDED',
  'ADMIN_LOGIN_FAILED',
  'ADMIN_LOGOUT',
  'ADMIN_REAUTH_SUCCEEDED',
  'ADMIN_REAUTH_FAILED',
] as const;
export type AuthEventType = (typeof AUTH_EVENT_TYPES)[number];

export const VEHICLE_CATEGORIES = ['BIKE', 'AUTO', 'MINI', 'SEDAN', 'SUV'] as const;
export type VehicleCategory = (typeof VEHICLE_CATEGORIES)[number];

export const NEARBY_VEHICLE_FILTERS = ['ALL', ...VEHICLE_CATEGORIES] as const;
export type NearbyVehicleFilter = (typeof NEARBY_VEHICLE_FILTERS)[number];

export const VEHICLE_AVG_SPEED_KMH: Record<VehicleCategory, number> = {
  BIKE: 28,
  AUTO: 22,
  MINI: 25,
  SEDAN: 26,
  SUV: 24,
};
