import type {
  ActionScope,
  AdminRecord,
  AdminRole,
  AdminUser,
  AuditLogItem,
  AuthEventItem,
  CustomerItem,
  DashboardData,
  DriverItem,
  PagedResponse,
  PermanentDeletePreview,
  RoleRecord,
  SessionListItem,
  SettingsData,
  SystemHealthData,
  UserDetailResponse,
  UserListItem,
} from '../types';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
export const SWAGGER_URL = `${API_URL}/docs`;

export class AdminApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as { message?: string; code?: string } | null;
  if (!res.ok) {
    throw new AdminApiError(res.status, data?.message ?? `Request failed (${res.status})`, data?.code);
  }
  return data as T;
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '' && v !== 'ALL') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const adminApi = {
  // Auth
  login: (email: string, password: string) =>
    request<{ admin: AdminUser }>('/api/v1/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<{ admin: AdminUser }>('/api/v1/admin/auth/me'),
  logout: () => request<void>('/api/v1/admin/auth/logout', { method: 'POST' }),
  logoutAll: () => request<{ success: boolean; data: { revokedCount: number } }>('/api/v1/admin/auth/logout-all', { method: 'POST' }),
  reauthenticate: (password: string) =>
    request<{ success: boolean }>('/api/v1/admin/auth/reauthenticate', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ success: boolean; message: string }>('/api/v1/admin/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Dashboard
  dashboard: (p: { days?: number; from?: string; to?: string } = {}) =>
    request<DashboardData>(`/api/v1/admin/dashboard${buildQuery(p)}`),

  // Users & Lifecycle
  listUsers: (p: { page: number; pageSize: number; search?: string; status?: string; role?: string; from?: string; to?: string; sortBy?: string; sortDir?: string }) =>
    request<PagedResponse<UserListItem>>(`/api/v1/admin/users${buildQuery(p)}`),
  listBlockedUsers: (p: { page: number; pageSize: number; search?: string }) =>
    request<PagedResponse<UserListItem>>(`/api/v1/admin/blocked-users${buildQuery(p)}`),
  listSuspendedUsers: (p: { page: number; pageSize: number; search?: string }) =>
    request<PagedResponse<UserListItem>>(`/api/v1/admin/suspended-users${buildQuery(p)}`),
  listDeletedUsers: (p: { page: number; pageSize: number; search?: string }) =>
    request<PagedResponse<UserListItem>>(`/api/v1/admin/deleted-users${buildQuery(p)}`),
  getUser: (id: string) => request<UserDetailResponse>(`/api/v1/admin/users/${encodeURIComponent(id)}`),
  updateUser: (id: string, body: { fullName?: string; email?: string | null; city?: string | null; internalNote?: string | null }) =>
    request<UserDetailResponse>(`/api/v1/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  blockUser: (id: string, body: { scope: ActionScope; reason: string; internalNote?: string }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/users/${encodeURIComponent(id)}/block`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  unblockUser: (id: string, body: { scope: ActionScope; reason: string }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/users/${encodeURIComponent(id)}/unblock`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  suspendUser: (id: string, body: { scope: ActionScope; reason: string; suspendedUntil: string; internalNote?: string }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/users/${encodeURIComponent(id)}/suspend`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  unsuspendUser: (id: string, body: { scope: ActionScope; reason: string }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/users/${encodeURIComponent(id)}/unsuspend`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  softDeleteUser: (id: string, body: { scope: ActionScope; reason: string }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify(body),
    }),
  restoreUser: (id: string, body: { scope: ActionScope; reason: string }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/users/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  previewPermanentDelete: (id: string, scope: ActionScope) =>
    request<PermanentDeletePreview>(`/api/v1/admin/users/${encodeURIComponent(id)}/permanent-delete-preview${buildQuery({ scope })}`),
  permanentDeleteUser: (id: string, body: { scope: ActionScope; reason: string }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/users/${encodeURIComponent(id)}/permanent`, {
      method: 'DELETE',
      body: JSON.stringify(body),
    }),
  bulkAction: (body: {
    userIds: string[];
    action: 'BLOCK' | 'UNBLOCK' | 'SUSPEND' | 'UNSUSPEND' | 'SOFT_DELETE' | 'RESTORE' | 'REVOKE_SESSIONS';
    scope: ActionScope;
    reason: string;
    suspendedUntil?: string;
  }) =>
    request<{ success: boolean; message: string; data: { succeededCount: number; failedCount: number } }>('/api/v1/admin/users/bulk-action', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  revokeUserSessions: (id: string, body: { scope: ActionScope; reason: string }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/users/${encodeURIComponent(id)}/revoke-sessions`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Customers & Drivers
  listCustomers: (p: { page: number; pageSize: number; search?: string; status?: string }) =>
    request<PagedResponse<CustomerItem>>(`/api/v1/admin/customers${buildQuery(p)}`),
  reviewDriver: (id: string, decision: 'APPROVE' | 'REJECT', expectedStatus: string) =>
    request<{ verificationStatus: string; isVerified: boolean; isOperational: boolean }>(
      `/api/v1/admin/drivers/${encodeURIComponent(id)}/verification`,
      { method: 'POST', body: JSON.stringify({ decision, expectedStatus }) },
    ),
  listDrivers: (p: { page: number; pageSize: number; search?: string; status?: string }) =>
    request<PagedResponse<DriverItem>>(`/api/v1/admin/drivers${buildQuery(p)}`),

  // Sessions
  listSessions: (p: { page: number; pageSize: number; appType?: string; activeOnly?: string }) =>
    request<PagedResponse<SessionListItem>>(`/api/v1/admin/sessions${buildQuery(p)}`),
  revokeSession: (id: string, body: { type: 'MOBILE' | 'ADMIN'; reason: string }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/sessions/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Admins & Roles
  listAdmins: () => request<{ items: AdminRecord[] }>('/api/v1/admin/admins'),
  createAdmin: (body: { email: string; fullName: string; password: string; role: AdminRole }) =>
    request<{ success: boolean; message: string }>('/api/v1/admin/admins', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  disableAdmin: (id: string) => request<{ success: boolean; message: string }>(`/api/v1/admin/admins/${encodeURIComponent(id)}/disable`, { method: 'POST' }),
  enableAdmin: (id: string) => request<{ success: boolean; message: string }>(`/api/v1/admin/admins/${encodeURIComponent(id)}/enable`, { method: 'POST' }),
  listRoles: () => request<{ items: RoleRecord[] }>('/api/v1/admin/roles'),
  listPermissions: () => request<{ items: string[] }>('/api/v1/admin/permissions'),
  updateRole: (key: string, body: { name?: string; description?: string; permissions?: string[] }) =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/roles/${encodeURIComponent(key)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  // Security & Audit
  listAuditLogs: (p: { page: number; pageSize: number; search?: string; action?: string; from?: string; to?: string }) =>
    request<PagedResponse<AuditLogItem>>(`/api/v1/admin/audit-logs${buildQuery(p)}`),
  listAuthEvents: (p: { page: number; pageSize: number; appType?: string; outcome?: string; search?: string }) =>
    request<PagedResponse<AuthEventItem>>(`/api/v1/admin/authentication-events${buildQuery(p)}`),

  // Reports
  registrationReport: (p: { from?: string; to?: string; groupBy?: 'day' | 'week' | 'month' }) =>
    request<{
      from: string;
      to: string;
      groupBy: string;
      series: Array<{ period: string; uniqueUsers: number; customers: number; drivers: number }>;
      totals: { uniqueUsers: number; customers: number; drivers: number };
    }>(`/api/v1/admin/reports/registrations${buildQuery(p)}`),
  accountStatusReport: () =>
    request<{
      global: Record<string, number>;
      customers: Record<string, number>;
      drivers: Record<string, number>;
      generatedAt: string;
    }>('/api/v1/admin/reports/accounts'),
  exportUsersCsvUrl: (p: { role?: string; status?: string; from?: string; to?: string }) =>
    `${API_URL}/api/v1/admin/reports/export${buildQuery(p)}`,

  // System
  systemHealth: () => request<SystemHealthData>('/api/v1/admin/system/health'),
  getSettings: () => request<SettingsData>('/api/v1/admin/settings'),
  updateSettings: (body: Partial<SettingsData['editable']>) =>
    request<SettingsData>('/api/v1/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};
