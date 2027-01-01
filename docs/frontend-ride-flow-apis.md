# Frontend Developer API Reference — Customer & Driver Ride Flow

Complete API contract (Purpose + Headers + Request Payload + Response + Errors) for all APIs used in the **Customer App** and **Driver App** end-to-end flow.

---

## Base URL & Common Headers

- **Base URL (LAN / Device):** `http://<SERVER_IP>:3000/api/v1` (currently `http://192.168.1.25:3000/api/v1`)
- **Base URL (Android Emulator):** `http://10.0.2.2:3000/api/v1`
- **Socket.IO URL:** `http://<SERVER_IP>:3000` (server origin without `/api/v1`)
- **Swagger UI:** `http://<SERVER_IP>:3000/docs`

### Headers for Authenticated Requests
```http
Content-Type: application/json
Authorization: Bearer <accessToken>
X-App-Type: CUSTOMER   # Use "CUSTOMER" in Customer App, "DRIVER" in Driver App
```

---

## Flow Overview (Which App Calls Which API?)

### Customer Flow
1. `POST /auth/send-otp` → `POST /auth/verify-otp` → `POST /users/complete-profile`
2. Home loads → `GET /maps/reverse-geocode` (auto-fills current pickup address)
3. Search destination/pickup → `GET /maps/autocomplete` (and optionally `GET /maps/place-details`)
4. Vehicle selection screen → `POST /rides/estimate` (gets route polyline + distance + duration + Auto & Car fares)
5. Confirm pickup & request → `POST /rides/request` (creates ride, notifies nearby drivers)
6. Live ride tracking → Socket.IO `ride:changed` + `GET /rides/state` (shows status `searching` → `accepted` + 6-digit `otp` → `arrived` → `started` → `completed`)
7. Optional before trip starts → `POST /rides/:id/cancel`

### Driver Flow
1. `POST /auth/send-otp` → `POST /auth/verify-otp` → `POST /users/complete-profile` (account must be `VERIFIED` & `isOperational`)
2. Tap **Go online** + GPS heartbeat every 7s → `POST /rides/presence` (`online: true`)
3. Receive new ride offer → Socket.IO `ride:changed` + `GET /rides/state` (`offer` object)
4. Respond to offer → `POST /rides/:id/accept` OR `POST /rides/:id/decline`
5. Arrive at pickup → `POST /rides/:id/arrive`
6. Enter passenger's 6-digit OTP & start → `POST /rides/:id/start` (`{ otp }`)
7. Finish ride & collect cash → `POST /rides/:id/complete`
8. Optional before trip starts → `POST /rides/:id/cancel`
9. Tap **Go offline** / app exits foreground → `POST /rides/presence` (`online: false`)

---

## 1. Auth & Profile APIs

### 1.1 `POST /api/v1/auth/send-otp`
- **Purpose:** Login or Register mate 6-digit OTP mokalva mate. Customer `phone` vapre chhe, Driver `email` vapre chhe.
- **Auth:** No
- **Request Payload (Customer):**
```json
{
  "phone": "+919876543210",
  "appType": "CUSTOMER",
  "intent": "LOGIN"
}
```
- **Request Payload (Driver):**
```json
{
  "email": "driver@example.com",
  "appType": "DRIVER",
  "intent": "LOGIN"
}
```
> Note: `intent` can be `"LOGIN"` or `"REGISTER"` (defaults to `"LOGIN"`). Strict validation: send either `phone` OR `email`, never extra unknown fields.
- **Response (`202 Accepted`):**
```json
{
  "challengeId": "550e8400-e29b-41d4-a716-446655440000",
  "appType": "CUSTOMER",
  "channel": "PHONE",
  "maskedPhone": "+91 ••• ••• 3210",
  "maskedEmail": null,
  "deliveryMode": "CONSOLE",
  "expiresAt": "2027-01-01T06:20:00.000Z",
  "resendAvailableAt": "2027-01-01T06:16:00.000Z",
  "serverTime": "2027-01-01T06:15:00.000Z"
}
```

