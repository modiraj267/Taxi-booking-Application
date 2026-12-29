# Phase 2 Verification Report (`docs/phase-2-verification.md`)

Executed on Windows 10.0.26300 (`x64`, 15.4 GB RAM), Node `v22.18.0`, npm `10.9.3`, Java `17.0.20`, Android SDK (`D:\Dev\Android\Sdk`).
Docker/Podman/WSL2 remain **not installed** on this host, so live PostgreSQL/Redis integration checks and native Android/iOS runs are recorded honestly as `BLOCKED` / `NOT RUN`.

## Automated & live results

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Phase 1 health, mode policy, and isolated demo intact | **PASS** | `smoke:modes` PASS, `test:modes` 12/12 PASS, `/health/live=200`, `/health/ready=503` (expected w/o Docker), `expo-doctor` 21/21 |
| 2 | Reversible TypeORM migration (`CreateAuthSchema`) | **BLOCKED** | Migration authored & registered in `data-source.ts` (`synchronize: false`); live apply/rollback requires Docker Postgres |
| 3 | Invalid input fails; new verified number creates 1 user + 1 profile + 1 `CUSTOMER` role | **PASS** (unit/E2E) | `auth.e2e.test.ts` verified non-synthetic `400`, single `CUSTOMER` role, `profileComplete: false`, `canSwitchToDriver: false`; live DB pending Docker |
| 4 | Returning number (different formatting) reuses same `user.id` | **PASS** (E2E) | `+12025550123` and `+1 (202) 555-0123` returned the exact same `user.id` |
| 5 | Wrong/expired/consumed/superseded codes, cooldown, attempt locks | **PASS** (E2E + unit) | `429 OTP_COOLDOWN` + `Retry-After`, supersede → `410`, wrong OTP → `400`; Redis Lua scripts authored for restart survival (live Redis pending Docker) |
| 6 | Concurrent verify produces exactly 1 session | **PASS** (E2E) | `Promise.all` double verify returned `[200, 410]` |
| 7 | Incomplete profile enforced; Unicode name persists; extra role/status fields rejected | **PASS** (E2E + unit) | `PATCH /users/me` rejected `roles: ['DRIVER']` with `400`, accepted `'Arpit પટેલ'` with `200`; `Stack.Protected` blocks `/customer` when `profile_incomplete` |
| 8 | Cold start restore, single-flight refresh, replay & revoked sessions | **PASS** (E2E + code) | `refresh` rotated token; replaying old token returned `401 TOKEN_REUSE_DETECTED` and revoked family 1 while session 2 stayed `200`; `sessionManager.ts` coalesces simultaneous 401 refreshes |
| 9 | Logout clears protected state/caches; late refresh cannot restore | **PASS** (E2E + code) | Idempotent `204` logout; `sessionEpoch` discards late completions; `diagnosticsApi.util.resetApiState()` clears caches; `router.replace('/sign-in')` |
| 10 | Two independent users / multi-session logout isolation | **PASS** (E2E) | Session 1 replay revocation left session 2 active; physical two-phone test pending P14 |
| 11 | Diagnostics cannot grant driver privileges; restricted accounts blocked | **PASS** | Phase 1 demo stays behind `__DEV__ && EXPO_PUBLIC_ENABLE_DEMO=true`; `canSwitchToDriver` is always `false` in Phase 2 |
| 12 | Offline startup, expired OTP, Redis down fail-closed | **PASS** (live + code) | Live NestJS w/o Redis returned `503 OTP_STORE_UNAVAILABLE` on `send-otp` (never bypassed limits) and `401` on `/auth/me`; mobile renders `offline_retry` screen without clearing valid token |
| 13 | Local inbox & dev routes inaccessible outside dev; zero secret leaks | **PASS** | `LocalInboxOtpAdapter` disabled outside `dev`/`test`, blocks path traversal; `env.validation.ts` rejects `local-inbox` in prod; `.gitignore` protects `.env` and `.otp-inbox/`; secret scans on `apps/admin/dist/` & `apps/mobile` clean |
| 14 | Lint, typecheck, `expo-doctor`, builds, tests | **PASS** | `typecheck` (9/9), `lint` (0 errors, 0 warnings), `expo-doctor` (21/21), `test` (**29/29 pass**), `build:api`, `build:admin` |
| 15 | ₹0 charges audit & real device status | **PASS** (₹0) / **NOT RUN** (devices) | Zero paid APIs/SMS/Firebase/EAS; Android `Medium_Phone` & physical phones + macOS iOS remain unrun |

## Figma status

Unchanged from Phase 1 (`BLOCKED` — `Figma could not access the requested file.` for key `8iMKO7tfYdEQH8ChnQfBki`; see `docs/figma-audit.md`). Phase 2 auth screens use the existing provisional `/unslop` stone/graphite + amber system theme.

## Next actions to move from PARTIAL → FULL

1. Install free Docker Engine + Compose in WSL2 (or Colima on macOS), run `npm run infra:up`, `npm run db:migrate`, `npm run smoke:core`, and `npm run smoke:auth`.
2. Start `Medium_Phone` AVD or USB Android device and test `npm run dev:mobile` + `npm run android:mobile` end-to-end with `npm run otp:read -- <CHALLENGE_ID>`.
3. On macOS, run `npm run ios:mobile` to verify Keychain/SecureStore and iOS `oneTimeCode` hints.
