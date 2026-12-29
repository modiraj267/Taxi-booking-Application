# Taxi Booking Platform

Two independent Expo / React Native mobile applications (**Taxi Customer** & **Taxi Driver**), one shared **Node.js + Express 5 + MongoDB + Redis** backend, and a focused **Admin Panel** — strictly scoped to **Authentication → Profile Completion → Home Screen**.

## Root Structure

```text
TaxiBooking/
├── customer-app/     # Expo SDK 58 + RN 0.88.2 (com.taxibooking.customer, Metro :8081)
├── driver-app/       # Expo SDK 58 + RN 0.88.2 (com.taxibooking.driver,   Metro :8082)
├── backend/          # Express 5 + Mongoose + Redis + Swagger OpenAPI 3.0.3 (:3000)
├── admin-panel/      # React + Vite + TypeScript + MUI + Recharts (:5173)
├── infrastructure/   # Docker Compose for local MongoDB replica set & Redis
├── docs/             # Architecture, Auth flow, API/Swagger, Local Dev, Rollback
├── .gitignore
└── README.md
```

## Quick Start URLs

- Backend API: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/docs` (`http://localhost:3000/api-docs` redirects)
- OpenAPI JSON: `http://localhost:3000/openapi.json`
- Admin Panel: `http://localhost:5173`
- Customer Metro: port `8081`
- Driver Metro: port `8082`

## Startup Commands (Windows PowerShell & macOS)

### 1. Backend
```bash
cd backend
cp .env.example .env   # Add rotated MONGODB_URI, REDIS_URL, and >=32-char secrets
npm install
npm run dev
```

Bootstrap an Admin account (no hardcoded default password):
```bash
cd backend
npm run admin:bootstrap
```

Read local dev OTP (never exposed over HTTP in production):
```bash
cd backend
npm run otp:read
```

### 2. Admin Panel
```bash
cd admin-panel
npm install
npm run dev
```

### 3. Customer App (Port 8081)
```bash
cd customer-app
npm install
npx expo start --dev-client --port 8081
# Local Android build: npx expo run:android --port 8081
# Local iOS build (macOS): npx expo run:ios --port 8081
```

### 4. Driver App (Port 8082)
```bash
cd driver-app
npm install
npx expo start --dev-client --port 8082
# Local Android build: npx expo run:android --port 8082
# Local iOS build (macOS): npx expo run:ios --port 8082
```

## Scope Guardrails

This phase covers ONLY Splash → Onboarding → Login/Register → OTP Verification → Basic Profile Completion → Home Screen, session restoration, logout, Swagger docs, and the basic Admin Panel (Login, Dashboard, Customers, Drivers). No mode switching, ride booking, KYC uploads, live tracking, payments, or CRM are active.