### 1.2 `POST /api/v1/auth/verify-otp`
- **Purpose:** OTP verify karine `accessToken`, `refreshToken`, ane `user` profile melavva mate.
- **Auth:** No
- **Request Payload:**
```json
{
  "challengeId": "550e8400-e29b-41d4-a716-446655440000",
  "otp": "123456",
  "appType": "CUSTOMER"
}
```
- **Response (`200 OK`):**
```json
{
  "accessToken": "<jwt-access-token>",
  "refreshToken": "<opaque-refresh-token>",
  "expiresIn": 900,
  "user": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "fullName": "Amit Patel",
    "maskedPhone": "+91 ••• ••• 3210",
    "email": null,
    "isProfileComplete": true,
    "accountStatus": "ACTIVE",
    "roles": ["CUSTOMER"],
    "appType": "CUSTOMER",
    "driverStatus": null,
    "isDriverVerified": null,
    "city": "Ahmedabad",
    "createdAt": "2027-01-01T06:15:30.000Z"
  }
}
```

### 1.3 `POST /api/v1/auth/resend-otp`
- **Purpose:** Juna challenge ne replace karine navo OTP mokalva mate (60s cooldown).
- **Auth:** No
- **Request Payload:**
```json
{
  "challengeId": "550e8400-e29b-41d4-a716-446655440000",
  "appType": "CUSTOMER"
}
```
- **Response (`202 Accepted`):** Same shape as `/auth/send-otp` (with a new `challengeId`).

### 1.4 `POST /api/v1/auth/refresh`
- **Purpose:** `401` aave tyare expired `accessToken` ne single-use `refreshToken` thi renew karva mate.
- **Auth:** No
- **Request Payload:**
```json
{
  "refreshToken": "<opaque-refresh-token>",
  "appType": "CUSTOMER"
}
```
- **Response (`200 OK`):**
```json
{
  "accessToken": "<new-jwt-access-token>",
  "refreshToken": "<new-opaque-refresh-token>",
  "expiresIn": 900
}
```
> Always replace the stored `refreshToken` immediately — refresh tokens are single-use and rotating.

### 1.5 `POST /api/v1/auth/logout`
- **Purpose:** Session revoke karva ane logout karva mate.
- **Auth:** No
- **Request Payload:**
```json
{
  "refreshToken": "<opaque-refresh-token>",
  "appType": "CUSTOMER"
}
```
- **Response (`204 No Content`):** Empty body.

### 1.6 `GET /api/v1/auth/me`
- **Purpose:** App startup par logged-in user ni latest profile & status check karva mate.
- **Auth:** Yes (`Bearer` + `X-App-Type`)
- **Response (`200 OK`):** Returns the `user` object (same shape as `user` in `/auth/verify-otp`).

### 1.7 `POST /api/v1/users/complete-profile`
- **Purpose:** First-time user nu name/email/phone/city save karine `isProfileComplete: true` karva mate.
- **Auth:** Yes (`Bearer` + `X-App-Type`)
- **Request Payload:**
```json
{
  "fullName": "Amit Patel",
  "email": "amit@example.com",
  "city": "Ahmedabad"
}
```
*(Optional fields: `firstName`, `lastName`, `phone`, `promoCode`)*
- **Response (`200 OK`):** Updated `user` object.

### 1.8 `PATCH /api/v1/users/me`
- **Purpose:** Profile update karva mate (`fullName`, `email`, `city` — at least 1 field required).
- **Auth:** Yes (`Bearer` + `X-App-Type`)
- **Request Payload:**
```json
{
  "fullName": "Amit Kumar Patel",
  "city": "Surat"
}
```
- **Response (`200 OK`):** Updated `user` object.

---

## 2. Maps & Location APIs

All `/maps/*` endpoints require `Authorization: Bearer <accessToken>` + `X-App-Type`.

### 2.1 `GET /api/v1/maps/reverse-geocode`
- **Purpose:** GPS coordinates (`lat`, `lng`) mathi street address, `pickupAddress`, `shortName`, ane `city` melavva mate (HomeScreen & ConfirmSpotScreen map pin move).
- **Rate Limit:** 30 req/min per user
- **Query Params:** `?lat=23.0225&lng=72.5714`
- **Response (`200 OK`):**
```json
{
  "pickupAddress": "Ashram Road, Navrangpura, Ahmedabad",
  "address": "Ashram Road, Navrangpura, Ahmedabad, Gujarat 380009, India",
  "shortName": "Ashram Road",
  "city": "Ahmedabad",
  "postalCode": "380009",
  "lat": 23.0225,
  "lng": 72.5714
}
```

