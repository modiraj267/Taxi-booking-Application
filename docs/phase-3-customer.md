# Phase 3 — Customer Dashboard, Navigation & Map Preview Report

## 1. Architecture Reconciliation
This workspace (`d:\taxi`) uses the **latest approved architecture** (separate `customer-app/` and `driver-app/` on Expo `~58.1.5` / React Native `0.88.2` / React `19.3.0`, one shared Express 5 + MongoDB Atlas + Redis `backend/`, and one `admin-panel/`).

The pasted Phase 3 prompt referenced an older single-app `apps/mobile` (Expo 57 / RN 0.86 / MapLibre / mode switching) setup. Per project rules:
- We **preserved** `customer-app/` (`com.taxibooking.customer`, Metro `:8081`) — no second app, no downgrade, no mode switching, no driver breakage.
- We **did not** install paid services, `maplibre`, or `expo-location` (zero-cost ceiling preserved; no basemap API key exists).

## 2. Figma Reference Mapping
Figma file: `IK7h8NtrXcDy1jCqmE9K8o` (Light Theme `50:1041`, Dark Mode `318:8434`)

| Surface | Figma Light / Dark | Implementation |
|---|---|---|
| Customer Home | `15:8337` / `318:11168` | `src/screens/Home/HomeScreen.tsx` + `src/components/home/{RideHeader,DestinationEntry,LocationPreview,RideSuggestions,OfferCarousel}.tsx` |
| Trips | `64:13613` / `318:9030` | `src/components/customer/TripsTab.tsx` (`Complete Rides` header, `Completed / Scheduled / Cancel` filter, honest unavailable state) |
| Account | `64:14610` / `318:9096` | `src/components/customer/AccountTab.tsx` (identity card, Dark Mode switch, Figma menu order, real version, honest availability sheet) |
| My Profile (Edit) | `73:7638` / `318:9124` | Modal inside `AccountTab.tsx` calling real `PATCH /api/v1/users/me` |
| Logout Confirmation | `110:26620` / `318:10470` | Confirmation modal inside `AccountTab.tsx` calling real `POST /api/v1/auth/logout` |
| Choose Destination | `271:7172` / `318:9403` | `app/(customer)/choose-destination.tsx` -> `src/screens/Destination/ChooseDestinationScreen.tsx` |

## 3. Verified Backend Contracts (Shared Backend)
| Method & Path | Auth | Status | Notes |
|---|---|---|---|
| `GET /api/v1/auth/me` | Bearer + `X-App-Type: CUSTOMER` | Active | Restores signed-in customer profile & enforces lifecycle status |
| `PATCH /api/v1/users/me` | Bearer + `X-App-Type: CUSTOMER` | Active | Updates `fullName` / `email` from Account -> Edit |
| `POST /api/v1/auth/logout` | Refresh token body | Active | Revokes only Customer session; clears SecureStore |
| Trips / Offers / Wallet / Saved Locations | — | **Not implemented** | Shown honestly with `AvailabilitySheet` (no fake data) |

## 4. Verification Summary
- `customer-app` `npm run typecheck`: **PASS** (`0` errors)
- `driver-app` `npm run typecheck`: **PASS** (`0` errors)
- Local static assets (`map-preview.png`, `local-ride-auto.png`): **PASS** (zero temporary Figma URLs)
- Light & Dark theme (`ThemeContext` following system + manual toggle saved in SecureStore): **PASS** (code verified)
- Interactive map GPS / MapLibre live tiles: **BLOCKED / NOT INSTALLED** (no free basemap tile service or `expo-location` added; honest `"Sample map · Live GPS coming soon"` label shown)
- On-device screenshot comparison (360 × 800 Android / iOS): **NOT RUN** (Metro/device visual capture not executed in this turn)
- No commits pushed automatically; no paid services activated.

## 5. Run Commands
```powershell
cd d:\taxi\customer-app
npm run typecheck
npx expo start --dev-client --port 8081 --clear
```
