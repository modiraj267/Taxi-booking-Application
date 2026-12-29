# Local Development Guide (Windows PowerShell & macOS)

## Prerequisites (₹0 Cost)

- Node.js LTS (`>= 22.13.0`)
- MongoDB Atlas Free Tier cluster (rotate credentials before adding `MONGODB_URI` to `backend/.env`) OR local MongoDB 8.0 replica set via Docker
- Local Redis (`6379`)
- Android Studio / SDK (`adb`) for local Android builds
- Xcode on macOS for local iOS simulator builds

## Infrastructure (Optional Local MongoDB + Redis via Docker)

```bash
cd infrastructure
docker compose --profile core up -d
```

Note: Existing WSL Docker PostgreSQL volumes (`taxi-phase1_postgres_data`) are left intact and are NOT required by the active runtime.

## Environment Files

1. `backend/.env` (copy from `backend/.env.example`):
   - Set rotated `MONGODB_URI`, `MONGODB_DB_NAME=taxi_dev`, `REDIS_URL`
   - Generate strong 32+ char secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_HMAC_SECRET`
2. `admin-panel/.env` (copy from `admin-panel/.env.example`):
   - `VITE_API_URL=http://localhost:3000`
3. `customer-app/.env` & `driver-app/.env`:
   - Android Emulator: `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api/v1`
   - Physical Android via USB: run `adb reverse tcp:3000 tcp:3000` and use `http://127.0.0.1:3000/api/v1`
   - Private LAN: `EXPO_PUBLIC_API_URL=http://<YOUR_PC_LAN_IP>:3000/api/v1`
   - Set `EXPO_PUBLIC_APP_TYPE=CUSTOMER` in `customer-app/.env` and `EXPO_PUBLIC_APP_TYPE=DRIVER` in `driver-app/.env`

## Running All 4 Services Simultaneously

- Terminal 1 (Backend `:3000`): `cd backend && npm run dev`
- Terminal 2 (Admin Panel `:5173`): `cd admin-panel && npm run dev`
- Terminal 3 (Customer App `:8081`): `cd customer-app && npx expo start --dev-client --port 8081`
- Terminal 4 (Driver App `:8082`): `cd driver-app && npx expo start --dev-client --port 8082`
