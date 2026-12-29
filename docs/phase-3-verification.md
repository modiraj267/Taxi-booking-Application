# Phase 3 Verification Report (`docs/phase-3-verification.md`)

Executed on Windows 10.0.26300 (`x64`, 15.4 GB RAM), Node `v22.18.0`, npm `10.9.3`, WSL2 Docker Engine (`postgres:16-bookworm` + **PostGIS `3.7.1`**, `redis:7.4.12-alpine3.22`), and Android SDK (`D:\Dev\Android\Sdk`).

## Acceptance matrix (P3-01 – P3-17)

| ID | Status | Evidence / Command | Notes |
|---|---|---|---|
| P3-01 | **PASS** | Single workspace `apps/mobile` (`com.example.taxidev`, Metro `8081`); `expo-doctor` **21/21**; single root `package-lock.json` | Complete |
| P3-02 | **PASS** (code + live auth) | `smoke:auth` PASS; `Stack.Protected` guards `(customer)` tabs, `(onboarding)/profile`, `(auth)/sign-in` & `verify`; logout wipes SecureStore, memory, RTK Query cache, and `customerDraft` | Physical cold-start check on phone pending reload |
| P3-03 | **BLOCKED** (Figma) | `docs/phase-3-figma.md` records file `8iMKO7tfYdEQH8ChnQfBki` `BLOCKED`; reused provisional `/unslop` stone/graphite + amber system theme | Share view access or tokens to replace provisional theme |
| P3-04 | **PASS** (typecheck + bundle) | Bottom tabs (`Home`, `Activity`, `Account`) + hidden screens (`saved-addresses`, `destination`) compiled cleanly (`1,528` modules, `3.6 MB` Hermes `.hbc`); safe areas & keyboard avoidance wired | Manual Back/text-scale check on device pending |
| P3-05 | **PASS** (renderer bundle) | Real MapLibre v11 `CustomerMap` with bundled offline style (`local-style.json`), `[lng, lat]` GeoJSON validation, pan/zoom, explicit recenter button without fighting user pan, labeled `Local test map · sample data` | Interactive gesture test on phone pending reload |
| P3-06 | **PASS** (code + permissions) | `expo-location` one-shot foreground permission with pre-permission explanation; handles granted/approximate/denied/permanently-denied/GPS-disabled/open-settings; zero background permission | Live physical GPS tap check pending reload |
| P3-07 | **PASS** (code) | `useCurrentLocation` uses `reqIdRef` generation guard + `mountedRef` + logout cancellation + preserves manually selected `saved`/`manual` pickup if a late GPS fix arrives | Complete |
| P3-08 | **PASS** | `CreateSavedAddresses1735450000000` migrated on live PostgreSQL 16 (`migration:show`: 3/3 `[X]`, idempotent rerun `No migrations are pending`); live `smoke:addresses` PASS | Disposable DB rollback test optional next step |
| P3-09 | **PASS** | Live `smoke:addresses` verified `401` unauth, `400` extra `userId` & out-of-range coords, `201` create, `404` cross-account `PATCH`/`DELETE`, `200` update, `204` delete | Complete (also caught & fixed TypeORM pg `[rows, count]` bug!) |
| P3-10 | **PASS** (unit + locking) | `addresses.test.ts` verified `MAX_SAVED_ADDRESSES = 20` returning `409 CONFLICT`; Postgres repo locks owning `users` row (`FOR UPDATE`) inside transaction; UI blocks double submit | Complete |
| P3-11 | **PASS** (code + smoke) | Single RTK Query slice with `Addresses` cache tags, invalidation after mutations, `authedBaseQuery` single-flight refresh, `resetApiState()` + `customerDraftActions.clearAll()` on logout | Complete |
| P3-12 | **PASS** | `DestinationScreen` shows explicit `Address lookup is not yet connected`, saved addresses, and in-memory recent selections (max 5, cleared on logout); zero fake rides or booking writes | Complete |
| P3-13 | **PASS** | `canSwitchToDriver` remains `false`; `driver` route stays gated behind dev demo flag; zero background location tasks or `ACCESS_BACKGROUND_LOCATION` | Complete |
| P3-14 | **PASS** | Core readiness (`/health/ready=200`) and `smoke:addresses` pass with EspoCRM stopped; zero addresses/GPS/tokens sent to CRM | Complete |
| P3-15 | **PARTIAL** | Phase 2 APK built & ran on real Android phone `24069PC21I`; Phase 3 Hermes JS bundle (`1,528` modules, `3.6 MB`) verified (`EXIT=0`) | Reload phone via Metro to visually walk through new Phase 3 tabs & live CRUD |
| P3-16 | **NOT RUN** | iOS requires macOS + Xcode | Run `npm run ios:mobile` on Apple Silicon Mac mini |
| P3-17 | **PASS** | `typecheck` (9/9), `lint` (0 errors, 0 warnings), `test` (**33/33**), `build:api`, `build:admin`, `expo-doctor` (21/21), `smoke:core`, `smoke:modes`, `smoke:auth`, `smoke:addresses` all PASS; **₹0 new charges** | Complete |

## Notable live bugs caught & fixed during Phase 3

1. `TabIcon.tsx`: `color` prop typed as `ColorValue` to satisfy React Navigation strict TS.
2. `auth.module.ts`: exported `USERS_REPOSITORY` and `SESSIONS_REPOSITORY` so `CustomerModule`'s `AccessAuthGuard` resolves cleanly under NestJS DI.
3. `addresses.repository.ts`: added `unwrapPgRows()` because TypeORM's PostgreSQL driver returns `[rows, affectedCount]` for `UPDATE`/`DELETE ... RETURNING` queries.
4. `scripts/smoke-addresses.mjs`: switched second synthetic phone to valid Indian mobile format (`+9199999000xx`).

## Overall Phase 3 status: **PASS (code + live backend + Hermes bundle) / PARTIAL (pending phone UI walkthrough, iOS & Figma)**
