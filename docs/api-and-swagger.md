# API Inventory & Swagger Documentation

- **Swagger UI**: `http://localhost:3000/docs` (`/api-docs` redirects)
- **OpenAPI 3.0.3 JSON**: `http://localhost:3000/openapi.json`

## Implemented REST Endpoints (19 total)

### Health
- `GET /api/v1/health/live`
- `GET /api/v1/health/ready`

### Authentication
- `POST /api/v1/auth/send-otp`
- `POST /api/v1/auth/verify-otp`
- `POST /api/v1/auth/resend-otp`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET  /api/v1/auth/me`

### User Profile
- `POST  /api/v1/users/complete-profile`
- `PATCH /api/v1/users/me`

### Admin
- `POST /api/v1/admin/auth/login`
- `POST /api/v1/admin/auth/refresh`
- `POST /api/v1/admin/auth/logout`
- `GET  /api/v1/admin/auth/me`
- `GET  /api/v1/admin/dashboard`
- `GET  /api/v1/admin/customers`
- `GET  /api/v1/admin/customers/:id`
- `GET  /api/v1/admin/drivers`
- `GET  /api/v1/admin/drivers/:id`
