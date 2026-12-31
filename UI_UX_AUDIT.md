# UI/UX Audit & Design-to-Code Mapping

**Audit Scope:** `customer-app` (Customer-side taxi booking experience) + shared design tokens, while preserving `driver-app` auth/dashboard and `backend` Node.js/Express/MongoDB/Redis architecture.
**Design Reference Source:** 4 extracted Figma export ZIPs containing 41 main screen references, 3 bottom-tab component variants, 2 header/form component references, and 9 custom icons (55 total files inspected at full resolution).

---

## 1. Existing Architecture & Backend API Inventory

### Existing Implemented Backend Endpoints (`/api/v1`)
| Domain | Endpoints | Status |
| --- | --- | --- |
| Health | `GET /health/live`, `GET /health/ready` | Active |
| Auth | `POST /auth/send-otp` (phone or email), `POST /auth/verify-otp`, `POST /auth/resend-otp`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` | Active |
| Users | `POST /users/complete-profile`, `PATCH /users/me` | Active |
| Admin | `/admin/*` (admin auth, dashboard, user/driver lifecycle, audit logs, reports) | Active (Admin Panel) |

### Missing Backend APIs (Documented — Never Faked)
1. **Rides & Dispatch:** Fare estimate, ride request/schedule, driver matching, live driver location/ETA, verification PIN, ride status lifecycle, ride cancellation, ride history (`Completed` / `Scheduled` / `Cancelled`).
2. **Location & Maps:** Places autocomplete, reverse geocoding, distance/route calculation, live GPS tiles.
3. **Saved Addresses:** `GET/POST/DELETE` customer saved locations (`Home`, `Work`, `Other`).
4. **Emergency Contacts:** `GET/POST/DELETE` customer emergency contacts (max 4).
5. **Wallet & Payments:** Wallet balance, add money / payment gateway order, wallet transactions ledger, preferred payment methods / UPI linking.
6. **Notifications:** `GET /notifications`, `DELETE /notifications`.
7. **In-Ride Chat & Calling:** Real-time messages (`GET/POST`), masked driver call bridge.
8. **Refer & Earn:** Customer referral code & reward rules.
9. **Help, Support & Safety:** Dynamic FAQ/Help Center, support chat tickets, safety issue submission (`POST`).
10. **Social OAuth:** Facebook, Google, Apple token exchange endpoints.
11. **Legal Content CMS:** Approved Terms & Conditions and Privacy Policy documents.

---

## 2. Complete 41-Screen Audit Table

| Reference image | Existing screen | Implementation status | UI differences | API status | Required action | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| `Onboard screen 1.jpg` | `customer-app/src/screens/Auth/OnboardingScreen.tsx` | Implemented but visually incorrect | Uses generic Ionicons circle instead of city/car/luggage taxi illustration; bottom link and spacing differ from reference | Local (`SecureStore` onboarding flag) | Build clean RN taxi illustration for Slide 1 (`Request Ride`), match title/subtitle typography, dot pills, and `Next` pill CTA | P1 |
| `Onboard screen 2.jpg` | `customer-app/src/screens/Auth/OnboardingScreen.tsx` | Implemented but visually incorrect | Title/copy says `Quick & Secure Login` instead of `Confirm Your Driver`; uses generic icon badge | Local (`SecureStore` onboarding flag) | Update Slide 2 to `Confirm Your Driver` with matching car+driver RN illustration and reference description | P1 |
| `Onboard screen 3.jpg` | `customer-app/src/screens/Auth/OnboardingScreen.tsx` | Implemented but visually incorrect | Title/copy says `Ready For Your Trip` instead of `24 x 7 Service`; uses generic icon badge | Local (`SecureStore` onboarding flag) | Update Slide 3 to `24 x 7 Service` with matching mobile-map+car RN illustration; preserve `Get Started` / `Register` flow | P1 |
| `Sign up.jpg` | `customer-app/src/screens/Auth/LoginScreen.tsx` | Partially implemented | Phone OTP entry with country selector, `Terms of use` modal, social buttons (`AvailabilitySheet`); remove empty `54px` header gap when `!canGoBack()` and use `safe-area-context` | Active (`POST /auth/send-otp`) | Refine top spacing and Android safe-area insets to match `Sign up.jpg` | P1 |
| `Enter otp.jpg` | `customer-app/src/screens/Auth/OTPScreen.tsx` | Partially implemented | Preserves required 6-digit backend OTP; matches `Enter OTP`, formatted phone + `Edit`, rounded boxes, `Resend OTP`, `Continue`; needs `safe-area-context` | Active (`POST /auth/verify-otp`, `POST /auth/resend-otp`) | Switch `SafeAreaView` to `react-native-safe-area-context` and keep 6-digit contract intact | P1 |
| `Enter otp-1.jpg` | `customer-app/src/screens/Auth/CompleteProfileScreen.tsx` | Partially implemented | Matches `Registration` / `Enter Your personal information` with `First Name`, `Last Name`, `Phone number`, `Email`, `Do you have a promocode ?`, `Confirm`; needs `safe-area-context` | Active (`POST /auth/send-otp`, `POST /users/complete-profile`) | Switch `SafeAreaView` to `react-native-safe-area-context` while preserving dual `REGISTER`/`COMPLETE` flow | P1 |
| `Home.jpg` | `customer-app/src/screens/Home/HomeScreen.tsx` + `src/components/home/*` | Implemented but visually incorrect | `LocationPreview` overlays a text `hintBadge` not in `Home.jpg`; `RideSuggestions` uses flat Ionicons for `Rentals`/`Reserve`; `OfferCarousel` has 1 dot instead of 3 and flat Ionicon car; `MapCanvas` roads are too sparse | Partial (`GET /auth/me` active; Ride/QR/Map APIs missing) | Upgrade `MapCanvas` street network, remove map overlay badge on Home, craft crisp RN car/scooter art & 3-slide `OfferCarousel` with silver car art | P0 |
| `Upcoming Ride.jpg` | `customer-app/src/components/customer/TripsTab.tsx` | Partially implemented | Missing `ScrollView`/`FlatList` wrapper when rides list is populated; header & segmented bar lack `Upcoming Ride.jpg` subtle elevation | Backend dependency required (No rides API) | Wrap ride list in `FlatList`, match header/segmented shadow, keep honest empty state | P1 |
| `Cancle Ride.jpg` | `customer-app/src/components/customer/TripsTab.tsx` | Partially implemented | `RideCard` missing horizontal divider below `RIDE SCHEDULED` row seen in `Cancle Ride.jpg` | Backend dependency required (No scheduled rides API) | Add divider line between `RIDE SCHEDULED` badge row and `Pickup time` row in `RideCard` | P1 |
| `Cancle Ride-1.jpg` | `customer-app/src/components/customer/TripsTab.tsx` | Missing UI state | Visually displays **`Cancel Rides`** with red `Ride Cancelled` status text; existing screen keeps `Complete Rides` title for all tabs | Backend dependency required (No ride history API) | Update `TripsTab` header title to `Cancel Rides` on `Cancel` tab and support cancelled variant on `RideCard` | P1 |
| `Ride.jpg` | `customer-app/src/screens/Destination/ChooseDestinationScreen.tsx` | Partially implemented | Uses card wrapper around inputs instead of separate clean bordered inputs (`Choose pick up point` focused amber border + `Choose your destination`), `Set Location on map` row, and `Saved Place` rows | Backend dependency required (No places autocomplete / saved addresses API) | Restyle `ChooseDestinationScreen` to match `Ride.jpg` (separate rounded inputs with dashed connector, `Set Location on map` button, `Saved Place` section) | P0 |
| `Ride-1.jpg` | `customer-app/src/screens/Destination/ChooseDestinationScreen.tsx` | Missing UI state | Destination-focused state of `Choose Destination` + quick navigation into `Choose a Ride` / `Confirm Drop Spot` | Backend dependency required | Support focused border state switching cleanly and wire action to `Choose a Ride` / `Set Location on map` | P0 |
| `Choose a RIDE.jpg` | `customer-app/src/screens/Ride/ChooseRideScreen.tsx` | Partially implemented | `Car` card uses flat Ionicon; `Fare API pending` + `ETA --` risks narrow-screen wrapping; extra calendar button shown next to `Confirm Request` | Backend dependency required (No fare/ETA/booking API) | Upgrade `VehicleCard` car illustration and narrow-screen layout; refine `Confirm Request` & schedule footer alignment | P0 |
| `Choose a RIDE-1.jpg` | `customer-app/src/screens/Ride/ChooseRideScreen.tsx` | Partially implemented | Scheduled outlined pill renders 1 line instead of 2-line `Press here to Schedule a ride` + date/time subtitle shown in `Choose a RIDE-1.jpg` | Backend dependency required | Render 2-line outlined schedule CTA with date/time subtitle matching `Choose a RIDE-1.jpg` | P1 |
| `Conform Drop Spot.jpg` | `customer-app/src/screens/Ride/ConfirmSpotScreen.tsx` | Partially implemented | Uses `react-native` `SafeAreaView` (no Android inset padding); bottom sheet matches `Select Drop location` + search button + `Confirm Drop` | Backend dependency required | Switch to `react-native-safe-area-context` and add subtle bottom-sheet drag handle | P0 |
| `Conform Pickup  Spot.jpg` | `customer-app/src/screens/Ride/ConfirmSpotScreen.tsx` | Partially implemented | Matches `Double check pickup point` + `Confirm Pickup` CTA; needs `safe-area-context` | Backend dependency required | Switch to `react-native-safe-area-context` | P0 |
| `Conform Pickup  Spot-1.jpg` | `customer-app/src/screens/Ride/ConfirmSpotScreen.tsx` | Partially implemented | Searching pulse lacks animated pulsing halo and curved route dot accents seen in `Conform Pickup Spot-1.jpg` | Backend dependency required (No live dispatch API) | Add smooth `Animated` pulsing pin + decorative curved route path dots | P1 |
| `Conform Pickup  Spot-2.jpg` | `customer-app/src/screens/Ride/ConfirmSpotScreen.tsx` | Missing UI state | `ConfirmSpotScreen` only implements `confirm_drop`, `confirm_pickup`, and `searching_driver`; missing the `driver_assigned` active-ride view component (`ActiveRideView`) | Backend dependency required (No active trip/driver API) | Build `ActiveRideView` matching `Conform Pickup Spot-2.jpg` (orange ETA header, verification code boxes, driver card with `Message`/`Call`, `Trip Details`, `Payment`, mini map, `Cancel Ride`), guarded strictly by real ride state | P1 |
| `Cancel ride.jpg` | `customer-app/src/components/ride/CancelRideSheet.tsx` | Partially implemented | Pre-selects `Change my mind` instead of starting unchecked like `Cancel ride.jpg` | Backend dependency required (No cancel-ride API) | Start unchecked matching `Cancel ride.jpg`, disable/validate `ok` until reason is selected, and guard against double-submit | P1 |
| `My Saved Locations.jpg` | `customer-app/src/screens/Locations/SavedLocationsScreen.tsx` | Partially implemented | Matches layout; needs `safe-area-context` | Backend dependency required (No saved addresses API) | Switch to `react-native-safe-area-context` | P1 |
| `Add New Address.jpg` | `customer-app/src/screens/Locations/AddAddressScreen.tsx` | Partially implemented | Matches map + pin input + `Continue`; needs `safe-area-context` | Backend dependency required (No geocoding API) | Switch to `react-native-safe-area-context` | P1 |
| `Confirm Address.jpg` | `customer-app/src/screens/Locations/AddAddressScreen.tsx` | Partially implemented | `Continue` does not validate empty address fields before showing backend-pending notice | Backend dependency required (No save address API) | Add inline validation before triggering backend-pending notice | P1 |
| `Account.jpg` | `customer-app/src/components/customer/AccountTab.tsx` | Partially implemented | Places `Dark Mode` card above `Wallet` (breaking `Account.jpg` top-down menu flow); menu rows work and use supplied icons | Partial (`GET /auth/me`, `PATCH /users/me`, `POST /auth/logout` active) | Move `Dark Mode` row below `Privacy Policy` (above `LOGOUT`) so top section matches `Account.jpg` verbatim | P0 |
| `My PROFILE.jpg` | `customer-app/src/screens/Account/MyProfileScreen.tsx` | Partially implemented | Starts in `editing = true` (`X` icon shown instead of `pencil` icon in `My PROFILE.jpg` / `Frame 26085753.png` top state) | Active (`GET /auth/me`, `PATCH /users/me`) | Start in view mode (`pencil` icon), allow tapping `pencil` or editable fields to enter edit mode (`X` + `Save Change`), add `safe-area-context` | P0 |
| `Emergency Contact.jpg` | `customer-app/src/screens/Emergency/EmergencyContactsScreen.tsx` | Partially implemented | Matches header, circular initial avatars, trash button; needs `safe-area-context` | Backend dependency required (No emergency contacts API) | Switch to `react-native-safe-area-context` | P1 |
| `Add Emergency Contact.jpg` | `customer-app/src/screens/Emergency/AddEmergencyContactScreen.tsx` | Implemented but visually incorrect | `SearchInput` is non-functional (`search` state unused); missing selectable contact rows with checkboxes shown in `Add Emergency Contact.jpg` | Backend dependency required (No emergency contacts API) | Wire `SearchInput` to filter user-added draft contacts with checkbox selection (up to 4) matching `Add Emergency Contact.jpg` | P1 |
| `Notification.jpg` | `customer-app/src/screens/Notifications/NotificationsScreen.tsx` | Partially implemented | Matches `Notification` + `Clear` + cards/empty state; needs `safe-area-context` | Backend dependency required (No notifications API) | Switch to `react-native-safe-area-context` | P1 |
| `Wallet.png` | `customer-app/src/screens/Wallet/WalletScreen.tsx` | Partially implemented | Matches `Ride Cash` + `₹ 0.00` + `View all Wallet Transactions` + `Add Money`; needs `safe-area-context` | Backend dependency required (No wallet API) | Switch to `react-native-safe-area-context` | P1 |
| `Add Money.png` | `customer-app/src/screens/Wallet/AddMoneyScreen.tsx` | Partially implemented | Leading zero bug (`05` when typing into `'0'`); chip borders slightly heavier than `Add Money.png` | Backend dependency required (No wallet top-up / payment gateway API) | Strip leading zeros cleanly, soften chip border to match `Add Money.png`, switch to `safe-area-context` | P1 |
| `Wallet transaction.png` | `customer-app/src/screens/Wallet/WalletTransactionsScreen.tsx` | Partially implemented | Matches `Wallet Transactions` + `WalletTransactionItem`; needs `safe-area-context` | Backend dependency required (No wallet ledger API) | Switch to `react-native-safe-area-context` | P1 |
| `Payment option.jpg` | `customer-app/src/screens/Wallet/PaymentOptionsScreen.tsx` | Partially implemented | Tapping `Ride Wallet` immediately navigates away instead of selecting wallet; `View Details` is non-interactive | Backend dependency required (No payment gateway API) | Select `wallet` on card press and make `ADD MONEY` link navigate to `AddMoneyScreen`; add `View Details` info modal | P1 |
| `Payment option-1.jpg` | `customer-app/src/screens/Wallet/PaymentOptionsScreen.tsx` | Partially implemented | Matches `Preferred Payment Methods` + expandable `Wallet & UPI` + bottom `₹ / View Details / Confirm` | Backend dependency required | Keep synchronized with `Payment option.jpg` fixes + `safe-area-context` | P1 |
| `Chat.png` | `customer-app/src/screens/Chat/ChatScreen.tsx` | Partially implemented | Matches header, `Today` badge, bubbles, input bar; needs `safe-area-context` | Backend dependency required (No real-time ride chat API) | Switch to `react-native-safe-area-context` | P2 |
| `Refer & earn.png` | `customer-app/src/screens/Referral/ReferEarnScreen.tsx` | Partially implemented | Matches orange banner, dashed code box, `Suggested Contacts`; needs `safe-area-context` | Backend dependency required (No referral API) | Switch to `react-native-safe-area-context` | P2 |
| `Help & Support.jpg` | `customer-app/src/screens/Support/HelpSupportScreen.tsx` | Partially implemented | Matches `FAQ` search & accordion; needs `safe-area-context` | Backend dependency required (Static helpful FAQ + no ticket API) | Switch to `react-native-safe-area-context` | P2 |
| `Help & Support-1.jpg` | `customer-app/src/screens/Support/HelpSupportScreen.tsx` | Partially implemented | Search input does not filter `Help Center` rows when `Help Center` tab is active | Backend dependency required | Filter `Help Center` rows by `query` as well | P2 |
| `Customer Service.jpg` | `customer-app/src/screens/Support/CustomerServiceScreen.tsx` | Partially implemented | Matches header + input bar with attachment & send; needs `safe-area-context` | Backend dependency required (No support chat API) | Switch to `react-native-safe-area-context` | P2 |
| `Report Safety Issue.jpg` | `customer-app/src/screens/Support/ReportSafetyScreen.tsx` | Partially implemented | Matches `Ride Safety` list; needs `safe-area-context` | Backend dependency required (No safety report API) | Switch to `react-native-safe-area-context` | P2 |
| `Report Safety Issue-1.jpg` | `customer-app/src/screens/Support/ReportSafetyScreen.tsx` | Partially implemented | Matches comment textarea + `Submit` + honest backend-required error; needs `safe-area-context` | Backend dependency required (No safety report submission API) | Switch to `react-native-safe-area-context` | P2 |
| `Terms & Conditions.jpg` | `customer-app/src/screens/Legal/LegalScreen.tsx` | Partially implemented | Matches header & scrollable numbered sections; needs `safe-area-context` | No backend CMS needed (static app legal text) | Switch to `react-native-safe-area-context` | P2 |
| `Privacy Policy.jpg` | `customer-app/src/screens/Legal/LegalScreen.tsx` | Partially implemented | Matches header & scrollable numbered sections; needs `safe-area-context` | No backend CMS needed (static app legal text) | Switch to `react-native-safe-area-context` | P2 |

---

## 3. Shared Component Variants, Additional References & Custom Icons Audit

| Reference file | Category | Visual purpose | Target component / asset | Status & Action |
| --- | --- | --- | --- | --- |
| `Property 1=Default.png` | Component Variant | Bottom Tab Bar — `Home` active (top orange pill indicator, filled orange home icon, orange label) | `BottomTabBar` (`src/components/BottomTabBar.tsx`) | Extract from `HomeScreen.tsx` into reusable `BottomTabBar` matching exact indicator, rounded `24px` top sheet corners, and shadow |
| `Property 1=Variant2.png` | Component Variant | Bottom Tab Bar — `Trips` active | `BottomTabBar` | Supported via `activeTab === 'trips'` |
| `Property 1=Variant3.png` | Component Variant | Bottom Tab Bar — `Account` active | `BottomTabBar` | Supported via `activeTab === 'account'` |
| `Frame 26085753.png` | Additional UI Ref | `Personal Info` form state variant: top `edit` pencil icon (view mode) vs `X` close icon (edit mode) with icon-prefixed sunken inputs | `MyProfileScreen` (`src/screens/Account/MyProfileScreen.tsx`) | Implement exact view/edit toggle state using `Frame 26085753.png` |
| `Top bar.png` | Additional UI Ref | 3 Top Bar variants: (1) Brand `Ride` + `Scan Driver QR` pill; (2) Root screen header `Complete Rides`; (3) Stack header `← Complete Rides` | `AppHeader` (`src/components/CustomHeader.tsx`) & `RideHeader` | Unify header elevation, heights, typography (`20px` bold root / `18px` semibold stack), and back button sizing |
| `zip3/Icon/email.png` | Custom Icon | Envelope icon (`My Profile` Email field) | `src/assets/icons/email.png` | Copied to `customer-app/src/assets/icons/`; integrate in `MyProfileScreen` |
| `zip3/Icon/emergency contact.png` | Custom Icon | Ringing phone icon (`Account` Add Emergency Contact) | `src/assets/icons/emergency-contact.png` | Copied & integrate in `AccountTab` |
| `zip3/Icon/Location.png` | Custom Icon | Map pin badge icon (`Account` My Saved Locations) | `src/assets/icons/location.png` | Copied & integrate in `AccountTab` |
| `zip3/Icon/Notification.png` | Custom Icon | Bell icon (`Account` Notification) | `src/assets/icons/notification.png` | Copied & integrate in `AccountTab` |
| `zip3/Icon/phone.png` | Custom Icon | Phone handset icon (`My Profile` Phone Number field) | `src/assets/icons/phone.png` | Copied & integrate in `MyProfileScreen` |
| `zip3/Icon/privacy policy.png` | Custom Icon | Shield keyhole icon (`Account` Privacy Policy) | `src/assets/icons/privacy-policy.png` | Copied & integrate in `AccountTab` |
| `zip3/Icon/setting.png` | Custom Icon | Gear/cog icon (`Account` Settings / Help) | `src/assets/icons/setting.png` | Copied & integrate where appropriate |
| `zip3/Icon/user.png` | Custom Icon | Person silhouette (`My Profile` First/Last Name fields) | `src/assets/icons/user.png` | Copied & integrate in `MyProfileScreen` |
| `zip3/Icon/wallet.png` | Custom Icon | Wallet icon (`Account` Wallet & `Wallet` transactions / `Payment` Ride Wallet) | `src/assets/icons/wallet.png` | Copied & integrate in `AccountTab`, `WalletScreen`, `PaymentOptionsScreen` |

---

## 4. Extracted Design System Tokens

Observed directly from the 41 screen exports (`9:41` iOS `375x812` proportion baseline):
- **Primary Brand Accent:** `#EB8D00` (Primary CTA fill, active tab indicator, focused input borders, active segmented pills, hero gradients/solids)
- **Primary Bright / Illustration Accent:** `#FEA524` (Brand `Ride` title, highlights, illustrations)
- **Primary Light Surface:** `#FEF6EA` / `#FFF3DF` / `#FDE7C2` (Banner background, active category chip fill, chat bubbles, icon circles)
- **Screen Background:** `#FFFFFF` (Light) / `#181818` (Existing preserved Dark Mode)
- **Card / Sunken Surface:** `#F6F6F6` (Input fills, segmented track, ride summary cards, notification cards)
- **Text Hierarchy:** Primary `#242424`, Secondary `#797979`, Muted `#8F959E`, Inverse `#FFFFFF`
- **Status Colors:** Success `#209901` (`#CBFFDD` bg), Warning `#EB8D00` (`#FEF6EA` bg), Error `#CE4243` (`#FEF2F2` / `#FEE4E2` bg)
- **Radii:** Pill CTA `999`, Sheet `24`, Card `16`, Control/Input `10-12`, Small `8`
- **Typography Approximation:** System sans-serif (`Poppins`-like geometric feel in Figma; React Native default system font `System` / Roboto / SF Pro with matched weights `400/500/600/700`, tight display tracking `-0.3`, documented because custom `.ttf` font files were not included in the ZIPs).
