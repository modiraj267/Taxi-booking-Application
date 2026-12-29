# Troubleshooting & Two-Device Checklist (Same App)

## Common issues

1. **`docker: not recognized` / Compose missing**
   - Windows: install free Docker Engine + Compose in WSL2 (or Docker Desktop if eligible for free use).
   - macOS (8 GB Apple Silicon): `brew install colima docker docker-compose` then `colima start --cpu 2 --memory 3`.
2. **Core-only mode on 8 GB RAM Mac mini**
   - Run `npm run infra:up` only (Postgres + Redis) and skip `npm run crm:up` during routine mobile work.
3. **Preview shows "Preview unavailable"**
   - Check `apps/mobile/.env` has `EXPO_PUBLIC_ENABLE_DEMO=true` and you are running a **development build** (`__DEV__ === true`). Release builds intentionally disable the fixture picker and `/driver` guard.
4. **Mode-check returns `404`**
   - Confirm `ENABLE_DEV_DIAGNOSTICS=true` in `apps/api/.env` and restart `npm run dev:api`.
5. **MapLibre does not work in Expo Go**
   - Expected. Use local development builds (`npm run android:mobile` or `npm run ios:mobile`). Avoid destructive `prebuild --clean`.

## Two-device test using the SAME app & Metro (`8081`)

Attach both Android phones via USB and forward ports **explicitly per serial**:

```powershell
# 1. Identify serials
adb devices -l

# 2. Forward API (3000) and unified Metro (8081) on EACH phone
adb -s <SERIAL_A> reverse tcp:3000 tcp:3000
adb -s <SERIAL_A> reverse tcp:8081 tcp:8081

adb -s <SERIAL_B> reverse tcp:3000 tcp:3000
adb -s <SERIAL_B> reverse tcp:8081 tcp:8081

# 3. Install the single Android dev client APK on each phone (never omit -s when 2+ attached)
adb -s <SERIAL_A> install -r apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
adb -s <SERIAL_B> install -r apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

Checklist:
- [ ] Set `EXPO_PUBLIC_API_URL=http://127.0.0.1:3000` and `EXPO_PUBLIC_SOCKET_URL=http://127.0.0.1:3000` in `apps/mobile/.env` for USB forwarding (Android Emulator uses `http://10.0.2.2:3000`).
- [ ] Device A selects `customer-only` fixture and stays in Customer mode.
- [ ] Device B selects `approved-offline` fixture, switches to **Driver**, pings Socket.IO, switches back to **Customer**, then back to **Driver**.
- [ ] Confirm Device A remains unchanged and both receive their own matching acknowledgements.