### 2.2 `GET /api/v1/maps/autocomplete`
- **Purpose:** Search box ma type kareli jagya (`q`) na matching places/addresses list lavva mate (`ChooseDestinationScreen` & `DriverMap`).
- **Rate Limit:** 30 req/min per user
- **Query Params:**
  - `q` (required, 2–120 chars)
  - `lat`, `lng` (optional bias coordinates — must pass both together if used)
  - `limit` (optional, 1–10, default `6`)
  - Example: `/maps/autocomplete?q=airport&lat=23.0225&lng=72.5714&limit=10`
- **Response (`200 OK`):**
```json
{
  "items": [
    {
      "placeId": "osm:N12345",
      "title": "Sardar Vallabhbhai Patel International Airport",
      "subtitle": "Hansol, Ahmedabad, Gujarat",
      "address": "Airport Road, Hansol, Ahmedabad, Gujarat 380003, India",
      "city": "Ahmedabad",
      "postalCode": "380003",
      "lat": 23.0734,
      "lng": 72.6266,
      "distanceMeters": 8200
    }
  ]
}
```

### 2.3 `GET /api/v1/maps/place-details`
- **Purpose:** Specific OSM `placeId` (`osm:N...`, `osm:W...`, or `osm:R...`) ni full details melavva mate.
- **Rate Limit:** 60 req/min per user
- **Query Params:** `?placeId=osm:N12345`
- **Response (`200 OK`):**
```json
{
  "placeId": "osm:N12345",
  "name": "Airport",
  "address": "Airport Road, Hansol, Ahmedabad, Gujarat 380003, India",
  "city": "Ahmedabad",
  "postalCode": "380003",
  "lat": 23.0734,
  "lng": 72.6266
}
```

### 2.4 `POST /api/v1/maps/route`
- **Purpose:** Driving route preview mate (`DriverMap` ma use thay chhe) — distance, duration, ane polyline return kare chhe (max 5 ordered stops).
- **Rate Limit:** 30 req/min per user
- **Request Payload:**
```json
{
  "origin": { "lat": 23.0225, "lng": 72.5714 },
  "destination": { "lat": 23.0734, "lng": 72.6266 },
  "stops": []
}
```
- **Response (`200 OK`):**
```json
{
  "distanceMeters": 11400,
  "durationSeconds": 1620,
  "polyline": "encoded_polyline_string"
}
```

---

## 3. Ride, Fare & Dispatch APIs

All `/rides/*` endpoints require `Authorization: Bearer <accessToken>` + `X-App-Type`.

### 3.1 `POST /api/v1/rides/estimate` *(Used by Customer App `ChooseRideScreen`)*
- **Purpose:** Pickup, stops, ane destination na aadhar par driving route (`distanceMeters`, `durationSeconds`, `polyline`) sathe `auto` ane `car` banne na server-calculated fares melavva mate.
- **Who calls:** Customer App (`ChooseRideScreen`)
- **Request Payload:**
```json
{
  "origin": { "lat": 23.0225, "lng": 72.5714 },
  "destination": { "lat": 23.0734, "lng": 72.6266 },
  "stops": [
    { "lat": 23.0450, "lng": 72.5900 }
  ]
}
```
*(Note: `stops` is optional, max 5 coordinates)*
- **Response (`200 OK`):**
```json
{
  "distanceMeters": 2300,
  "durationSeconds": 400,
  "polyline": "encoded_polyline_string",
  "currency": "INR",
  "fares": {
    "auto": {
      "currency": "INR",
      "baseFare": 25,
      "distanceFare": 10,
      "timeFare": 7,
      "total": 42
    },
    "car": {
      "currency": "INR",
      "baseFare": 40,
      "distanceFare": 13,
      "timeFare": 10,
      "total": 63
    }
  }
}
```
- **Error (`400`):** `{ "message": "Choose a valid pickup, stops and destination." }`

---

