# Authentication & App-Bound Sessions

## Flow (Both Apps)

1. `SplashScreen` restores session from `Expo SecureStore` (`GET /api/v1/auth/me`, falling back to `POST /api/v1/auth/refresh`).
2. New users see `OnboardingScreen`, then choose **Sign In** or **Create Account**.
3. `POST /api/v1/auth/send-otp` creates a random 6-digit OTP stored as a keyed HMAC-SHA256 digest in Redis with:
   - `appType` binding (`CUSTOMER` or `DRIVER`)
   - 5-minute TTL
   - 60-second resend cooldown
   - Max 5 verification attempts per challenge
   - Hourly phone and IP rate limits
4. `POST /api/v1/auth/verify-otp` validates the app-bound challenge atomically (single-use Lua script), creates or loads the single `users` identity by E.164 phone number, enrolls `CUSTOMER` or `DRIVER` role safely, and creates an app-bound `auth_sessions` record.
5. Users with `isProfileComplete === false` are routed to `CompleteProfileScreen` (`POST /api/v1/users/complete-profile`).
6. Authenticated users with complete profiles land on their app's Home Screen.
7. `POST /api/v1/auth/refresh` performs single-use refresh token rotation. Consumed token hashes are tracked in Redis so replaying a rotated token revokes the entire session family.
8. `POST /api/v1/auth/logout` revokes only the active app session; logging out of Customer App does not terminate Driver App.

## Cross-App Security

- OTP challenges issued for `CUSTOMER` cannot be verified by `DRIVER` (`403 APP_MISMATCH`).
- Access JWTs contain `app: 'CUSTOMER' | 'DRIVER'` and must match the session and optional `X-App-Type` header.
- Driver registration creates a `PENDING_VERIFICATION` profile with `isVerified: false` and `isOperational: false`.
