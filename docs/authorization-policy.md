# Authorization Policy (Phase 5)

- **Driver Mode entry requires ALL of:**
  1. Valid active access token + non-revoked DB session
  2. `users.account_status === 'ACTIVE'`
  3. `user_roles` contains `'DRIVER'`
  4. `driver_profiles.driver_status === 'APPROVED'`
  5. No conflicting account-wide active ride or booking search (`users.active_ride_state`)
- **Suspension / rejection:**
  - `APPROVE` atomically inserts `'DRIVER'` role, keeps `'CUSTOMER'`, increments `users.state_version`, emits `user:roles-updated`.
  - `SUSPEND` deletes `'DRIVER'` role, increments `users.state_version`, resets active `DRIVER` sessions to `'CUSTOMER'`, keeps `'CUSTOMER'` access active.
- **No client authority:** Capabilities, roles, and verification status are computed exclusively by the server and never accepted in request bodies.
- **Fail-closed:** `toAuthUser()` falls back to `activeMode: 'CUSTOMER'` if a session row says `'DRIVER'` while `DRIVER` eligibility is no longer valid.
