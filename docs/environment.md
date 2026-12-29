# Environment Variables

All `.env` files are gitignored. Run `npm run setup:local` to generate strong random secrets safely without rotating existing files. Never commit real values or put server secrets into `EXPO_PUBLIC_*` or `VITE_*`.

## `apps/api/.env` (server-only)

| Variable | Safe template default | Required | Sensitive | Purpose |
|---|---|---|---|---|
| `APP_ENV` | `development` | Yes | No | `development`, `test`, or `production`. |
| `ENABLE_DEV_DIAGNOSTICS` | `false` (`true` in local dev `.env`) | Yes | No | Gates Swagger (`/docs`), `/health/crm`, `/diagnostics/mode-check`, and Socket.IO `/diagnostics`. |
| `HOST` / `PORT` | `127.0.0.1` / `3000` | Yes | No | Loopback REST + Socket.IO listener. |
| `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USER` | `127.0.0.1` / `5432` / `taxi_dev` / `taxi_app` | Yes | No | Restricted runtime Postgres role (non-superuser). |
| `DB_PASSWORD` | placeholder | Yes (ready) | **Yes** | Runtime role password. |
| `DB_MIGRATION_USER` / `DB_MIGRATION_PASSWORD` | `taxi_migrator` / placeholder | CLI only | **Yes** | Migration-only credentials for `db:migrate` / `db:status` / `db:revert`. |
| `REDIS_URL` | placeholder | Yes (ready) | **Yes** | Authenticated Redis URI. |
| `REDIS_KEY_PREFIX` | `taxi:dev:` | No | No | Key namespace prefix. |
| `ADMIN_ORIGIN` | `http://127.0.0.1:5173` | Yes | No | Restricted browser CORS origin(s). |
| `CRM_ENABLED` | `true` | No | No | Toggle CRM health check cleanly. |
| `ESPOCRM_BASE_URL` | `http://127.0.0.1:8080` | When CRM on | No | EspoCRM site URL (`/api/v1` normalized once). |
| `ESPOCRM_API_KEY` | empty | For live CRM | **Yes** | Restricted `taxi-api-dev` API key. |
| `CRM_TIMEOUT_MS` / `REQUEST_TIMEOUT_MS` | `4000` / `8000` | No | No | Bounded HTTP timeouts. |
| `LOG_LEVEL` | `info` | No | No | Log level. |

## `infrastructure/.env` (Compose only)

Contains `POSTGRES_SUPERUSER(_PASSWORD)`, `TAXI_MIGRATOR_PASSWORD`, `TAXI_APP_PASSWORD`, `REDIS_PASSWORD`, `ESPOCRM_DB_PASSWORD`, `ESPOCRM_ADMIN_USERNAME`, `ESPOCRM_ADMIN_PASSWORD` (all **sensitive**), plus `ESPOCRM_SITE_URL` and ports (`5432`, `6379`, `8080`).

## Client variables (non-secret public config only)

- `apps/mobile/.env`: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SOCKET_URL`, `EXPO_PUBLIC_MAP_MODE`, `EXPO_PUBLIC_ENABLE_DEMO` (`false` in `.env.example`, `true` in local dev `.env`; preview also requires `__DEV__`)
- `apps/admin/.env`: `VITE_API_URL`, `VITE_CRM_URL`
