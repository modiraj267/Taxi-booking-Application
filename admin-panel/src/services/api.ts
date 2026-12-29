import type {
  AdminUser,
  CustomerDetail,
  CustomerItem,
  DashboardData,
  DriverDetail,
  DriverItem,
  PagedResponse,
} from '../types';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
export const SWAGGER_URL = `${API_URL}/docs`;

export class AdminApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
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
  const data = (await res.json().catch(() => null)) as { message?: string } | null;
  if (!res.ok) {
    throw new AdminApiError(res.status, data?.message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '' && v !== 'ALL') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const adminApi = {
  login: (email: string, password: string) =>
    request<{ admin: AdminUser }>('/api/v1/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<{ admin: AdminUser }>('/api/v1/admin/auth/me'),
  logout: () => request<void>('/api/v1/admin/auth/logout', { method: 'POST' }),
  dashboard: (days = 14) => request<DashboardData>(`/api/v1/admin/dashboard${buildQuery({ days })}`),
  listCustomers: (p: { page: number; pageSize: number; search?: string; status?: string }) =>
    request<PagedResponse<CustomerItem>>(`/api/v1/admin/customers${buildQuery(p)}`),
  getCustomer: (id: string) => request<CustomerDetail>(`/api/v1/admin/customers/${encodeURIComponent(id)}`),
  listDrivers: (p: { page: number; pageSize: number; search?: string; status?: string }) =>
    request<PagedResponse<DriverItem>>(`/api/v1/admin/drivers${buildQuery(p)}`),
  getDriver: (id: string) => request<DriverDetail>(`/api/v1/admin/drivers/${encodeURIComponent(id)}`),
};
