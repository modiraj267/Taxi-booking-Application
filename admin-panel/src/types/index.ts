export type AccountStatus = 'ACTIVE' | 'BLOCKED' | 'SUSPENDED' | 'DELETED';
export type ActionScope = 'CUSTOMER' | 'DRIVER' | 'GLOBAL';
export type AdminRole = 'SUPER_ADMIN' | 'ADMIN' | 'SUPPORT_ADMIN' | 'ANALYST' | 'VIEWER' | 'READ_ONLY';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  permissions: string[];
}

export interface PagedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface DashboardData {
  metrics: {
    totalUsers: number;
    totalCustomers: number;
    totalDrivers: number;
    activeAccounts: number;
    blockedAccounts: number;
    suspendedAccounts: number;
    deletedAccounts: number;
    todayRegistrations: number;
    weekRegistrations: number;
    monthRegistrations: number;
    activeSessions: number;
  };
  statusDistribution: Array<{ name: string; value: number }>;
  registrationTrend: Array<{ date: string; count: number; customers: number; drivers: number }>;
  recentCustomers: Array<{
    id: string;
    fullName: string;
    maskedPhone: string;
    accountStatus: string;
    isProfileComplete: boolean;
    createdAt: string;
  }>;
  recentDrivers: Array<{
    id: string;
    fullName: string;
    maskedPhone: string;
    city: string | null;
    accountStatus: string;
    verificationStatus: string;
    isProfileComplete: boolean;
    createdAt: string;
  }>;
  recentAdminActions: Array<{
    id: string;
    actorId: string;
    actorRole: string | null;
    action: string;
    targetType: string;
    targetId: string;
    scope: string | null;
    reason: string | null;
    createdAt: string;
  }>;
  health: {
    backend: string;
    mongodb: string;
    redis: string;
  };
  generatedAt: string;
}

export interface UserListItem {
  id: string;
  fullName: string | null;
  maskedPhone: string;
  email: string | null;
  roles: string[];
  accountStatus: AccountStatus;
  phoneVerified: boolean;
  lastLoginAt: string | null;
  blockReason?: string | null;
  suspendedUntil?: string | null;
  suspensionReason?: string | null;
  deletedAt?: string | null;
  deletedBy?: string | null;
  deletionReason?: string | null;
  deletionScope?: string | null;
  createdAt: string;
}

export interface CustomerItem {
  id: string;
  fullName: string | null;
  email: string | null;
  maskedPhone: string;
  roles: string[];
  accountStatus: string;
  profileStatus?: string;
  isProfileComplete: boolean;
  lastLoginAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
}

export interface DriverItem {
  id: string;
  fullName: string | null;
  email: string | null;
  city: string | null;
  maskedPhone: string;
  roles: string[];
  accountStatus: string;
  profileStatus?: string;
  isProfileComplete: boolean;
  verificationStatus: string;
  isVerified: boolean;
  lastLoginAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
}

export interface UserDetailResponse {
  user: UserListItem & {
    isProfileComplete: boolean;
    phoneVerifiedAt: string | null;
    lastActivityAt: string | null;
    blockedAt: string | null;
    internalNote: string | null;
    updatedAt: string;
  };
  customerProfile: {
    fullName: string | null;
    email: string | null;
    isProfileComplete: boolean;
    accountStatus: AccountStatus;
    blockReason: string | null;
    suspendedUntil: string | null;
    suspensionReason: string | null;
    deletedAt: string | null;
    deletionReason: string | null;
    createdAt: string;
  } | null;
  driverProfile: {
    fullName: string | null;
    email: string | null;
    city: string | null;
    isProfileComplete: boolean;
    accountStatus: AccountStatus;
    verificationStatus: string;
    isVerified: boolean;
    isOperational: boolean;
    blockReason: string | null;
    suspendedUntil: string | null;
    suspensionReason: string | null;
    deletedAt: string | null;
    deletionReason: string | null;
    createdAt: string;
  } | null;
  sessions: Array<{
    id: string;
    appType: string;
    expiresAt: string;
    revokedAt: string | null;
    revokeReason: string | null;
    lastActiveAt: string;
    createdAt: string;
    isActive: boolean;
  }>;
  authEvents: AuthEventItem[];
  auditLogs: AuditLogItem[];
}

export interface SessionListItem {
  id: string;
  type: 'MOBILE' | 'ADMIN';
  appType: string;
  accountId: string;
  accountLabel: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  revokedAt: string | null;
  revokeReason: string | null;
  isActive: boolean;
}

export interface AdminRecord {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  permissions: string[] | null;
  isActive: boolean;
  lastLoginAt: string | null;
  disabledAt: string | null;
  createdAt: string;
}

export interface RoleRecord {
  id: string;
  key: string;
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
}

export interface AuditLogItem {
  id: string;
  actorType?: string;
  actorId: string;
  actorRole: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  scope: string | null;
  reason: string | null;
  changes: Record<string, unknown> | null;
  outcome?: string;
  requestId?: string | null;
  createdAt: string;
}

export interface AuthEventItem {
  id: string;
  eventType: string;
  appType: string;
  userId?: string | null;
  maskedPhone?: string | null;
  outcome: 'SUCCESS' | 'FAILURE';
  reason: string | null;
  ipAddress: string | null;
  requestId?: string | null;
  createdAt: string;
}

export interface PermanentDeletePreview {
  userId: string;
  scope: ActionScope;
  currentStatus: AccountStatus;
  hasCustomerProfile: boolean;
  hasDriverProfile: boolean;
  relatedSessions: number;
  relatedAuthEvents: number;
  relatedAuditLogs: number;
  willDeleteSharedIdentity: boolean;
  expectedConfirmationText: string;
  retentionNote: string;
}

export interface SystemHealthData {
  status: string;
  uptimeSeconds: number;
  apiVersion: string;
  environment: string;
  otpDeliveryMode: string;
  smsProviderStatus: string;
  services: {
    backend: { status: string; latencyMs: number };
    mongodb: { status: string; latencyMs: number | null };
    redis: { status: string; latencyMs: number | null };
  };
  memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number };
  checkedAt: string;
}

export interface SettingsData {
  editable: {
    appDisplayName: string;
    supportEmail: string;
    supportPhone: string;
    timezone: string;
    dateFormat: string;
    retentionDays: number;
    updatedAt: string | null;
  };
  policiesReadOnly: {
    accessTokenTtlSeconds: number;
    refreshTokenTtlSeconds: number;
    otpExpirySeconds: number;
    otpResendSeconds: number;
    otpMaxAttempts: number;
    otpDeliveryMode: string;
    consoleOtpEnabledInEnv: boolean;
  };
}
