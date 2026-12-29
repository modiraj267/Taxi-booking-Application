# Taxi Booking Enterprise Admin Panel Guide (Phase 07)

## Stack & URLs
- **Admin Panel:** `http://127.0.0.1:5173` (React 19 + Vite + TypeScript + MUI 6 + Recharts + Lucide)
- **Shared Backend:** `http://127.0.0.1:3000/api/v1` (Node.js + Express 5 + Mongoose + MongoDB Atlas + Redis)
- **Swagger UI:** `http://localhost:3000/docs`
- **OpenAPI JSON:** `http://localhost:3000/openapi.json` (exported snapshot: `docs/admin-panel/admin.openapi.json`)

## Sidebar Modules (Permission-Gated)
- **OVERVIEW:** Dashboard (real MongoDB KPIs, trends, status pie chart, role bar chart, health, recent actions)
- **USER MANAGEMENT:** All Users, Customers, Drivers, Blocked Accounts, Suspended Accounts, Deleted Accounts
- **SECURITY:** Active Sessions, Auth Activity, Admin Users, Roles & Permissions, Audit Logs
- **REPORTS:** Registration Reports (daily/weekly/monthly), Account Status Reports, formula-safe CSV Export
- **SYSTEM:** System Health, Settings (editable display/retention settings + read-only security policies)
- **ACCOUNT:** My Profile (change password, logout all sessions), Logout

## Roles & Key Permissions Matrix
| Role | Capabilities |
|---|---|
| `SUPER_ADMIN` | Full access including Admin management, Roles management, and restricted Permanent Deletion |
| `ADMIN` | Users, Customers, Drivers, Block/Unblock, Suspend/Unsuspend, Soft Delete, Restore, Sessions, Audit Logs, Reports/CSV |
| `SUPPORT_ADMIN` | Read users/customers/drivers/sessions/audit logs, revoke sessions |
| `ANALYST` | Read dashboard, users, reports, CSV exports, system health |
| `VIEWER` / `READ_ONLY` | Read-only overview and directory access |

*(All permissions are enforced server-side via `requirePermission(...)` — sidebar hiding is UX only.)*

## Account Lifecycle & Deletion Safety
- **Statuses:** `ACTIVE`, `BLOCKED`, `SUSPENDED`, `DELETED`
- **Scopes:** `CUSTOMER`, `DRIVER`, `GLOBAL`
- **Soft Delete (default):** Revokes affected sessions, blocks OTP/refresh reactivation, hides from active lists, preserves recoverable data in Deleted Accounts.
- **Restore:** Checks normalized phone conflict, clears deletion metadata, **never restores revoked sessions** (user must sign in again).
- **Permanent Delete (Super Admin only):** Requires `GET /users/:id/permanent-delete-preview`, recent password reauthentication (`POST /admin/auth/reauthenticate`, 15-min window), typed confirmation (`DELETE <FIRST8>`), and reason. Protects unaffected profile on shared identities.

## MongoDB Collections (No Breaking Drops)
- Existing (extended additively): `users`, `customer_profiles`, `driver_profiles`, `auth_sessions`, `admin_users`, `audit_logs`
- New Phase 07 collections: `admin_roles`, `admin_sessions`, `authentication_events`, `system_settings`, `account_deletion_requests`

## Rollback Note
All schema additions are strictly optional/defaulted fields. No existing records are deleted or altered. Rolling back code requires no destructive DB migration.

## Known Store / Production Blockers (Out of Phase 07 Scope)
- Real SMS gateway (MSG91/Twilio + DLT or Firebase Blaze) pending provider approval.
- In-app mobile user-initiated deletion UI & public web deletion request URL (required before Play Store/App Store launch).
- Admin TOTP 2FA enrollment UI & HTTPS reverse proxy in production.
- Remember to rotate the previously shared MongoDB Atlas password in Atlas and update `backend/.env`.
