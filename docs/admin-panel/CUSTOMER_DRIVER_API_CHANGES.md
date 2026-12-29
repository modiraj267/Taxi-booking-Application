# Customer & Driver App Integration Changes (Phase 07)

No existing mobile endpoint URLs or success payload shapes were broken. Phase 07 adds granular **account restriction error codes** so both mobile apps can clearly inform users when an administrator blocks, suspends, or soft-deletes their account or revokes their session.

## New Error Codes Returned by Protected & Auth Endpoints

| HTTP | `code` | Trigger | Required Mobile Action |
|---|---|---|---|
| `403` | `ACCOUNT_BLOCKED` | Global or app-specific profile blocked by admin | Clear SecureStore tokens, dispatch logout/unauthenticated, redirect to Login, show `error.message` |
| `403` | `ACCOUNT_SUSPENDED` | Active temporary suspension (`suspendedUntil` checked server-side) | Clear SecureStore tokens, redirect to Login, show `error.message` (includes end timestamp & reason) |
| `403` | `ACCOUNT_DELETED` | Soft-deleted identity or app-specific profile | Clear SecureStore tokens, redirect to Login, show `error.message` |
| `403` | `ACCOUNT_RESTRICTED` | Legacy/generic restriction fallback | Clear SecureStore tokens, redirect to Login, show `error.message` |
| `401` | `SESSION_REVOKED` | Session revoked by admin or expired | Clear SecureStore tokens, redirect to Login |

## Affected Endpoints

- `POST /api/v1/auth/verify-otp` — never reactivates a blocked, suspended, or deleted account (returns `403` with code above).
- `POST /api/v1/auth/refresh` — rejects revoked or restricted accounts (`401`/`403`).
- `GET /api/v1/auth/me`, `POST /api/v1/users/complete-profile`, `PATCH /api/v1/users/me` — immediately enforce global + app-specific lifecycle status.

## Scope Isolation Rule (Shared Identities)

- Blocking/deleting the **CUSTOMER** profile does **not** affect an authorized **DRIVER** session (and vice versa).
- Blocking/deleting with **GLOBAL** scope affects both apps immediately.
- Expired temporary suspensions lift automatically server-side during the next auth/API check.

## Implemented In This Repo

Both `customer-app` and `driver-app` now handle these codes inside:
- `src/store/slices/authSlice.ts` (`restrictionMessage`, `clearRestrictionMessage`)
- `src/services/api/baseApi.ts` (clears SecureStore tokens & passes server message on `403`/`401` restriction)
- `src/screens/Auth/LoginScreen.tsx` (displays `restrictionMessage` clearly)

*(For the Customer App PC: pull `origin/main` or apply those 3 small edits — no new packages or `.env` changes required.)*
