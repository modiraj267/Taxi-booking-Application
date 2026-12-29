# Phase 5 — Mode Switching API

## `POST /api/v1/auth/switch-mode`
Requires `Authorization: Bearer <accessToken>`.

Request:
```json
{
  "targetMode": "DRIVER",
  "idempotencyKey": "mob-1735550000-1-DRIVER",
  "confirmGoOffline": false
}
```

Response (`200 OK`):
```json
{
  "activeMode": "DRIVER",
  "roles": ["CUSTOMER", "DRIVER"],
  "driverStatus": "APPROVED",
  "isDriverOnline": false,
  "stateVersion": 13,
  "capabilities": {
    "canSwitchToCustomer": true,
    "canSwitchToDriver": true
  },
  "idempotentReplay": false
}
```

## Extended `GET /api/v1/auth/me`
Backward-compatible additions: `accountStatus`, `driver: { verificationStatus, isOnline }`, `capabilities: { canSwitchToCustomer, canSwitchToDriver }`, `stateVersion`.

## Stable Error Codes
- `INVALID_MODE` (`400`) — invalid `targetMode`, missing `idempotencyKey`, or unexpected fields
- `UNAUTHORIZED` / `SESSION_REVOKED` (`401`)
- `DRIVER_NOT_APPROVED` / `DRIVER_ROLE_REQUIRED` / `DRIVER_SUSPENDED` / `ACCOUNT_BLOCKED` (`403`)
- `OFFLINE_REQUIRED` / `RIDE_ACTIVE` / `BOOKING_ACTIVE` (`409`)

## Socket.IO Events (namespace `/driver-status`, room `user:<userId>`)
- `session:mode-updated`: `{ eventId, sessionId, activeMode, stateVersion, updatedAt }`
- `user:roles-updated`: `{ eventId, roles, verificationStatus, stateVersion, updatedAt }`
- `driver:verification-updated`: `{ applicationId, status, revision, version, timestamp }`
- `auth:session-revoked`: `{ eventId, reason, updatedAt }`

## Redis Keys (best-effort; PostgreSQL is authoritative)
- `taxi:dev:mode-switch:{sessionId}:{idempotencyKey}` (TTL 300s)
- `taxi:dev:session:{sessionId}` (TTL 3600s)
- `taxi:dev:driver:availability:{userId}` (deleted when switching to `CUSTOMER`)
