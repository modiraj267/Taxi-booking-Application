"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveAdminPermissions = resolveAdminPermissions;
exports.ensureSystemRolesSeeded = ensureSystemRolesSeeded;
exports.hasAllPermissions = hasAllPermissions;
const constants_1 = require("../constants");
const models_1 = require("../models");
const SYSTEM_ROLE_META = [
    { key: 'SUPER_ADMIN', name: 'Super Admin', description: 'Full platform, RBAC, security settings, and permanent deletion access.' },
    { key: 'ADMIN', name: 'Administrator', description: 'Manage customers, drivers, restrictions, soft deletion, restoration, sessions, and reports.' },
    { key: 'SUPPORT_ADMIN', name: 'Support Admin', description: 'Read user details, sessions, and audit logs; revoke sessions when assisting users.' },
    { key: 'ANALYST', name: 'Analyst', description: 'Read dashboard, user summaries, reports, exports, and system health.' },
    { key: 'VIEWER', name: 'Viewer', description: 'Read-only access to permitted overview and directory screens.' },
];
async function resolveAdminPermissions(role, overridePermissions) {
    if (role === 'SUPER_ADMIN')
        return [...constants_1.PERMISSIONS];
    let base = constants_1.ROLE_DEFAULT_PERMISSIONS[role] ?? [];
    try {
        const dbRole = await models_1.AdminRoleModel.findOne({ key: role.toUpperCase() })
            .select('permissions')
            .lean();
        if (dbRole && Array.isArray(dbRole.permissions)) {
            base = dbRole.permissions;
        }
    }
    catch {
        // fall back to built-in role defaults when DB query unavailable
    }
    const combined = new Set();
    const validSet = new Set(constants_1.PERMISSIONS);
    for (const p of base) {
        if (validSet.has(p))
            combined.add(p);
    }
    if (Array.isArray(overridePermissions)) {
        for (const p of overridePermissions) {
            if (validSet.has(p))
                combined.add(p);
        }
    }
    return [...combined];
}
async function ensureSystemRolesSeeded() {
    for (const meta of SYSTEM_ROLE_META) {
        const defaults = [...constants_1.ROLE_DEFAULT_PERMISSIONS[meta.key]];
        await models_1.AdminRoleModel.updateOne({ key: meta.key }, {
            $setOnInsert: {
                key: meta.key,
                name: meta.name,
                description: meta.description,
                permissions: defaults,
                isSystem: true,
            },
        }, { upsert: true });
    }
}
function hasAllPermissions(granted, required) {
    const set = new Set(granted);
    return required.every((p) => set.has(p));
}
//# sourceMappingURL=rbac.service.js.map