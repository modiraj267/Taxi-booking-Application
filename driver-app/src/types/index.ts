export type AppType = 'CUSTOMER' | 'DRIVER';

export interface AuthUser {
  id: string;
  fullName: string | null;
  firstName?: string | null;
  lastName?: string | null;
  maskedPhone: string;
  email: string | null;
  promoCode?: string | null;
  isProfileComplete: boolean;
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'BLOCKED';
  roles: AppType[];
  appType: AppType;
  driverStatus?: 'PENDING_VERIFICATION' | 'REJECTED' | 'VERIFIED' | 'SUSPENDED';
  isDriverVerified?: boolean;
  city?: string | null;
  createdAt: string;
}

export interface OtpChallengeResponse {
  challengeId: string;
  appType: AppType;
  channel?: 'PHONE' | 'EMAIL';
  maskedPhone: string;
  maskedEmail?: string;
  deliveryMode?: 'CONSOLE' | 'SMS' | 'EMAIL';
  expiresAt: string;
  resendAvailableAt: string;
  serverTime: string;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUser;
}

export interface AuthRefreshResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
