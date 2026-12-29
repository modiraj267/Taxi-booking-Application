# Phase 5 — Mode Switching Architecture

Single Expo app (`apps/mobile`), one identity per user (`users`), session-scoped `active_mode` (`sessions.active_mode`), and account-wide operational safety locks (`users.active_ride_state`, `users.active_ride_role`, `users.state_version`).

## Separation of Four Independent Concepts
1. **Roles (`user_roles`):** Server-authorized permissions (`CUSTOMER`, `DRIVER`). Never accepted from client.
2. **Active mode (`sessions.active_mode`):** Per-device/per-session UI mode (`CUSTOMER` or `DRIVER`). Device A can use Customer Mode while Device B uses Driver Mode.
3. **Driver verification status (`driver_profiles.driver_status`):** Eligibility lifecycle from Phase 4 (`NOT_APPLIED` → `APPROVED` / `REJECTED` / `SUSPENDED` / `BLOCKED`).
4. **Driver availability (`driver_profiles.is_online`):** Operational availability — entering Driver Mode **never** sets `is_online = true`.

## Navigation Isolation
- Protected group `apps/mobile/app/(driver-mode)/` (`driver-home`, `driver-account`) is guarded by `<Stack.Protected guard={realDriverAllowed}>` checking `activeMode === 'DRIVER' && driverStatus === 'APPROVED' && roles.includes('DRIVER')`.
- Switching calls `router.replace('/driver-home')` or `router.replace('/home')`, clearing stack history so Android Back cannot return to the inactive mode.
- Cold starts restore authoritative `activeMode` via `GET /api/v1/auth/me`.
- Legacy Phase 1 demo mode switcher stays isolated behind `EXPO_PUBLIC_ENABLE_DEMO`.