### 3.2 `POST /api/v1/rides/presence` *(Driver Only)*
- **Purpose:** Driver ne **Online** (live GPS location + vehicle sathe) ke **Offline** mark karva mate. Driver App foreground ma hoy tyare every **7 seconds** heartbeat mokle chhe (Redis TTL = 30s).
- **Who calls:** Driver App (`DriverDispatch`) — `X-App-Type: DRIVER`
- **Request Payload (Go Online / Heartbeat):**
```json
{
  "online": true,
  "vehicle": "auto",
  "location": {
    "lat": 23.0225,
    "lng": 72.5714
  }
}
```
*(Note: `vehicle` must be `"auto"` or `"car"`)*
- **Request Payload (Go Offline):**
```json
{
  "online": false
}
```
- **Response (`200 OK`):**
```json
{
  "online": true
}
```
- **Errors:**
  - `400`: `{ "message": "Invalid availability." }`
  - `403`: `{ "message": "Driver approval is required to go online." }` (if driver is not verified/operational)
  - `503`: `{ "message": "Unable to update driver availability." }`

---

### 3.3 `POST /api/v1/rides/request` *(Customer Only)*
- **Purpose:** Customer ride book kare tyare call thay chhe (`ConfirmSpotScreen`). Server route & fare calculate kare chhe, 5 km andar na max 10 eligible drivers ne 60 seconds mate offer mokle chhe, ane Socket.IO `ride:changed` emit kare chhe.
- **Who calls:** Customer App (`ConfirmSpotScreen`) — `X-App-Type: CUSTOMER`
- **Request Payload:**
```json
{
  "pickup": {
    "lat": 23.0225,
    "lng": 72.5714,
    "label": "Ashram Road, Navrangpura, Ahmedabad"
  },
  "destination": {
    "lat": 23.0734,
    "lng": 72.6266,
    "label": "Sardar Vallabhbhai Patel International Airport"
  },
  "stops": [],
  "vehicle": "auto"
}
```
*(Note: `stops` max 5 items with `{ lat, lng, label }`, `vehicle` is `"auto"` or `"car"`)*
- **Response (`201 Created`):**
```json
{
  "id": "6774f1234567890abcdef123",
  "status": "searching",
  "pickup": { "lat": 23.0225, "lng": 72.5714, "label": "Ashram Road, Navrangpura, Ahmedabad" },
  "destination": { "lat": 23.0734, "lng": 72.6266, "label": "Sardar Vallabhbhai Patel International Airport" },
  "stops": [],
  "vehicle": "auto",
  "distanceMeters": 2300,
  "durationSeconds": 400,
  "polyline": "encoded_polyline_string",
  "fare": {
    "currency": "INR",
    "baseFare": 25,
    "distanceFare": 10,
    "timeFare": 7,
    "total": 42
  },
  "paymentMethod": "cash"
}
```
- **Errors:**
  - `400`: `{ "message": "Choose a valid pickup, stops and destination." }`
  - `409`: `{ "message": "You already have an active ride." }`
  - `409`: `{ "message": "No available drivers within 5 km. Try again shortly." }`

---

