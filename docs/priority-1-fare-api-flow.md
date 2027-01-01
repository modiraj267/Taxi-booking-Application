# Priority 1: Fare Calculation & Pricing — API & Complete Flow Guide
---

## 1. End-to-End Flow Summary

```text
Customer App (ChooseRideScreen)
  └─> POST /api/v1/rides/estimate { origin, destination, stops }
        └─> Backend calls mapsService.route(...) + estimateFares(distanceMeters, durationSeconds)
        └─> Returns route (distanceMeters, durationSeconds, polyline) + fares.auto + fares.car
  └─> UI shows ₹total on Auto & Car VehicleCards + "Confirm Request · ₹total"

Customer App (ConfirmSpotScreen)
  └─> POST /api/v1/rides/request { pickup, destination, stops, vehicle }
        └─> Backend recomputes route + calculateFare(vehicle, distanceMeters, durationSeconds)
        └─> Saves Ride in MongoDB with `fare` + `paymentMethod: 'cash'`
        └─> Emits Socket.IO `ride:changed`

Customer App (CustomerTrip) & Driver App (DriverDispatch)
  └─> GET /api/v1/rides/state
        └─> Returns `ride` / `offer` including `fare: { currency, baseFare, distanceFare, timeFare, total }` and `paymentMethod: 'cash'`
        └─> CustomerTrip displays `₹total · <km> · <min> · Cash`
        └─> DriverDispatch displays `AUTO/CAR · ₹total Cash · <km> · <min>`
        └─> On trip completion (`POST /api/v1/rides/:id/complete`), Driver App alerts:
            "Trip completed — Collect ₹<total> cash from passenger."
```

---

## 2. Tariff Rules (`backend/src/services/fare.service.ts`)

| Vehicle | Base Fare | Base Distance Covered | Per Extra Km | Per Minute | Minimum Fare |
|---|---|---|---|---|---|
| `auto` | ₹25 | 1.5 km (1500 m) | ₹12 / km | ₹1 / min | ₹30 |
| `car` | ₹40 | 1.5 km (1500 m) | ₹16 / km | ₹1.5 / min | ₹50 |

Formula:
- `extraKm = Math.max(0, (distanceMeters - 1500) / 1000)`
- `distanceFare = Math.round(extraKm * perKmRate)`
- `timeFare = Math.round((Math.max(0, durationSeconds) / 60) * perMinRate)`
- `total = Math.max(minFare, baseFare + distanceFare + timeFare)`

---

## 3. APIs Added & Updated

### A. New Endpoint: `POST /api/v1/rides/estimate`
- **Auth:** Mobile Bearer Token (`authenticateMobile`)
- **Request Body:**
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
  "distanceMeters": 2300,
  "durationSeconds": 400,
  "polyline": "...",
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
- **Error (`400 Bad Request`):** `{ "message": "Choose a valid pickup, stops and destination." }`

---

### B. Updated Endpoint: `POST /api/v1/rides/request`
- **Server-side Pricing Security:** The client **never** sends the fare. The backend calls `mapsService.route(...)` and `calculateFare(input.vehicle, route.distanceMeters, route.durationSeconds)` on the server, storing `fare` and `paymentMethod: 'cash'` on the MongoDB `Ride` document.
- **Response (`201 Created`)** now includes:
```json
{
  "id": "...",
  "status": "searching",
  "vehicle": "auto",
  "distanceMeters": 2300,
  "durationSeconds": 400,
  "polyline": "...",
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

---

### C. Updated Endpoint: `GET /api/v1/rides/state`
- Both `ride` (Customer & Driver active trip) and `offer` (Driver incoming request) returned by `view(ride, customer)` now include:
  - `fare`: `{ currency, baseFare, distanceFare, timeFare, total }`
  - `paymentMethod`: `'cash'`

---

## 4. Files Changed

### Backend
- **Created:** `backend/src/services/fare.service.ts` (`calculateFare`, `estimateFares`, `FareBreakdown`, `FareVehicle`)
- **Updated:** `backend/src/routes/rides.routes.ts` (`Ride` schema `fare` & `paymentMethod`, `view()`, `POST /estimate`, `POST /request`)
- **Updated:** `backend/tests/rides.test.ts` (added assertions for `POST /rides/estimate`, `POST /rides/request` fare breakdown, and `GET /rides/state` driver offer fare)

### Customer App
- **Updated:** `customer-app/src/store/slices/bookingDraftSlice.ts` (added `FareEstimate` & `fares` to `RouteSummaryState`)
- **Updated:** `customer-app/src/services/api/ridesApi.ts` (added `FareBreakdown`, `RideEstimateResponse`, `estimateRide` mutation, and `fare`/`paymentMethod` on `Ride`)
- **Updated:** `customer-app/src/screens/Ride/ChooseRideScreen.tsx` (replaced `useComputeRouteMutation` with `ridesApi.useEstimateRideMutation()`, displays live `₹total` on Auto & Car cards and `Confirm Request · ₹total`)
- **Updated:** `customer-app/src/screens/Home/CustomerTrip.tsx` (displays `₹total` alongside distance, duration, and Cash)

### Driver App
- **Updated:** `driver-app/src/services/api/ridesApi.ts` (added `FareBreakdown` and `fare`/`paymentMethod` on `Ride`)
- **Updated:** `driver-app/src/screens/Dashboard/DriverDispatch.tsx` (shows `₹total Cash` on offer/active ride and `"Collect ₹total cash from passenger."` alert on trip completion)
