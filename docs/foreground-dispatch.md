# Foreground ride dispatch

The customer and driver apps must point at the same backend. Run one backend instance for Socket.IO room delivery. The apps also refresh state after reconnect and every ten seconds in the foreground. No FCM, background tracking or push notification is used.

## Development walkthrough

1. Start MongoDB and Redis and run `npm run dev` in backend. New dependencies require restarting Metro in both app directories. Keep the existing device-specific API URLs.
2. Use two separate test accounts. A driver cannot take their own customer booking. Complete the driver profile. Only verified, operational drivers can publish their availability.
3. For a pending **test account on a development database only**, an operator can run `npm run dispatch:approve-dev -- <driver-user-uuid> <development-database-name>` in backend. This writes approval to the named profile. Never use this for real driver onboarding.
4. On the driver dashboard select Auto or Car and tap Go online. Allow location access and keep the app in the foreground. Vehicle selection is self-reported for this prototype.
5. On the customer device choose a pickup within 5 km, a destination, the matching vehicle and cash. Confirm Request opens pickup review. Request ride now sends the booking. Fare calculation and payment collection are outside this flow.
6. The driver can accept or decline. Up to ten nearby available drivers are offered the ride for one minute. An empty candidate list immediately returns an error. Drivers who come online later need a new request.
7. Once assigned, the driver taps Arrived at pickup. The customer shares the ride code in person. Enter it in the driver app, start the trip and complete it. Five incorrect attempts require cancellation and a new request. Either party can cancel before the trip starts.
8. An active ride is restored when the app returns to the dashboard. Availability expires after 30 seconds without a heartbeat. A fresh app launch requires opting back in for new offers.

## API and checks

All endpoints use the existing mobile bearer session under `/api/v1/rides`. Read `GET /state` for the caller's current ride or offer. Write `POST /presence`, `POST /request` and `POST /:id/:action` with actions accept, decline, cancel, arrive, start and complete. Socket.IO uses the server origin with the access token in handshake auth. The event `ride:changed` contains no ride data.

Run `npm test -- tests/rides.test.ts` in backend. The tests launch an isolated MongoDB process and mock road routing and HTTP identity. Set `TEST_DISPATCH_REDIS=1` to use the configured Redis with a random test prefix. Otherwise tests use the development fallback.

Production auto-indexing is disabled. Before deploying, run `npm run dispatch:indexes` against the target database to enforce one active ride per customer and driver. Production driver verification, pricing and payments are separate work.
