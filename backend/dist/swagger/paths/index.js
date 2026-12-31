"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.swaggerPaths = void 0;
const err = (description) => ({
    description,
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiError' } } },
});
const mobileSec = [{ BearerAuth: [] }];
const adminSec = [{ BearerAuth: [] }, { AdminCookieAuth: [] }];
const pageParams = [
    { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
    { name: 'pageSize', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
    { name: 'search', in: 'query', schema: { type: 'string' } },
    { name: 'status', in: 'query', schema: { type: 'string' } },
];
exports.swaggerPaths = {
    '/health/live': {
        get: {
            tags: ['Health'],
            summary: 'API process liveness probe',
            responses: { 200: { description: 'Server is alive' } },
        },
    },
    '/health/ready': {
        get: {
            tags: ['Health'],
            summary: 'MongoDB & Redis readiness probe',
            responses: {
                200: { description: 'MongoDB and Redis connected' },
                503: err('One or more dependencies unavailable'),
            },
        },
    },
    '/auth/send-otp': {
        post: {
            tags: ['Authentication'],
            summary: 'Generate app-bound 6-digit OTP challenge',
            description: 'Stores keyed HMAC OTP hash in Redis with 5m expiry, 60s resend cooldown, and hourly rate limiting. Driver App accepts email (SMTP); Customer App accepts phone.',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['appType'],
                            properties: {
                                phone: { type: 'string', example: '+919999900001' },
                                email: { type: 'string', format: 'email', example: 'driver@example.com' },
                                appType: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] },
                                intent: { type: 'string', enum: ['LOGIN', 'REGISTER'], default: 'LOGIN' },
                            },
                        },
                        examples: {
                            customer: {
                                summary: 'Customer App OTP Request',
                                value: { phone: '+919999900001', appType: 'CUSTOMER', intent: 'REGISTER' },
                            },
                            driver: {
                                summary: 'Driver App Email OTP Request',
                                value: { email: 'driver@example.com', appType: 'DRIVER', intent: 'LOGIN' },
                            },
                        },
                    },
                },
            },
            responses: {
                202: { description: 'Challenge issued', content: { 'application/json': { schema: { $ref: '#/components/schemas/OtpChallengeResponse' } } } },
                400: err('Invalid mobile number format'),
                429: err('Cooldown or rate limit exceeded'),
                503: err('Redis or dev OTP inbox unavailable'),
            },
        },
    },
    '/auth/verify-otp': {
        post: {
            tags: ['Authentication'],
            summary: 'Verify app-bound OTP and issue session tokens',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['challengeId', 'otp', 'appType'],
                            properties: {
                                challengeId: { type: 'string', format: 'uuid' },
                                otp: { type: 'string', pattern: '^\\d{6}$', example: '123456' },
                                appType: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] },
                            },
                        },
                        examples: {
                            customer: {
                                summary: 'Customer App OTP Verify',
                                value: { challengeId: '00000000-0000-4000-8000-000000000001', otp: '123456', appType: 'CUSTOMER' },
                            },
                            driver: {
                                summary: 'Driver App OTP Verify',
                                value: { challengeId: '00000000-0000-4000-8000-000000000002', otp: '654321', appType: 'DRIVER' },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Authenticated session created', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthSessionResponse' } } } },
                400: err('Incorrect OTP code'),
                403: err('Cross-app challenge misuse or restricted account'),
                410: err('Expired, consumed, or superseded challenge'),
                429: err('Too many invalid attempts'),
            },
        },
    },
    '/auth/resend-otp': {
        post: {
            tags: ['Authentication'],
            summary: 'Supersede existing OTP challenge and issue a new one',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['challengeId', 'appType'],
                            properties: {
                                challengeId: { type: 'string', format: 'uuid' },
                                appType: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] },
                            },
                        },
                    },
                },
            },
            responses: {
                202: { description: 'Replacement challenge issued' },
                403: err('Cross-app challenge mismatch'),
                410: err('Challenge expired'),
                429: err('Cooldown active'),
            },
        },
    },
    '/auth/refresh': {
        post: {
            tags: ['Authentication'],
            summary: 'Rotate single-use refresh token (app-bound)',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['refreshToken', 'appType'],
                            properties: {
                                refreshToken: { type: 'string', example: '<opaque-refresh-token>' },
                                appType: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Rotated access & refresh tokens' },
                401: err('Invalid, expired, revoked, or replayed refresh token'),
                403: err('Cross-app refresh misuse rejected'),
            },
        },
    },
    '/auth/logout': {
        post: {
            tags: ['Authentication'],
            summary: 'Revoke only the current app session',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['refreshToken'],
                            properties: {
                                refreshToken: { type: 'string' },
                                appType: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] },
                            },
                        },
                    },
                },
            },
            responses: { 204: { description: 'Session revoked' } },
        },
    },
    '/auth/me': {
        get: {
            tags: ['Authentication'],
            summary: 'Return current authenticated user profile for active app',
            security: mobileSec,
            responses: {
                200: { description: 'Authenticated user', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthUser' } } } },
                401: err('Missing or invalid Bearer token'),
                403: err('Cross-app session misuse or restricted account'),
            },
        },
    },
    '/users/complete-profile': {
        post: {
            tags: ['User Profile'],
            summary: 'Complete initial customer or basic driver profile',
            security: mobileSec,
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            properties: {
                                fullName: { type: 'string', example: 'Aarav Patel' },
                                firstName: { type: 'string', example: 'Aarav' },
                                lastName: { type: 'string', example: 'Patel' },
                                email: { type: 'string', format: 'email', example: 'aarav@example.com' },
                                phone: { type: 'string', example: '+919999900002' },
                                city: { type: 'string', example: 'Ahmedabad' },
                                promoCode: { type: 'string', example: 'WELCOME50' },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Profile completed', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthUser' } } } },
                400: err('Validation error'),
                401: err('Unauthorized'),
            },
        },
    },
    '/users/me': {
        patch: {
            tags: ['User Profile'],
            summary: 'Update basic profile fields',
            security: mobileSec,
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            properties: {
                                fullName: { type: 'string' },
                                email: { type: 'string', nullable: true },
                                city: { type: 'string', nullable: true },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Profile updated', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthUser' } } } },
                400: err('Validation error'),
                401: err('Unauthorized'),
            },
        },
    },
    '/maps/autocomplete': {
        get: {
            tags: ['Maps'],
            summary: 'Location-biased place autocomplete via Photon (30 req/min/user)',
            security: mobileSec,
            parameters: [
                { name: 'X-App-Type', in: 'header', required: false, schema: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] } },
                { name: 'q', in: 'query', required: true, schema: { type: 'string', minLength: 2, maxLength: 120 }, example: 'Airport' },
                { name: 'lat', in: 'query', required: false, schema: { type: 'number', minimum: -90, maximum: 90 }, example: 23.0225 },
                { name: 'lng', in: 'query', required: false, schema: { type: 'number', minimum: -180, maximum: 180 }, example: 72.5714 },
                { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 10, default: 6 } },
            ],
            responses: {
                200: { description: 'Deduplicated autocomplete items', content: { 'application/json': { schema: { $ref: '#/components/schemas/MapsAutocompleteResponse' } } } },
                400: err('Invalid query parameters'),
                401: err('Unauthorized'),
                403: err('App mismatch or restricted account'),
                429: err('Rate limit exceeded'),
                502: err('Upstream provider failure'),
                503: err('Provider timeout'),
            },
        },
    },
    '/maps/place-details': {
        get: {
            tags: ['Maps'],
            summary: 'Place details by OSM object ID (60 req/min/user)',
            security: mobileSec,
            parameters: [
                { name: 'X-App-Type', in: 'header', required: false, schema: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] } },
                { name: 'placeId', in: 'query', required: true, schema: { type: 'string', pattern: '^osm:(N|W|R)\\d+$' }, example: 'osm:N12345' },
            ],
            responses: {
                200: { description: 'Place details', content: { 'application/json': { schema: { $ref: '#/components/schemas/MapsPlaceDetailsResponse' } } } },
                400: err('Invalid placeId format'),
                401: err('Unauthorized'),
                403: err('App mismatch or restricted account'),
                404: err('Place not found'),
                429: err('Rate limit exceeded'),
                502: err('Upstream provider failure'),
                503: err('Provider timeout'),
            },
        },
    },
    '/maps/reverse-geocode': {
        get: {
            tags: ['Maps'],
            summary: 'Reverse geocode coordinates while preserving input lat/lng (30 req/min/user)',
            security: mobileSec,
            parameters: [
                { name: 'X-App-Type', in: 'header', required: false, schema: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] } },
                { name: 'lat', in: 'query', required: true, schema: { type: 'number', minimum: -90, maximum: 90 }, example: 23.0225 },
                { name: 'lng', in: 'query', required: true, schema: { type: 'number', minimum: -180, maximum: 180 }, example: 72.5714 },
            ],
            responses: {
                200: { description: 'Reverse geocoded address', content: { 'application/json': { schema: { $ref: '#/components/schemas/MapsReverseGeocodeResponse' } } } },
                400: err('Invalid coordinates'),
                401: err('Unauthorized'),
                403: err('App mismatch or restricted account'),
                404: err('Unable to reverse geocode coordinates'),
                429: err('Rate limit exceeded'),
                502: err('Upstream provider failure'),
                503: err('Provider timeout'),
            },
        },
    },
    '/maps/route': {
        post: {
            tags: ['Maps'],
            summary: 'Calculate driving route via OSRM with up to 5 ordered stops (30 req/min/user)',
            security: mobileSec,
            parameters: [
                { name: 'X-App-Type', in: 'header', required: false, schema: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] } },
            ],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/MapsRouteRequest' },
                    },
                },
            },
            responses: {
                200: { description: 'Driving route summary and precision-5 encoded polyline', content: { 'application/json': { schema: { $ref: '#/components/schemas/MapsRouteResponse' } } } },
                400: err('Invalid route payload'),
                401: err('Unauthorized'),
                403: err('App mismatch or restricted account'),
                422: err('No drivable route found'),
                429: err('Rate limit exceeded'),
                502: err('Upstream provider failure'),
                503: err('Provider timeout'),
            },
        },
    },
    '/admin/auth/login': {
        post: {
            tags: ['Admin Authentication'],
            summary: 'Admin login (sets HttpOnly cookies and returns JWT tokens)',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['email', 'password'],
                            properties: {
                                email: { type: 'string', format: 'email' },
                                password: { type: 'string' },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Admin authenticated' },
                401: err('Invalid credentials'),
                429: err('Too many login attempts'),
            },
        },
    },
    '/admin/auth/refresh': {
        post: {
            tags: ['Admin Authentication'],
            summary: 'Refresh admin access token',
            responses: { 200: { description: 'Refreshed tokens' }, 401: err('Invalid refresh token') },
        },
    },
    '/admin/auth/logout': {
        post: {
            tags: ['Admin Authentication'],
            summary: 'Clear admin auth cookies',
            responses: { 204: { description: 'Logged out' } },
        },
    },
    '/admin/auth/me': {
        get: {
            tags: ['Admin Authentication'],
            summary: 'Get authenticated admin profile',
            security: adminSec,
            responses: { 200: { description: 'Admin profile' }, 401: err('Unauthorized') },
        },
    },
    '/admin/dashboard': {
        get: {
            tags: ['Admin Dashboard'],
            summary: 'Real MongoDB user, customer, driver metrics and trend',
            security: adminSec,
            parameters: [{ name: 'days', in: 'query', schema: { type: 'integer', default: 14 } }],
            responses: { 200: { description: 'Real database overview metrics' }, 401: err('Unauthorized') },
        },
    },
    '/admin/customers': {
        get: {
            tags: ['Admin Customers'],
            summary: 'Paginated list of customer accounts',
            security: adminSec,
            parameters: pageParams,
            responses: { 200: { description: 'Customer list' }, 401: err('Unauthorized') },
        },
    },
    '/admin/drivers': {
        get: {
            tags: ['Admin Drivers'],
            summary: 'Paginated list of driver applicant accounts',
            security: adminSec,
            parameters: pageParams,
            responses: { 200: { description: 'Driver list' }, 401: err('Unauthorized') },
        },
    },
    '/admin/drivers/{id}': {
        get: {
            tags: ['Admin Drivers'],
            summary: 'Driver account detail',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Driver detail' }, 404: err('Driver not found') },
        },
        patch: {
            tags: ['Admin Drivers'],
            summary: 'Update permitted basic driver profile fields',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Driver updated' }, 403: err('Forbidden') },
        },
    },
    '/admin/customers/{id}': {
        get: {
            tags: ['Admin Customers'],
            summary: 'Customer account detail',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Customer detail' }, 404: err('Customer not found') },
        },
        patch: {
            tags: ['Admin Customers'],
            summary: 'Update permitted customer profile fields',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Customer updated' }, 403: err('Forbidden') },
        },
    },
    '/admin/auth/logout-all': {
        post: {
            tags: ['Admin Authentication'],
            summary: 'Revoke all active admin sessions for current administrator',
            security: adminSec,
            responses: { 200: { description: 'All admin sessions revoked' }, 401: err('Unauthorized') },
        },
    },
    '/admin/auth/reauthenticate': {
        post: {
            tags: ['Admin Authentication'],
            summary: 'Re-verify current admin password for high-risk actions (15m window)',
            security: adminSec,
            responses: { 200: { description: 'Reauthenticated' }, 401: err('Invalid password') },
        },
    },
    '/admin/auth/change-password': {
        post: {
            tags: ['Admin Authentication'],
            summary: 'Change current administrator password',
            security: adminSec,
            responses: { 200: { description: 'Password updated' }, 401: err('Incorrect current password') },
        },
    },
    '/admin/users': {
        get: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Paginated all users directory with role, status, date, and search filters',
            security: adminSec,
            parameters: pageParams,
            responses: { 200: { description: 'User list' }, 403: err('Forbidden') },
        },
    },
    '/admin/blocked-users': {
        get: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Paginated blocked accounts list',
            security: adminSec,
            parameters: pageParams,
            responses: { 200: { description: 'Blocked accounts' } },
        },
    },
    '/admin/suspended-users': {
        get: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Paginated temporarily suspended accounts list',
            security: adminSec,
            parameters: pageParams,
            responses: { 200: { description: 'Suspended accounts' } },
        },
    },
    '/admin/deleted-users': {
        get: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Paginated soft-deleted accounts list',
            security: adminSec,
            parameters: pageParams,
            responses: { 200: { description: 'Deleted accounts' } },
        },
    },
    '/admin/users/bulk-action': {
        post: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Controlled bulk account action (max 50 users; no permanent deletion)',
            security: adminSec,
            responses: { 200: { description: 'Partial/full bulk result summary' }, 403: err('Forbidden') },
        },
    },
    '/admin/users/{id}': {
        get: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Full user detail (overview, customer/driver profiles, sessions, auth events, audit logs)',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'User details' }, 404: err('Not found') },
        },
        patch: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Edit permitted user profile fields',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Updated' }, 403: err('Forbidden') },
        },
        delete: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Soft-delete user profile or shared identity (requires scope and reason)',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Soft-deleted' }, 403: err('Forbidden') },
        },
    },
    '/admin/users/{id}/block': {
        post: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Block CUSTOMER, DRIVER, or GLOBAL account access and revoke affected sessions',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Blocked' }, 409: err('Deleted accounts cannot be blocked') },
        },
    },
    '/admin/users/{id}/unblock': {
        post: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Unblock account restriction (never reactivates deleted accounts)',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Unblocked' }, 409: err('Cannot unblock deleted account') },
        },
    },
    '/admin/users/{id}/suspend': {
        post: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Temporarily suspend account with server-enforced expiration timestamp',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Suspended' } },
        },
    },
    '/admin/users/{id}/unsuspend': {
        post: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Manually lift active suspension',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Unsuspended' } },
        },
    },
    '/admin/users/{id}/restore': {
        post: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Restore soft-deleted profile or identity (sessions stay revoked)',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Restored' }, 409: err('Phone conflict') },
        },
    },
    '/admin/users/{id}/permanent-delete-preview': {
        get: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Inspect dependencies and typed confirmation string before permanent deletion',
            security: adminSec,
            parameters: [
                { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                { name: 'scope', in: 'query', schema: { type: 'string', enum: ['GLOBAL', 'CUSTOMER', 'DRIVER'] } },
            ],
            responses: { 200: { description: 'Dependency preview' }, 403: err('Super Admin only') },
        },
    },
    '/admin/users/{id}/permanent': {
        delete: {
            tags: ['Admin Users & Lifecycle'],
            summary: 'Irreversibly delete account/profile (Super Admin + recent reauth + typed confirmation)',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Permanently deleted' }, 403: err('Reauth or Super Admin required') },
        },
    },
    '/admin/users/{id}/revoke-sessions': {
        post: {
            tags: ['Admin Sessions'],
            summary: 'Revoke all active mobile sessions for a user within scope',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Sessions revoked' } },
        },
    },
    '/admin/sessions': {
        get: {
            tags: ['Admin Sessions'],
            summary: 'List active or revoked Customer, Driver, and Admin sessions',
            security: adminSec,
            parameters: pageParams,
            responses: { 200: { description: 'Sessions list' } },
        },
    },
    '/admin/sessions/{id}/revoke': {
        post: {
            tags: ['Admin Sessions'],
            summary: 'Revoke an individual mobile or admin session',
            security: adminSec,
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Session revoked' }, 404: err('Not found') },
        },
    },
    '/admin/admins': {
        get: { tags: ['Admin RBAC'], summary: 'List administrators', security: adminSec, responses: { 200: { description: 'Admin list' } } },
        post: { tags: ['Admin RBAC'], summary: 'Create administrator (requires recent reauth)', security: adminSec, responses: { 201: { description: 'Created' }, 403: err('Forbidden') } },
    },
    '/admin/admins/{id}': {
        get: { tags: ['Admin RBAC'], summary: 'Administrator detail and recent activity', security: adminSec, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Detail' } } },
        patch: { tags: ['Admin RBAC'], summary: 'Update administrator (requires recent reauth)', security: adminSec, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/admin/admins/{id}/disable': {
        post: { tags: ['Admin RBAC'], summary: 'Disable administrator (protects last Super Admin)', security: adminSec, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Disabled' }, 409: err('Last Super Admin') } },
    },
    '/admin/admins/{id}/enable': {
        post: { tags: ['Admin RBAC'], summary: 'Re-enable administrator', security: adminSec, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Enabled' } } },
    },
    '/admin/roles': {
        get: { tags: ['Admin RBAC'], summary: 'List roles and permissions matrix', security: adminSec, responses: { 200: { description: 'Roles list' } } },
        post: { tags: ['Admin RBAC'], summary: 'Create custom role (requires recent reauth)', security: adminSec, responses: { 201: { description: 'Created' } } },
    },
    '/admin/roles/{id}': {
        patch: { tags: ['Admin RBAC'], summary: 'Update role permissions (requires recent reauth)', security: adminSec, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/admin/permissions': {
        get: { tags: ['Admin RBAC'], summary: 'List all granular RBAC permission keys', security: adminSec, responses: { 200: { description: 'Permissions list' } } },
    },
    '/admin/audit-logs': {
        get: { tags: ['Admin Security & Audit'], summary: 'Paginated append-only audit logs', security: adminSec, parameters: pageParams, responses: { 200: { description: 'Audit logs' } } },
    },
    '/admin/audit-logs/{id}': {
        get: { tags: ['Admin Security & Audit'], summary: 'Audit log detail', security: adminSec, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Audit entry' } } },
    },
    '/admin/authentication-events': {
        get: { tags: ['Admin Security & Audit'], summary: 'Paginated authentication security telemetry', security: adminSec, parameters: pageParams, responses: { 200: { description: 'Auth events' } } },
    },
    '/admin/reports/registrations': {
        get: { tags: ['Admin Reports'], summary: 'Aggregated registration trends (day/week/month)', security: adminSec, responses: { 200: { description: 'Registration report' } } },
    },
    '/admin/reports/accounts': {
        get: { tags: ['Admin Reports'], summary: 'Account status distribution report', security: adminSec, responses: { 200: { description: 'Account status report' } } },
    },
    '/admin/reports/export': {
        get: { tags: ['Admin Reports'], summary: 'Formula-safe CSV export (audit logged)', security: adminSec, responses: { 200: { description: 'CSV file download' } } },
    },
    '/admin/system/health': {
        get: { tags: ['Admin System'], summary: 'Detailed runtime, MongoDB, Redis, and OTP mode health', security: adminSec, responses: { 200: { description: 'Health status' } } },
    },
    '/admin/settings': {
        get: { tags: ['Admin System'], summary: 'Get editable settings and read-only security policies', security: adminSec, responses: { 200: { description: 'Settings' } } },
        patch: { tags: ['Admin System'], summary: 'Update controlled platform settings', security: adminSec, responses: { 200: { description: 'Updated settings' } } },
    },
};
//# sourceMappingURL=index.js.map