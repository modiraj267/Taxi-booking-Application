import { describe, expect, it } from 'vitest';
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
    const { adminRoutes } = await import('../src/routes/admin.routes');

    const mounted: Array<[string, { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }]> = [
      ['/health', healthRoutes as unknown as { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }],
      ['/auth', authRoutes as unknown as { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }],
      ['/users', userRoutes as unknown as { stack: Array<{ route?: { path: string; methods?: Record<string, boolean> } }> }],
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
    expect(activeRoutes.length).toBe(19);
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
});