### 3.4 `GET /api/v1/rides/state` *(Both Customer & Driver)*
- **Purpose:** Current active `ride`, driver mate incoming `offer`, driver ni live `location` (customer mate), `online` status, ane customer ni `last` completed/cancelled/expired ride state lavva mate. Socket.IO `ride:changed` aave tyare ane foreground polling (`10s` active / `60s` idle) ma call thay chhe.
- **Who calls:** Both Customer App & Driver App (`useDispatchState`)
- **Request Payload:** None (`GET`, response has `Cache-Control: no-store`)
- **Response (`200 OK`) — Customer Example (`accepted`):**
```json
{
  "ride": {
    "id": "6774f1234567890abcdef123",
    "status": "accepted",
    "pickup": { "lat": 23.0225, "lng": 72.5714, "label": "Ashram Road" },
    "destination": { "lat": 23.0734, "lng": 72.6266, "label": "Airport" },
    "stops": [],
    "vehicle": "auto",
    "driverName": "Ramesh Kumar",
    "otp": "482910",
    "distanceMeters": 2300,
    "durationSeconds": 400,
    "polyline": "encoded_polyline_string",
    "fare": {
      "currency": "INR",
      "baseFare": 25,
      "distanceFare": 10,
      "timeFare": 7,
      "total": 42
    },
    "paymentMethod": "cash"
  },
  "offer": null,
  "location": { "lat": 23.0250, "lng": 72.5730 },
  "online": false,
  "last": null
}
```
> Note: `otp` is ONLY returned to the **Customer** when `status` is `"accepted"` or `"arrived"`. Drivers never receive `otp` in `/rides/state`.
- **Response (`200 OK`) — Driver Example (incoming `offer`):**
```json
{
  "ride": null,
  "offer": {
    "id": "6774f1234567890abcdef123",
    "status": "searching",
    "pickup": { "lat": 23.0225, "lng": 72.5714, "label": "Ashram Road" },
    "destination": { "lat": 23.0734, "lng": 72.6266, "label": "Airport" },
    "stops": [],
    "vehicle": "auto",
    "distanceMeters": 2300,
    "durationSeconds": 400,
    "polyline": "encoded_polyline_string",
    "fare": {
      "currency": "INR",
      "baseFare": 25,
      "distanceFare": 10,
      "timeFare": 7,
      "total": 42
    },
    "paymentMethod": "cash"
  },
  "online": true,
  "last": null
}
```

---

### 3.5 `POST /api/v1/rides/:id/:action` *(Ride State Transitions)*
All action endpoints return `{ "ok": true }` (`200 OK`) on success and emit Socket.IO `ride:changed` to Customer + offered/assigned Drivers.

| Action URL | Who Can Call | Required Current Status | Request Body | What It Does |
|---|---|---|---|---|
| `POST /rides/:id/accept` | Driver | `searching` (in `offered`, unexpired) | `{}` | Assigns driver atomically, status → `accepted`, generates 6-digit `otp` |
| `POST /rides/:id/decline` | Driver | `searching` | `{}` | Removes driver from `offered`; if `offered` becomes empty, marks ride `expired` |
| `POST /rides/:id/arrive` | Assigned Driver | `accepted` | `{}` | Marks driver arrived at pickup, status → `arrived` |
| `POST /rides/:id/start` | Assigned Driver | `arrived` | `{ "otp": "482910" }` | Verifies 6-digit `otp` (max 5 attempts), unsets `otp`, status → `started` |
| `POST /rides/:id/complete` | Assigned Driver | `started` | `{}` | Completes ride, status → `completed`, sets `active: false` |
| `POST /rides/:id/cancel` | Customer OR Assigned Driver | `searching`, `accepted`, or `arrived` | `{}` | Cancels ride, unsets `otp`, status → `cancelled`, sets `active: false` |

#### Common Action Error Responses
- `403`: `{ "message": "Action unavailable." }` (invalid ride ID or Customer calling anything other than `cancel`)
- `403`: `{ "message": "Go online with an approved account first." }` (Driver trying `accept` while offline/unverified)
- `409`: `{ "message": "Invalid ride code or attempt limit reached. After five attempts cancel and rebook." }` (wrong `otp` or 5 failed attempts on `start`)
- `409`: `{ "message": "Ride unavailable or already updated." }` (offer expired, already accepted by another driver, or invalid state transition)

---

## 4. Real-Time Socket.IO Contract

- **Connection:**
  ```ts
  const socket = io('http://<SERVER_IP>:3000', {
    transports: ['websocket'],
    auth: { token: accessToken },
  });
  ```
- **Server Behavior:**
  - Verifies JWT `accessToken` in `socket.handshake.auth.token`.
  - Joins client to room `CUSTOMER:<userId>` or `DRIVER:<userId>`.
  - Automatically disconnects when token expires (`exp`).
- **Event Received by Frontend:**
  - Event name: `ride:changed`
  - Payload: **none** (invalidation signal only).
  - Frontend action: Debounce ~150ms and call `GET /api/v1/rides/state` to fetch the authoritative latest state.
- **Polling Fallback (`useDispatchState`):**
  - App in foreground & socket connected & no active ride/offer → poll every **60s**.
  - App in foreground & (active ride/offer OR socket disconnected) → poll every **10s**.
  - App in background → stop polling (`0`) and disconnect socket.
