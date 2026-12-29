export const APP_TYPES = ['CUSTOMER', 'DRIVER'] as const;
export type AppType = (typeof APP_TYPES)[number];

export const ACCOUNT_ROLES = ['CUSTOMER', 'DRIVER'] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const ACCOUNT_STATUSES = ['ACTIVE', 'SUSPENDED', 'BLOCKED'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const DRIVER_VERIFICATION_STATUSES = [
  'PENDING_VERIFICATION',
  'VERIFIED',
  'SUSPENDED',
] as const;
export type DriverVerificationStatus = (typeof DRIVER_VERIFICATION_STATUSES)[number];

export const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'READ_ONLY'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
