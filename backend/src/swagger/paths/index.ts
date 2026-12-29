const err = (description: string) => ({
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

export const swaggerPaths: Record<string, Record<string, unknown>> = {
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
      description: 'Stores keyed HMAC OTP hash in Redis with 5m expiry, 60s resend cooldown, and hourly rate limiting.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['phone', 'appType'],
              properties: {
                phone: { type: 'string', example: '+919999900001' },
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
                summary: 'Driver App OTP Request',
                value: { phone: '+919999900002', appType: 'DRIVER', intent: 'REGISTER' },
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
              required: ['fullName'],
              properties: {
                fullName: { type: 'string', example: 'Aarav Patel' },
                email: { type: 'string', format: 'email', example: 'aarav@example.com' },
                city: { type: 'string', example: 'Ahmedabad' },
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
  '/admin/customers/{id}': {
    get: {
      tags: ['Admin Customers'],
      summary: 'Customer account detail',
      security: adminSec,
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      responses: { 200: { description: 'Customer detail' }, 404: err('Customer not found') },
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
  },
};
