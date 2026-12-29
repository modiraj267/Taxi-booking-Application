# Architecture Overview

## Stack Summary

- **Customer App (`customer-app/`)**: Expo SDK `~58.1.5`, React Native `0.88.2`, React `19.3.0`, TypeScript, Expo Router, Redux Toolkit, RTK Query, Expo SecureStore.
- **Driver App (`driver-app/`)**: Expo SDK `~58.1.5`, React Native `0.88.2`, React `19.3.0`, TypeScript, Expo Router, Redux Toolkit, RTK Query, Expo SecureStore.
- **Shared Backend (`backend/`)**: Node.js LTS, Express 5, TypeScript, Mongoose (MongoDB Atlas Free Tier or local replica set), Redis (`ioredis`), JWT (`jsonwebtoken`), Zod, Helmet, CORS, Pino, Swagger UI / OpenAPI 3.0.3, Vitest + Supertest.
- **Admin Panel (`admin-panel/`)**: React, Vite, TypeScript, Material UI, Recharts, React-admin Community.

## Key Design Decisions

1. **Two Independent Mobile Apps**: `com.taxibooking.customer` (`taxicustomer://`, port `8081`) and `com.taxibooking.driver` (`taxidriver://`, port `8082`) install and run side-by-side.
2. **Zero Mode Switching**: `activeMode`, `switch-mode`, and combined navigation are removed. Server-side `roles` (`CUSTOMER`, `DRIVER`) remain separate from app-bound sessions (`appType`).
3. **Minimal MongoDB Collections (6 only)**: `users`, `customer_profiles`, `driver_profiles`, `auth_sessions`, `admin_users`, `audit_logs`. OTP state lives exclusively in Redis with TTLs.
4. **Zero Cost (₹0)**: No paid SMS, paid maps, paid cloud hosting, paid CRM, or paid EAS builds are enabled.
