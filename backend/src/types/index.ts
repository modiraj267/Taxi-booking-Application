import type { AccountRole, AccountStatus, AdminRole, AppType, DriverVerificationStatus } from '../constants';

export type ApiErrorCode =
  | 'INVALID_PHONE'
  | 'INVALID_OTP'
  | 'OTP_EXPIRED'
  | 'OTP_CONSUMED'
  | 'OTP_LOCKED'
  | 'OTP_COOLDOWN'
  | 'OTP_RATE_LIMITED'
  | 'OTP_STORE_UNAVAILABLE'
  | 'OTP_PROVIDER_UNAVAILABLE'
  | 'INVALID_CHALLENGE'
  | 'APP_MISMATCH'
  | 'ACCOUNT_NOT_FOUND'
  | 'ACCOUNT_ALREADY_EXISTS'
  | 'ACCOUNT_RESTRICTED'
  | 'INVALID_CREDENTIALS'
  | 'SESSION_REVOKED'
  | 'TOKEN_REUSE_DETECTED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'CONFLICT'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface AuthUserDto {
  id: string;
  fullName: string | null;
  maskedPhone: string;
  email: string | null;
  isProfileComplete: boolean;
  accountStatus: AccountStatus;
  roles: AccountRole[];
  appType: AppType;
  driverStatus?: DriverVerificationStatus;
  isDriverVerified?: boolean;
  city?: string | null;
  createdAt: string;
}

export interface AdminUserDto {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
}
