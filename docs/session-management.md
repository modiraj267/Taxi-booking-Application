# Session Management & Multi-Device Behavior (Phase 5)

- Refresh tokens stay stored solely as SHA-256 hashes in PostgreSQL `sessions` and in `expo-secure-store` on-device (never Redux/AsyncStorage/logs).
- `sessions.active_mode` is scoped per session/device, so Device A (`CUSTOMER`) and Device B (`DRIVER`) operate independently under one account.
- Operational locks (`users.active_ride_state`, `users.active_ride_role`, `driver_profiles.is_online`) are account-wide so future ride services prevent self-booking or conflicting active rides across sessions.
- Token refresh preserves the session row (`id` and `active_mode`), so cold restarts and refreshed tokens return the exact authoritative `activeMode`.
- Logging out revokes only the current session and clears all client caches, mode drafts, and pending uploads.
