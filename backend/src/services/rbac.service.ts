import { PERMISSIONS, ROLE_DEFAULT_PERMISSIONS, type AdminRole, type Permission } from '../constants';
import { AdminRoleModel } from '../models';

const SYSTEM_ROLE_META: Array<{ key: AdminRole; name: string; description: string }> = [
  { key: 'SUPER_ADMIN', name: 'Super Admin', description: 'Full platform, RBAC, security settings, and permanent deletion access.' },
  { key: 'ADMIN', name: 'Administrator', description: 'Manage customers, drivers, restrictions, soft deletion, restoration, sessions, and reports.' },
  { key: 'SUPPORT_ADMIN', name: 'Support Admin', description: 'Read user details, sessions, and audit logs; revoke sessions when assisting users.' },
  { key: 'ANALYST', name: 'Analyst', description: 'Read dashboard, user summaries, reports, exports, and system health.' },
  { key: 'VIEWER', name: 'Viewer', description: 'Read-only access to permitted overview and directory screens.' },
];

export async function resolveAdminPermissions(
  role: string,
  overridePermissions?: readonly string[] | null,
): Promise<Permission[]> {
  if (role === 'SUPER_ADMIN') return [...PERMISSIONS];

  let base: readonly string[] = ROLE_DEFAULT_PERMISSIONS[role as AdminRole] ?? [];
  try {
    const dbRole = await AdminRoleModel.findOne({ key: role.toUpperCase() })
      .select('permissions')
      .lean<{ permissions: Permission[] }>();
    if (dbRole && Array.isArray(dbRole.permissions)) {
      base = dbRole.permissions;
    }
  } catch {
    // fall back to built-in role defaults when DB query unavailable
  }

  const combined = new Set<Permission>();
  const validSet = new Set<string>(PERMISSIONS);
  for (const p of base) {
    if (validSet.has(p)) combined.add(p as Permission);
  }
  if (Array.isArray(overridePermissions)) {
    for (const p of overridePermissions) {
      if (validSet.has(p)) combined.add(p as Permission);
    }
  }
  return [...combined];
}

export async function ensureSystemRolesSeeded(): Promise<void> {
  for (const meta of SYSTEM_ROLE_META) {
    const defaults = [...ROLE_DEFAULT_PERMISSIONS[meta.key]];
    await AdminRoleModel.updateOne(
      { key: meta.key },
      {
        $setOnInsert: {
          key: meta.key,
          name: meta.name,
          description: meta.description,
          permissions: defaults,
          isSystem: true,
        },
      },
      { upsert: true },
    );
  }
}

export function hasAllPermissions(granted: readonly Permission[], required: readonly Permission[]): boolean {
  const set = new Set<Permission>(granted);
  return required.every((p) => set.has(p));
}
