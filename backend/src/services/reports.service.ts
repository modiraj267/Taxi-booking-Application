import { CustomerModel, DriverModel, UserModel } from '../models';
import { maskPhoneNumber } from '../utils/formatters';

// Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const headLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headLine, ...bodyLines].join('\n');
}

function parseDateRange(from?: string, to?: string, defaultDays = 30): { start: Date; end: Date } {
  const end = to && !Number.isNaN(Date.parse(to)) ? new Date(to) : new Date();
  const start =
    from && !Number.isNaN(Date.parse(from))
      ? new Date(from)
      : new Date(end.getTime() - defaultDays * 24 * 60 * 60 * 1000);
  return { start, end };
}

export const reportsService = {
  async getRegistrationReport(params: { from?: string; to?: string; groupBy?: 'day' | 'week' | 'month' }) {
    const { start, end } = parseDateRange(params.from, params.to, 30);
    const fmt = params.groupBy === 'month' ? '%Y-%m' : params.groupBy === 'week' ? '%G-W%V' : '%Y-%m-%d';

    const [uniqueUsers, customers, drivers] = await Promise.all([
      UserModel.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end } } },
        { $group: { _id: { $dateToString: { format: fmt, date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      CustomerModel.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end } } },
        { $group: { _id: { $dateToString: { format: fmt, date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      DriverModel.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end } } },
        { $group: { _id: { $dateToString: { format: fmt, date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const buckets = new Map<string, { period: string; uniqueUsers: number; customers: number; drivers: number }>();
    const ensure = (p: string) => {
      if (!buckets.has(p)) buckets.set(p, { period: p, uniqueUsers: 0, customers: 0, drivers: 0 });
      return buckets.get(p)!;
    };
    for (const r of uniqueUsers as Array<{ _id: string; count: number }>) ensure(r._id).uniqueUsers = r.count;
    for (const r of customers as Array<{ _id: string; count: number }>) ensure(r._id).customers = r.count;
    for (const r of drivers as Array<{ _id: string; count: number }>) ensure(r._id).drivers = r.count;

    const series = [...buckets.values()].sort((a, b) => a.period.localeCompare(b.period));
    return {
      from: start.toISOString(),
      to: end.toISOString(),
      groupBy: params.groupBy ?? 'day',
      series,
      totals: series.reduce(
        (acc, cur) => ({
          uniqueUsers: acc.uniqueUsers + cur.uniqueUsers,
          customers: acc.customers + cur.customers,
          drivers: acc.drivers + cur.drivers,
        }),
        { uniqueUsers: 0, customers: 0, drivers: 0 },
      ),
    };
  },

  async getAccountStatusReport() {
    const [globalAgg, custAgg, drvAgg] = await Promise.all([
      UserModel.aggregate([{ $group: { _id: '$accountStatus', count: { $sum: 1 } } }]),
      CustomerModel.aggregate([{ $group: { _id: '$accountStatus', count: { $sum: 1 } } }]),
      DriverModel.aggregate([{ $group: { _id: '$accountStatus', count: { $sum: 1 } } }]),
    ]);

    const toMap = (rows: Array<{ _id: string | null; count: number }>) => {
      const m: Record<string, number> = { ACTIVE: 0, BLOCKED: 0, SUSPENDED: 0, DELETED: 0 };
      for (const r of rows) {
        const key = r._id ?? 'ACTIVE';
        m[key] = (m[key] ?? 0) + r.count;
      }
      return m;
    };

    return {
      global: toMap(globalAgg as Array<{ _id: string | null; count: number }>),
      customers: toMap(custAgg as Array<{ _id: string | null; count: number }>),
      drivers: toMap(drvAgg as Array<{ _id: string | null; count: number }>),
      generatedAt: new Date().toISOString(),
    };
  },

  async exportUsersCsv(params: { role?: string; status?: string; from?: string; to?: string }): Promise<string> {
    const filter: Record<string, unknown> = {};
    if (params.role === 'CUSTOMER' || params.role === 'DRIVER') {
      filter.roles = params.role;
    }
    if (params.status && params.status !== 'ALL') {
      filter.accountStatus = params.status;
    }
    if (params.from || params.to) {
      const createdAt: Record<string, Date> = {};
      if (params.from && !Number.isNaN(Date.parse(params.from))) createdAt.$gte = new Date(params.from);
      if (params.to && !Number.isNaN(Date.parse(params.to))) createdAt.$lte = new Date(params.to);
      if (Object.keys(createdAt).length > 0) filter.createdAt = createdAt;
    }

    const users = await UserModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(5000)
      .select('publicId fullName phoneE164 email roles accountStatus phoneVerifiedAt lastLoginAt createdAt')
      .lean<
        Array<{
          publicId: string;
          fullName: string | null;
          phoneE164: string;
          email: string | null;
          roles: string[];
          accountStatus: string;
          phoneVerifiedAt: Date | null;
          lastLoginAt: Date | null;
          createdAt: Date;
        }>
      >();

    const headers = ['User ID', 'Full Name', 'Masked Phone', 'Email', 'Roles', 'Status', 'Phone Verified', 'Last Login', 'Registered At'];
    const rows = users.map((u) => [
      u.publicId,
      u.fullName ?? '',
      maskPhoneNumber(u.phoneE164),
      u.email ?? '',
      u.roles.join('|'),
      u.accountStatus,
      u.phoneVerifiedAt ? 'YES' : 'NO',
      u.lastLoginAt ? u.lastLoginAt.toISOString() : '',
      u.createdAt.toISOString(),
    ]);
    return buildCsv(headers, rows);
  },
};
