"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportsService = void 0;
exports.escapeCsvCell = escapeCsvCell;
exports.buildCsv = buildCsv;
const models_1 = require("../models");
const formatters_1 = require("../utils/formatters");
// Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
function escapeCsvCell(value) {
    const str = value === null || value === undefined ? '' : String(value);
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    if (/[",\n\r]/.test(safe)) {
        return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
}
function buildCsv(headers, rows) {
    const headLine = headers.map(escapeCsvCell).join(',');
    const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
    return [headLine, ...bodyLines].join('\n');
}
function parseDateRange(from, to, defaultDays = 30) {
    const end = to && !Number.isNaN(Date.parse(to)) ? new Date(to) : new Date();
    const start = from && !Number.isNaN(Date.parse(from))
        ? new Date(from)
        : new Date(end.getTime() - defaultDays * 24 * 60 * 60 * 1000);
    return { start, end };
}
exports.reportsService = {
    async getRegistrationReport(params) {
        const { start, end } = parseDateRange(params.from, params.to, 30);
        const fmt = params.groupBy === 'month' ? '%Y-%m' : params.groupBy === 'week' ? '%G-W%V' : '%Y-%m-%d';
        const [uniqueUsers, customers, drivers] = await Promise.all([
            models_1.UserModel.aggregate([
                { $match: { createdAt: { $gte: start, $lte: end } } },
                { $group: { _id: { $dateToString: { format: fmt, date: '$createdAt' } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } },
            ]),
            models_1.CustomerModel.aggregate([
                { $match: { createdAt: { $gte: start, $lte: end } } },
                { $group: { _id: { $dateToString: { format: fmt, date: '$createdAt' } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } },
            ]),
            models_1.DriverModel.aggregate([
                { $match: { createdAt: { $gte: start, $lte: end } } },
                { $group: { _id: { $dateToString: { format: fmt, date: '$createdAt' } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } },
            ]),
        ]);
        const buckets = new Map();
        const ensure = (p) => {
            if (!buckets.has(p))
                buckets.set(p, { period: p, uniqueUsers: 0, customers: 0, drivers: 0 });
            return buckets.get(p);
        };
        for (const r of uniqueUsers)
            ensure(r._id).uniqueUsers = r.count;
        for (const r of customers)
            ensure(r._id).customers = r.count;
        for (const r of drivers)
            ensure(r._id).drivers = r.count;
        const series = [...buckets.values()].sort((a, b) => a.period.localeCompare(b.period));
        return {
            from: start.toISOString(),
            to: end.toISOString(),
            groupBy: params.groupBy ?? 'day',
            series,
            totals: series.reduce((acc, cur) => ({
                uniqueUsers: acc.uniqueUsers + cur.uniqueUsers,
                customers: acc.customers + cur.customers,
                drivers: acc.drivers + cur.drivers,
            }), { uniqueUsers: 0, customers: 0, drivers: 0 }),
        };
    },
    async getAccountStatusReport() {
        const [globalAgg, custAgg, drvAgg] = await Promise.all([
            models_1.UserModel.aggregate([{ $group: { _id: '$accountStatus', count: { $sum: 1 } } }]),
            models_1.CustomerModel.aggregate([{ $group: { _id: '$accountStatus', count: { $sum: 1 } } }]),
            models_1.DriverModel.aggregate([{ $group: { _id: '$accountStatus', count: { $sum: 1 } } }]),
        ]);
        const toMap = (rows) => {
            const m = { ACTIVE: 0, BLOCKED: 0, SUSPENDED: 0, DELETED: 0 };
            for (const r of rows) {
                const key = r._id ?? 'ACTIVE';
                m[key] = (m[key] ?? 0) + r.count;
            }
            return m;
        };
        return {
            global: toMap(globalAgg),
            customers: toMap(custAgg),
            drivers: toMap(drvAgg),
            generatedAt: new Date().toISOString(),
        };
    },
    async exportUsersCsv(params) {
        const filter = {};
        if (params.role === 'CUSTOMER' || params.role === 'DRIVER') {
            filter.roles = params.role;
        }
        if (params.status && params.status !== 'ALL') {
            filter.accountStatus = params.status;
        }
        if (params.from || params.to) {
            const createdAt = {};
            if (params.from && !Number.isNaN(Date.parse(params.from)))
                createdAt.$gte = new Date(params.from);
            if (params.to && !Number.isNaN(Date.parse(params.to)))
                createdAt.$lte = new Date(params.to);
            if (Object.keys(createdAt).length > 0)
                filter.createdAt = createdAt;
        }
        const users = await models_1.UserModel.find(filter)
            .sort({ createdAt: -1 })
            .limit(5000)
            .select('publicId fullName phoneE164 email roles accountStatus phoneVerifiedAt lastLoginAt createdAt')
            .lean();
        const headers = ['User ID', 'Full Name', 'Masked Phone', 'Email', 'Roles', 'Status', 'Phone Verified', 'Last Login', 'Registered At'];
        const rows = users.map((u) => [
            u.publicId,
            u.fullName ?? '',
            (0, formatters_1.maskPhoneNumber)(u.phoneE164),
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
//# sourceMappingURL=reports.service.js.map