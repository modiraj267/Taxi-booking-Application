# CRM Integration & Future Ownership (`docs/crm.md`)

## Phase 1 scope

- Standalone unmodified `espocrm/espocrm:10.1.10` + `docker-daemon.sh` via Compose `crm` profile.
- Server-only `EspoCrmModule` calls `GET /api/v1/Case?maxSize=1` with `X-Api-Key`, discards records, and returns only sanitized status (`disabled | unconfigured | connected | unauthorized | forbidden | rate_limited | unavailable | invalid_response`).
- Treats `200 text/html` (e.g. login page) as `invalid_response`. Never logs API keys or response bodies.
- Core API readiness (`/api/v1/health/ready`) and the mobile app never depend on CRM availability.
- Restricted API-user setup instructions live in [`infrastructure/crm/README.md`](../infrastructure/crm/README.md).

## Single-Contact identity rule (one user, two modes)

- **One Contact per platform user**, matched by one stable, opaque `externalUserId`.
- An approved driver **remains the same customer Contact** — never duplicate a Contact when switching modes.
- Future synchronization must be idempotent by `externalUserId`.
- Put the role context (`CUSTOMER` or `DRIVER`) of a support incident on its **`Case`**, linked by opaque `rideExternalId` where appropriate.
- Switching UI mode in the app **never** creates CRM records or alters verification status.

## System-of-record ownership

| Domain | Authoritative owner | Never replicate to CRM |
|---|---|---|
| Identity, login, OTP, JWT, roles, mode state | **NestJS + PostgreSQL (`taxi_dev`)** | Passwords, tokens, signing secrets |
| Driver verification & KYC | **NestJS + secure object storage** | ID documents, raw PII scans |
| Rides, pricing, fares, refunds, ledger | **NestJS + PostgreSQL + Redis** | Bank details, payment credentials |
| GPS breadcrumb history | **NestJS / dedicated store** | Full raw GPS history |
| Support tickets, notes, escalations | **EspoCRM** | — |

## Future role mapping to 15 admin modules

- **Support agent:** Support cases, customer notes, announcements (read-only on rides/transactions)
- **Finance operator:** Transactions, refunds, fares/commissions ledger
- **Operations dispatcher:** Live monitoring, ride management, manual assignment, driver verification
- **Super admin:** Staff roles, promo codes, settings, analytics (server-enforced authorization)

## Phase 4 durable outbox

- Table `crm_outbox` stores idempotent events (`driver.application.submitted`, `driver.application.reviewed`, `driver.suspended`) keyed by unique `dedupe_key`.
- Payload contains only opaque `externalUserId`, `applicationId`, `status`, `revision`, and `occurredAt` — **zero** KYC documents, storage keys, SHA-256 hashes, ID numbers, tokens, or GPS.
- `CrmOutboxService.flushPending()` retries with bounded exponential backoff (max 5 attempts) using optional `ESPOCRM_SYNC_API_KEY` and custom field `ESPOCRM_EXTERNAL_ID_FIELD` (default `cExternalUserId`).
- CRM downtime or missing keys never block submission, approval, or suspension.
- **Live CRM write status:** `BLOCKED` (EspoCRM container/API key not provisioned on this machine).
