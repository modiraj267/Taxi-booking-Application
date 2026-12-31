import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { buildOpenApiSpec } from '../src/swagger/openapi';
import { buildApiRouter } from '../src/routes';
import { tokenService } from '../src/services/token.service';
import { hashPassword, verifyPassword } from '../src/utils/crypto';

describe('Simplified Express Backend (Auth to Home scope)', () => {
  const app = createApp();

  it('GET /api/v1/health/live returns ok', async () => {
    const res = await request(app).get('/api/v1/health/live');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.scope).toBe('auth-to-home');
  });

  it('Serves OpenAPI 3.0.3 JSON, redirects /api-docs -> /docs, and renders Swagger UI', async () => {
    const specRes = await request(app).get('/openapi.json');
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe('3.0.3');

    const redir = await request(app).get('/api-docs');
    expect(redir.status).toBe(302);
    expect(redir.headers.location).toBe('/docs');

    const ui = await request(app).get('/docs/');
    expect(ui.status).toBe(200);
    expect(ui.text).toContain('swagger-ui');
  });

  it('Documents 100% of active Express routes in OpenAPI spec with zero obsolete routes', async () => {
    const spec = buildOpenApiSpec() as { paths: Record<string, Record<string, unknown>> };
    const { healthRoutes } = await import('../src/routes/health.routes');
    const { authRoutes } = await import('../src/routes/auth.routes');
    const { userRoutes } = await import('../src/routes/user.routes');
    const { mapsRoutes } = await import('../src/routes/maps.routes');
    const { adminRoutes } = await import('../src/routes/admin.routes');

    const mounted: Array<[string, { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }]> = [
      ['/health', healthRoutes as unknown as { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }],
      ['/auth', authRoutes as unknown as { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }],
      ['/users', userRoutes as unknown as { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }],
      ['/maps', mapsRoutes as unknown as { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }],
      ['/admin', adminRoutes as unknown as { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }],
    ];

    const activeRoutes: string[] = [];
    for (const [prefix, subRouter] of mounted) {
      for (const layer of subRouter.stack) {
        if (!layer.route || !layer.route.methods) continue;
        const full = `${prefix}${layer.route.path === '/' ? '' : layer.route.path}`.replace(/:([a-zA-Z0-9_]+)/g, '{$1}');
        for (const method of Object.keys(layer.route.methods)) {
          activeRoutes.push(`${method.toUpperCase()} ${full}`);
          expect(spec.paths[full]?.[method], `Missing OpenAPI doc for ${method.toUpperCase()} ${full}`).toBeDefined();
        }
      }
    }
    // Verify no removed routes exist in OpenAPI spec
    const allSpecPaths = Object.keys(spec.paths);
    expect(allSpecPaths.some((p) => p.includes('switch-mode'))).toBe(false);
    expect(allSpecPaths.some((p) => p.includes('crm'))).toBe(false);
    expect(allSpecPaths.some((p) => p.includes('driver-applications'))).toBe(false);
    expect(allSpecPaths.some((p) => p.includes('addresses'))).toBe(false);
    expect(activeRoutes.length).toBeGreaterThanOrEqual(50);
    // Double-check root router builds cleanly
    expect(buildApiRouter()).toBeDefined();
  });

  it('Rejects unauthenticated access to protected routes', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect((await request(app).post('/api/v1/users/complete-profile').send({ fullName: 'Test' })).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/dashboard')).status).toBe(401);
  });

  it('Removes obsolete endpoints cleanly (404)', async () => {
    expect((await request(app).post('/api/v1/auth/switch-mode').send({})).status).toBe(404);
    expect((await request(app).get('/api/v1/crm/contacts')).status).toBe(404);
    expect((await request(app).get('/api/v1/customers/me/addresses')).status).toBe(404);
    expect((await request(app).get('/api/v1/drivers/me/application')).status).toBe(404);
  });

  it('Rejects invalid OTP send payloads with Zod validation', async () => {
    const res = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+919999900001' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('Binds JWT access tokens strictly to appType (CUSTOMER vs DRIVER)', () => {
    const custToken = tokenService.signAccessToken('user-1', 'sess-1', 'CUSTOMER');
    const drvToken = tokenService.signAccessToken('user-1', 'sess-2', 'DRIVER');
    expect(tokenService.verifyAccessToken(custToken).app).toBe('CUSTOMER');
    expect(tokenService.verifyAccessToken(drvToken).app).toBe('DRIVER');
  });

  it('Hashes and verifies admin scrypt passwords safely', () => {
    const h = hashPassword('AdminStrong!2026');
    expect(verifyPassword('AdminStrong!2026', h)).toBe(true);
    expect(verifyPassword('WrongPass!2026', h)).toBe(false);
  });

  it('Rejects invalid phone numbers before issuing OTP', async () => {
    const res = await request(app).post('/api/v1/auth/send-otp').send({
      phone: '+911234',
      appType: 'CUSTOMER',
      intent: 'LOGIN',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_PHONE');
  });

  it('Strictly forbids OTP_DELIVERY_MODE=console in production', async () => {
    const { getEnv, resetEnvCache } = await import('../src/config/env');
    const prevEnv = process.env.NODE_ENV;
    const prevMode = process.env.OTP_DELIVERY_MODE;
    try {
      process.env.NODE_ENV = 'production';
      process.env.OTP_DELIVERY_MODE = 'console';
      resetEnvCache();
      expect(() => getEnv()).toThrow(/console/i);
    } finally {
      process.env.NODE_ENV = prevEnv;
      process.env.OTP_DELIVERY_MODE = prevMode;
      resetEnvCache();
    }
  });

  it('Neutralizes spreadsheet formula injection in CSV exports', async () => {
    const { escapeCsvCell } = await import('../src/services/reports.service');
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+919876543210')).toBe("'+919876543210");
    expect(escapeCsvCell('Normal Name')).toBe('Normal Name');
  });

  it('Enforces account status gate including server-side suspension expiry', async () => {
    const { checkStatusGate } = await import('../src/services/lifecycle.service');
    expect(checkStatusGate('Account', 'BLOCKED', null, 'Policy violation').code).toBe('ACCOUNT_BLOCKED');
    expect(checkStatusGate('Account', 'DELETED', null, 'User removed').code).toBe('ACCOUNT_DELETED');
    expect(checkStatusGate('Account', 'SUSPENDED', new Date(Date.now() + 60_000), 'Temp').code).toBe('ACCOUNT_SUSPENDED');
    expect(checkStatusGate('Account', 'SUSPENDED', new Date(Date.now() - 60_000), 'Expired').allowed).toBe(true);
    expect(checkStatusGate('Account', 'ACTIVE').allowed).toBe(true);
  });

  it('Enforces deny-by-default RBAC permission checks', async () => {
    const { hasAllPermissions } = await import('../src/services/rbac.service');
    const { ROLE_DEFAULT_PERMISSIONS } = await import('../src/constants');
    expect(hasAllPermissions(ROLE_DEFAULT_PERMISSIONS.VIEWER, ['users.delete'])).toBe(false);
    expect(hasAllPermissions(ROLE_DEFAULT_PERMISSIONS.ANALYST, ['reports.export'])).toBe(true);
    expect(hasAllPermissions(ROLE_DEFAULT_PERMISSIONS.ADMIN, ['users.permanent_delete'])).toBe(false);
    expect(hasAllPermissions(ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN, ['users.permanent_delete'])).toBe(true);
  });

  it('Validates email OTP requests on /api/v1/auth/send-otp for both Driver and Customer', async () => {
    const invalidEmail = await request(app).post('/api/v1/auth/send-otp').send({
      email: 'not-an-email',
      appType: 'DRIVER',
      intent: 'LOGIN',
    });
    expect(invalidEmail.status).toBe(400);
    expect(invalidEmail.body.code).toBe('VALIDATION_ERROR');

    const invalidCustomerEmail = await request(app).post('/api/v1/auth/send-otp').send({
      email: 'not-an-email',
      appType: 'CUSTOMER',
      intent: 'LOGIN',
    });
    expect(invalidCustomerEmail.status).toBe(400);
    expect(invalidCustomerEmail.body.code).toBe('VALIDATION_ERROR');

    const bothProvided = await request(app).post('/api/v1/auth/send-otp').send({
      phone: '+919999900001',
      email: 'customer@example.com',
      appType: 'CUSTOMER',
      intent: 'LOGIN',
    });
    expect(bothProvided.status).toBe(400);
    expect(bothProvided.body.code).toBe('VALIDATION_ERROR');
  });

  it('Masks email addresses and handles null phone numbers safely', async () => {
    const { maskEmailAddress, maskPhoneNumber } = await import('../src/utils/formatters');
    expect(maskEmailAddress('arpit@gmail.com')).toBe('ar***@gmail.com');
    expect(maskEmailAddress('a@b.com')).toBe('a***@b.com');
    expect(maskPhoneNumber(null)).toBe('—');
    expect(maskPhoneNumber(undefined)).toBe('—');
  });

  it('Accepts both firstName/lastName/promoCode and fullName in completeProfileSchema', async () => {
    const { completeProfileSchema } = await import('../src/validations/user.validation');

    const withParts = completeProfileSchema.safeParse({
      firstName: 'Aarav',
      lastName: 'Patel',
      email: 'aarav@example.com',
      promoCode: 'ride50',
    });
    expect(withParts.success).toBe(true);
    if (withParts.success) {
      expect(withParts.data.promoCode).toBe('RIDE50');
    }

    const withFullName = completeProfileSchema.safeParse({
      fullName: 'Aarav Patel',
      email: 'aarav@example.com',
    });
    expect(withFullName.success).toBe(true);

    const missingName = completeProfileSchema.safeParse({
      email: 'aarav@example.com',
    });
    expect(missingName.success).toBe(false);
  });

  it('Issues and consumes mobile OTP via DevMemoryRedis fallback when Redis server is absent', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { createDevMemoryRedis, setRedisClientForTesting } = await import('../src/config/redis');
    const { resetEnvCache } = await import('../src/config/env');
    const { otpService } = await import('../src/services/otp.service');

    const prevEnv = process.env.NODE_ENV;
    const prevMode = process.env.OTP_DELIVERY_MODE;
    const prevSecret = process.env.OTP_HMAC_SECRET;
    let challengeId: string | null = null;

    const { UserModel } = await import('../src/models');
    const findOneSpy = vi.spyOn(UserModel, 'findOne').mockReturnValue({
      select: () => ({
        lean: async () => null,
      }),
    } as never);

    try {
      process.env.NODE_ENV = 'development';
      process.env.OTP_DELIVERY_MODE = 'console';
      process.env.OTP_HMAC_SECRET = 'test_hmac_secret_at_least_32_characters_long';
      resetEnvCache();
      setRedisClientForTesting(createDevMemoryRedis());

      // Unregistered user cannot login directly with mobile number
      const unregisteredLogin = await request(app).post('/api/v1/auth/send-otp').send({
        phone: '+919876543210',
        appType: 'DRIVER',
        intent: 'LOGIN',
      });
      expect(unregisteredLogin.status).toBe(404);
      expect(unregisteredLogin.body.code).toBe('ACCOUNT_NOT_FOUND');

      // New user registering receives OTP
      const sendRes = await request(app).post('/api/v1/auth/send-otp').send({
        phone: '+919876543210',
        appType: 'DRIVER',
        intent: 'REGISTER',
      });
      expect(sendRes.status).toBe(202);
      expect(sendRes.body.deliveryMode).toBe('CONSOLE');
      challengeId = sendRes.body.challengeId as string;

      const inboxFile = path.resolve(process.cwd(), './private/otp-inbox', `${challengeId}.json`);
      const saved = JSON.parse(fs.readFileSync(inboxFile, 'utf8')) as { otp: string };
      expect(saved.otp).toMatch(/^\d{6}$/);

      const verified = await otpService.verifyAndConsume(challengeId, saved.otp, 'DRIVER');
      expect(verified.channel).toBe('PHONE');
      expect(verified.identifier).toBe('+919876543210');
      expect(verified.intent).toBe('REGISTER');
    } finally {
      findOneSpy.mockRestore();
      if (challengeId) {
        await otpService.removeDevOtp(challengeId).catch(() => undefined);
      }
      setRedisClientForTesting(null);
      process.env.NODE_ENV = prevEnv;
      process.env.OTP_DELIVERY_MODE = prevMode;
      process.env.OTP_HMAC_SECRET = prevSecret;
      resetEnvCache();
    }
  });
});
