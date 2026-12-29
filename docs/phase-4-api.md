# Phase 4 — API Reference

All routes use prefix `/api/v1`.

## Driver Onboarding (Authenticated Customer Bearer JWT)
| Method | Path | Purpose | Errors |
|--------|------|---------|--------|
| `GET` | `/drivers/me/application` | Current application snapshot, docs metadata, vehicle, timeline, `driverEligible` | `401` |
| `POST` | `/drivers/me/application` | Idempotently create/resume draft (or open new revision from `RESUBMISSION_REQUIRED`) | `401` |
| `PATCH` | `/drivers/me/application` | Update allowlisted `fullName`, `city`, `licenceExpiryDate`, `consentAccepted`, `consentVersion` with `expectedVersion` | `400`, `409` (`APPLICATION_LOCKED`/`VERSION_CONFLICT`) |
| `PUT` | `/drivers/me/application/vehicle` | Save `category`, `make`, `model`, `year`, `registrationNumber` with `expectedVersion` | `400`, `409` |
| `POST` | `/drivers/me/application/documents` | Multipart single file (`file`, `documentType`, `expectedRevision`); magic-byte verified JPEG/PNG/PDF, max 10 MB | `400`, `409`, `413`, `415` |
| `GET` | `/drivers/me/application/documents/:id/content` | Owner-only private stream (`Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`) | `404` |
| `DELETE` | `/drivers/me/application/documents/:id` | Delete document from active `DRAFT` (owner only) | `404`, `409` |
| `POST` | `/drivers/me/application/submit` | Validate consent, personal info, vehicle, and all 5 required docs; idempotent via `idempotencyKey` | `400`, `409` |
| `POST` | `/drivers/me/application/resubmit` | Submit corrected revision `r > 1` using same validations | `400`, `409` |

## Staff Auth & Admin Verification (HttpOnly Cookie `taxi_admin_sid` + `x-csrf-token`)
| Method | Path | Role | Purpose |
|--------|------|------|---------|
| `POST` | `/admin/auth/login` | Public (rate-limited 5/15m) | Verify scrypt password, set HttpOnly cookie + return CSRF token |
| `GET` | `/admin/auth/me` | Staff | Return active staff user & CSRF token |
| `POST` | `/admin/auth/logout` | Staff | Revoke DB session and clear cookies |
| `GET` | `/admin/driver-applications` | `DRIVER_REVIEWER`, `ADMIN` | Paginated list filterable by `status` |
| `GET` | `/admin/driver-applications/:id` | `DRIVER_REVIEWER`, `ADMIN` | Full detail + historical revisions + audit timeline |
| `GET` | `/admin/driver-applications/:id/documents/:documentId/content` | `DRIVER_REVIEWER`, `ADMIN` | Audited private document stream |
| `POST` | `/admin/driver-applications/:id/review` | `START_REVIEW`/`REQUEST_CORRECTION`: Reviewer or Admin; `APPROVE`/`REJECT`: **ADMIN only** | Row-locked state transition with `expectedVersion` |
| `POST` | `/admin/drivers/:id/suspend` | **ADMIN only** | Suspend driver & revoke `DRIVER` role immediately |

## Realtime Socket.IO
- Path: `/socket.io`, Namespace: `/driver-status`
- Auth: Handshake `auth: { token: "<accessToken>" }` verified against DB session + active user.
- Room: Server-derived `user:<userId>` only.
- Event: `driver:verification-updated` → `{ applicationId, status, revision, version, timestamp }` (emitted post-commit, zero document data).
