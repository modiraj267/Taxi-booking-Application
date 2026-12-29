export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'READ_ONLY';
}

export interface DashboardData {
  metrics: {
    totalUsers: number;
    totalCustomers: number;
    totalDrivers: number;
  };
  registrationTrend: Array<{ date: string; count: number }>;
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
    verificationStatus: string;
    isProfileComplete: boolean;
    createdAt: string;
  }>;
  generatedAt: string;
}

export interface PagedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CustomerItem {
  id: string;
  fullName: string | null;
  email: string | null;
  maskedPhone: string;
  roles: string[];
  accountStatus: string;
  isProfileComplete: boolean;
  createdAt: string;
}

export interface CustomerDetail extends CustomerItem {
  phoneVerifiedAt: string | null;
  updatedAt: string;
}

export interface DriverItem {
  id: string;
  fullName: string | null;
  email: string | null;
  city: string | null;
  maskedPhone: string;
  roles: string[];
  accountStatus: string;
  isProfileComplete: boolean;
  verificationStatus: string;
  isVerified: boolean;
  createdAt: string;
}

export interface DriverDetail extends DriverItem {
  isOperational: boolean;
  phoneVerifiedAt: string | null;
  updatedAt: string;
}
