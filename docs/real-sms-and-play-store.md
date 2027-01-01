# Production Real SMS OTP & Google Play Store Guide

## Critical Architectural Decision Required (Before Enabling Billing)

There is a direct conflict between two requested options:

| Option | Real SMS OTP? | Shows Actual OTP in Backend Console? | Provider & Billing |
|---|---|---|---|
| **Option A — Firebase Phone Auth** | Yes (via Firebase) | **NO** — Firebase never exposes its generated OTP to Express | Requires **Blaze (pay-as-you-go)** plan on Firebase for real SMS beyond limited test quotas; requires `google-services.json`, `GoogleService-Info.plist`, SHA-1/SHA-256, Play Integrity, APNs. |
| **Option B — Backend-Managed OTP + SMS Gateway (e.g. MSG91 / Twilio Verify)** | Yes (via SMS gateway) | **YES** — Express generates the 6-digit OTP, sends that exact OTP through the SMS gateway, hashes it in Redis, and prints the dev box when `NODE_ENV=development && ENABLE_OTP_CONSOLE_LOG=true`. | Requires paid SMS credits + **India DLT registration** (mandatory for commercial SMS in India via MSG91/etc.). |

> **Current state:** No paid billing or SMS provider has been activated. The active runtime keeps **one** clean authentication system (backend-managed OTP + Redis HMAC hashing + formatted local dev console box). `User.model.ts` already includes an optional sparse-unique `firebaseUid` field if you approve migrating to Firebase later.

## India SMS Pricing & Cost Control Notes

- **Firebase Phone Auth**: Requires Blaze plan. India SMS rates are charged per SMS verification sent beyond Google's small free/no-cost allowance. Set budget alerts in Google Cloud — note that alerts are **notifications only, not hard spending caps**. Enable SMS Region Policy (allow only required countries, e.g. India) to prevent SMS pumping fraud.
- **MSG91 / Indian SMS Gateways**: Usually cheaper per SMS in India than international gateways, but require **DLT entity + sender ID + OTP template approval** (TRAI rule).
- **Local Dev Testing (₹0)**: Use `NODE_ENV=development` + `ENABLE_OTP_CONSOLE_LOG=true` (formatted box prints strictly to local backend stdout, never to log files, Admin Panel, Swagger, or production).

## Firebase Setup Checklist (If You Choose Option A)

1. Create **one** Firebase project (same project for both apps).
2. Enable **Phone** sign-in provider in Firebase Authentication.
3. Add **SMS Region Policy** (restrict to target countries, e.g., `IN`).
4. Register **two** Android apps:
   - Customer: `com.taxibooking.customer` → download `google-services.json` into `customer-app/`
   - Driver: `com.taxibooking.driver` → download `google-services.json` into `driver-app/`
5. Add **debug + release + Google Play App Signing** SHA-1 and SHA-256 fingerprints to both Firebase Android apps.
6. Register **two** iOS apps (`com.taxibooking.customer`, `com.taxibooking.driver`), upload APNs key, and place `GoogleService-Info.plist` in each app.
7. Generate a **Firebase Admin SDK** service account strictly for `backend/` (env vars only; never commit JSON; never place inside mobile apps).

## Google Play Store Readiness Checklist

- Separate package IDs: `com.taxibooking.customer` & `com.taxibooking.driver` (`PASS`).
- Zero `READ_SMS` / `RECEIVE_SMS` permissions (`PASS` — uses OS `sms-otp` / `oneTimeCode` autofill hint only).
- HTTPS backend URL for production builds (`REQUIRED` before release).
- Privacy Policy URL & Terms & Conditions URL (`REQUIRED` before Play Store submission).
- Data Safety declaration covering phone number, name, email, and authentication (`REQUIRED`).
- Compliant **in-app account deletion** flow (`REQUIRED` by Google Play before publishing).
- Release keystore signing + Google Play App Signing SHA-1/SHA-256 registered (`REQUIRED`).



--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- ARPIT -

Aapde server-side fare calculation implement karyu chhe. Customer pickup ane destination select kare tyare estimate API distance ane duration na base par Auto ane Car banne nu fare calculate kare chhe.

Final booking time e backend farithi selected vehicle nu fare calculate kari MongoDB ma store kare chhe. Customer ane Driver banne ne ride state API through same fare male chhe.

Ride complete thay pachi Driver App ma passenger pasethi ketlu cash collect karvanu chhe eno alert aave chhe.