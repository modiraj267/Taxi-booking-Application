# Mode Switching & Future Authenticated Server Contract

Phase 1 implements the pure transition policy (`packages/contracts`), a dev-only read-only endpoint (`POST /api/v1/diagnostics/mode-check`), and an in-memory Redux + Expo Router protected-route preview inside **`apps/mobile`**.

## Account model (single identity)

- One verified mobile number maps to **one user**, one customer profile, an optional driver profile, and server-granted `roles` (`CUSTOMER`, optionally `DRIVER`).
- Approved drivers retain `CUSTOMER`.
- Neither mobile mode grants administrative authority.
- Driver suspension/blocking (`SUSPENDED` / `BLOCKED`) is distinct from a full account block.

## Future authenticated endpoints (documented only — NOT implemented in Phase 1)

### `GET /api/v1/auth/me`
Returns the authoritative account snapshot derived strictly from the validated session:

```json
{
  "userId": "opaque-id",
  "roles": ["CUSTOMER", "DRIVER"],
  "activeMode": "CUSTOMER",
  "driverStatus": "APPROVED",
  "isDriverOnline": false,
  "rideState": "NONE",
  "rideRole": null
}
```

### `POST /api/v1/auth/switch-mode`
Request body:

```json
{
  "targetMode": "DRIVER",
  "idempotencyKey": "uuid-v4"
}
```

Server requirements for Phase 2+:
1. Derive user identity solely from the verified session/JWT (never accept `userId`, `roles`, or `driverStatus` from the client).
2. Execute inside a PostgreSQL transaction locking the user/driver state row.
3. Re-check eligibility, suspension, driver role, active bookings/offers, and `isDriverOnline` across all sessions.
4. Reject self-acceptance of a ride, privilege escalation, and conflicting concurrent switches with typed errors (`DRIVER_NOT_APPROVED`, `OFFLINE_REQUIRED`, `RIDE_ACTIVE`, etc.).
5. Enforce permissions on **every** sensitive REST operation and socket event — UI guards alone never grant authority.

## Future online-driver → Customer transition checklist

1. Mark driver unavailable (`isDriverOnline = false`) in PostgreSQL inside the transaction.
2. Invalidate any outstanding ride offers.
3. Remove the driver member from Redis GEO sorted sets explicitly (heartbeat TTL keys do not remove sorted-set members).
4. Leave driver Socket.IO rooms and stop all driver foreground/background location tasks.
5. Reject stale callbacks arriving after the transition epoch/version.
6. Coordinate retries and reconciliation if Redis, Socket.IO, or the device drops offline. Never silently abandon an active trip.
7. Revalidate snapshot on restart, logout, role revocation, and device change.
