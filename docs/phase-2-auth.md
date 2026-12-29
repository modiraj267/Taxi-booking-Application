# Phase 2 • Shared Mobile Authentication & Account Management

One app (`apps/mobile`), one verified phone number per user, one login for both Customer and Driver modes.

## Key security decisions

- **No secrets in Redux or AsyncStorage:** Raw OTPs, access tokens, and refresh tokens flow strictly through `apps/mobile/src/services/session/authTransport.ts` outside Redux. `refreshToken` is stored in `expo-secure-store` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`); `accessToken` stays strictly in memory.
- **Single-flight refresh & session epoch:** Simultaneous `401` responses share one refresh request and retry once. OTP, logout, and refresh itself never auto-retry. Logout increments `sessionEpoch` so late responses cannot restore a logged-out session.
- **RFC 9700 refresh rotation & replay detection:** Every refresh rotates the opaque 256-bit token and saves the previous SHA-256 digest in `consumed_refresh_tokens`. Replaying a consumed digest immediately revokes the entire `family_id`.
- **Per-request session validation:** `AccessAuthGuard` verifies the HS256 JWT (`iss`, `aud`, `sub`, `sid`, `exp`), confirms the session is active and unrevoked in PostgreSQL, and confirms `account_status === 'ACTIVE'`.
- **Indistinguishable challenges & rate limits:** `POST /auth/send-otp` returns identical `202` payloads for new and returning users. Redis Lua scripts enforce 5-min TTL, 60-sec cooldown, 5 sends/hour per phone, hourly IP limit, and 5 wrong guesses across replacement challenges — failing closed with `503` if Redis is unavailable.
- **Local developer OTP inbox:** `LocalInboxOtpAdapter` writes restricted `0o600` JSON files to ignored `apps/api/.otp-inbox/`, blocks path traversal via strict UUID matching, sweeps on startup/supersession/consume/expiry, and is **forbidden outside `development`/`test`**. Never exposed over HTTP.
- **Phase 2 boundaries:** New sessions stay in `CUSTOMER` mode (`canSwitchToDriver: false`). Profile updates (`PATCH /users/me`) accept **only** `displayName` (trimmed Unicode 1–80 chars, no control characters) and reject `roles`, `driverStatus`, `phone`, `accountStatus`, or `id`. EspoCRM remains untouched — login works with CRM stopped. Future CRM mapping uses **one Contact per user** via opaque user ID (never duplicated on mode switch).

## Endpoints (`/api/v1`)

| Method & path | Body / Auth | Success | Key errors |
|---|---|---|---|
| `POST /auth/send-otp` | `{"phone":"+12025550123"}` | `202` challenge | `400`, `429` (`Retry-After`), `503` |
| `POST /auth/resend-otp` | `{"challengeId":"<uuid>"}` | `202` replacement | `400`, `410`, `429`, `503` |
| `POST /auth/verify-otp` | `{"challengeId":"<uuid>","otp":"<6 digits>"}` | `200` session + user | `400`, `403`, `410`, `429`, `503` |
| `POST /auth/refresh` | `{"refreshToken":"<opaque>"}` | `200` rotated pair | `401` (`TOKEN_REUSE_DETECTED`), `403` |
| `GET /auth/me` | `Bearer <accessToken>` | `200` user | `401`, `403` |
| `PATCH /users/me` | `Bearer` + `{"displayName":"Arpit"}` | `200` user | `400`, `401`, `403` |
| `POST /auth/logout` | `{"refreshToken":"<opaque>"}` | `204` idempotent | — |

## Synthetic test numbers (default allowlist)

Prefixes in `OTP_SYNTHETIC_ALLOWLIST`: `+120255501`, `+9100000`, `+91999990` (for example `+12025550123` or `+919999900001`). Retrieve generated codes interactively on the backend host:

```bash
npm run otp:read -- <CHALLENGE_ID>
```
