# Phase 1 Verification Log — One Taxi App, Two Modes (`docs/phase-1-verification.md`)

Executed on Windows 10.0.26300 (`x64`, 15.4 GB RAM), Node `v22.18.0`, npm `10.9.3`, Java `17.0.20`, Android SDK (`D:\Dev\Android\Sdk`, AVD `Medium_Phone`).
Docker/Podman/WSL2 are **not installed** on this machine; system-wide installs were intentionally skipped per ₹0 rules.

## Resolved versions

- Node: `v22.18.0` (pinned in `.node-version` / `.nvmrc`), npm `10.9.3`
- **Single Expo workspace:** `apps/mobile` (`Taxi Dev`, slug `taxi-dev`, scheme `taxidev`, Android & iOS ID `com.example.taxidev`, sole Metro port `8081`)
- `expo`: `57.0.34`, `react-native`: `0.86.3`, `react`: `19.2.3`, `expo-router`: `57.0.32`, `expo-location`: `57.0.24`, `expo-dev-client`: `57.0.22`
- `@maplibre/maplibre-react-native`: `11.5.2`
- `react-admin`: `5.15.9`, `vite`: `6.4.6`
- `@nestjs/core`: `11.2.15`, `typeorm`: `0.3.31`, `socket.io` / `socket.io-client`: `4.8.4`, `ioredis`: `5.11.1`
- Multi-arch Compose images (verified `linux/amd64` + `linux/arm64` via Docker Hub API):
  - `postgres:16-bookworm` + `postgresql-16-postgis-3` (`infrastructure/postgres/Dockerfile`)
  - `redis:7.4.12-alpine3.22`
  - `espocrm/espocrm:10.1.10`

## Acceptance matrix (P01–P16)

| ID | Status | Command / Evidence | Notes / Next action |
|---|---|---|---|
| P01 | **PASS** | Single Expo workspace `apps/mobile` on SDK `57.0.34` / RN `0.86.3`, one `app.config.ts`, one ID `com.example.taxidev` (Android & iOS), one Metro port `8081`. Legacy `apps/customer` & `apps/driver` excluded from `workspaces` without deletion | Complete |
| P02 | **PASS** | One root `D:\taxi\package-lock.json`; `expo-doctor` **21/21 PASS** (zero issues!); `typecheck` (9/9 active workspaces), `lint` (0 errors, 0 warnings), `test` (22/22 pass), `build:api`, `build:admin` (Vite 851 kB JS) | Complete |
| P03 | **BLOCKED** | `npm run setup:local` idempotent & preserves existing secrets. Live `infra:up` / `db:migrate` blocked | Docker/WSL2 not installed |
| P04 | **BLOCKED** | `01-init-databases.sh` isolates `taxi_dev` & `espocrm` with `REVOKE CONNECT`; live query pending | Requires Docker Compose Postgres/PostGIS |
| P05 | **BLOCKED** | `RedisService.runGeoSmokeTest()` + `scripts/smoke-core.mjs` ready (PING, TTL, `GEOADD lon lat`, `GEOSEARCH`, `ZREM`, cleanup) | Requires Docker Compose Redis |
| P06 | **PARTIAL** | Live NestJS verified: `/health/live` → `200`, `/health/ready` → `503 degraded` (without killing liveness), `/docs/` → `200 Swagger UI` | Ready `200` path requires live DB/Redis |
| P07 | **PASS** (automated) | Live 2-client Socket.IO test verified matching acks, correlation IDs, mode tags, extra-field rejection | Automated Node clients, **not** physical phones |
| P08 | **PARTIAL** | `EspoCrmService` unit tests PASS all paths (`disabled`, `unconfigured`, `401`, `403`, `429 -> rate_limited`, `200 HTML`, missing `list`, network error, valid `200 list`). Live `/health/crm` → `200 unconfigured` | Live CRM container, daemon, `Taxi API Diagnostics` role & key pending Docker + user setup |
| P09 | **PASS** (build + secret scan) | `build:admin` PASS; `.gitignore` restored and verified via `git check-ignore -v` on all 4 `.env` files; 0 backend secrets in `apps/admin/dist/` or `apps/mobile` | Live visual browser check against DB-backed API pending Docker |
| P10 | **NOT RUN** | `expo config --type introspect` verified single ID `com.example.taxidev`, foreground-only location permissions, background location blocked | Run `npm run android:mobile` on `Medium_Phone` AVD or USB phones |
| P11 | **NOT RUN** | iOS requires macOS + Xcode | Run `npm run ios:mobile` on Apple Silicon Mac mini |
| P12 | **PASS** | ₹0 rules verified (no Google/Firebase/SMS/paid APIs/Enterprise React-admin/EAS cloud builds). Figma `BLOCKED` disclosed in `docs/figma-audit.md` | Share Figma access or tokens to replace provisional theme |
| P13 | **PASS** | `npm run test:modes` / `apps/api/test/modes.test.ts` verified all 9 driver statuses, mismatched role/status fail-closed, approved starts offline, active ride locks both ways, online requires offline first, already-in-mode, extra fields rejected, generation tokens guard stale responses | Complete (unit/policy) |
| P14 | **PASS** (automated) | Live 2-client Socket.IO test ran **10 `CUSTOMER -> DRIVER -> CUSTOMER` cycles** on Client A while Client B stayed `DRIVER`, asserting 1 ack per ping and exact mode/ID match; pure policy test also verified 10 cycles | Physical-device gesture/back-button cycles pending P10/P11 |
| P15 | **PARTIAL** | Two automated Socket.IO clients verified side by side (`customer-only` vs switching `DRIVER`) | Physical two-phone USB test checklist in `docs/troubleshooting.md` |
| P16 | **PASS** | Live `smoke:modes` verified allowed/reverse/denied/online-locked/ride-locked + `400` on extra/unknown fields. Live disabled run (`ENABLE_DEV_DIAGNOSTICS=false`) verified `/live=200`, `/crm=404`, `/docs=404`, `/diagnostics/mode-check=404`, `/diagnostics` socket rejected | Complete |

## Overall Phase 1 status: **PARTIAL**

All unified single-app code, pure mode-switching policy, NestJS diagnostic API & disable guards, React-admin dashboard, scripts, tests (22/22), `expo-doctor` (21/21), and live REST/Socket.IO/mode-check smoke tests **PASS**. Live Docker containers (Postgres/PostGIS, Redis, EspoCRM), native Android/iOS builds, physical two-phone tests, and Figma audit remain pending external prerequisites.
