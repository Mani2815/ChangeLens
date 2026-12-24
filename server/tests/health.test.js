import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import * as dbModule from '../src/config/db.js';
import { parseEnv } from '../src/config/env.js';

describe('Health API and Express middleware', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('responds successfully with the expected health payload structure', async () => {
    vi.spyOn(dbModule, 'getDatabaseStatus').mockReturnValue('not_configured');
    const app = createApp({ environment: 'test' });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      application: 'ChangeLens',
      status: 'degraded',
      api: 'available',
      environment: 'test',
      database: 'not_configured',
    });
    expect(typeof response.body.data.timestamp).toBe('string');
    expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('accurately reports healthy status when MongoDB is connected', async () => {
    vi.spyOn(dbModule, 'getDatabaseStatus').mockReturnValue('connected');
    const app = createApp({ environment: 'production' });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('healthy');
    expect(response.body.data.database).toBe('connected');
  });

  it('returns 503 in production when MongoDB is disconnected', async () => {
    vi.spyOn(dbModule, 'getDatabaseStatus').mockReturnValue('disconnected');
    const app = createApp({ environment: 'production' });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('degraded');
    expect(response.body.data.api).toBe('available');
    expect(response.body.data.database).toBe('disconnected');
  });

  it('returns a structured 404 response for unknown routes', async () => {
    const app = createApp({ environment: 'test' });

    const response = await request(app).get('/api/unknown-endpoint');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route not found: GET /api/unknown-endpoint',
      },
    });
  });

  it('handles unexpected errors centrally without leaking sensitive details', async () => {
    const app = createApp({
      environment: 'test',
      configureTestRoutes(testApp) {
        testApp.get('/api/_test/error', () => {
          throw new Error('mongodb+srv://secret-user:secret-pass@cluster.example.net');
        });
      },
    });

    const response = await request(app).get('/api/_test/error');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected server error occurred.',
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('secret-pass');
    expect(JSON.stringify(response.body)).not.toContain('stack');
  });

  it('validates environment configuration requirements', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        PORT: '5001',
        MONGODB_URI: '',
      })
    ).toThrow(/MONGODB_URI is required when NODE_ENV is production/);

    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        MONGODB_URI: 'postgres://invalid',
      })
    ).toThrow(/mongodb:\/\//);

    const production = {
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb://localhost/demo',
      DEMO_ACCESS_KEY: 'a-strong-demo-access-key-1234',
    };
    for (const origin of [undefined, '*', 'http://example.com', 'https://example.com/path']) {
      expect(() => parseEnv({ ...production, CLIENT_ORIGIN: origin })).toThrow(/CLIENT_ORIGIN/);
    }
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb://localhost/demo',
        CLIENT_ORIGIN: 'https://demo.example.com',
        DEMO_ACCESS_KEY: 'too-short',
      })
    ).toThrow(/DEMO_ACCESS_KEY/);
    expect(
      parseEnv({ ...production, CLIENT_ORIGIN: 'https://demo.example.com' }).allowedOrigins
    ).toEqual(['https://demo.example.com']);

    const valid = parseEnv({
      NODE_ENV: 'development',
      PORT: '5001',
      CLIENT_ORIGIN: 'http://localhost:5173, https://app.example.com',
    });
    expect(valid.allowedOrigins).toEqual(['http://localhost:5173', 'https://app.example.com']);
    expect(valid.PORT).toBe(5001);

    const defaulted = parseEnv({ NODE_ENV: 'development' });
    expect(defaulted.PORT).toBe(5001);
    expect(defaulted.PUBLIC_DEMO_MODE).toBe(false);

    // Explicit PUBLIC_DEMO_MODE=true permits passwordless production demo deployments.
    const publicDemoEnv = parseEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb://localhost/changelens_demo',
      CLIENT_ORIGIN: 'https://demo.example.com',
      PUBLIC_DEMO_MODE: 'true',
      DEMO_ACCESS_KEY: '',
    });
    expect(publicDemoEnv.PUBLIC_DEMO_MODE).toBe(true);
    expect(publicDemoEnv.DEMO_ACCESS_KEY).toBe('');

    // Explicit false or omitted PUBLIC_DEMO_MODE still requires DEMO_ACCESS_KEY in production.
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb://localhost/changelens_demo',
        CLIENT_ORIGIN: 'https://demo.example.com',
        PUBLIC_DEMO_MODE: 'false',
        DEMO_ACCESS_KEY: '',
      })
    ).toThrow(/DEMO_ACCESS_KEY/);
  });

  it('allows passwordless workspace access when PUBLIC_DEMO_MODE=true even if a key string is supplied', async () => {
    vi.spyOn(dbModule, 'getDatabaseStatus').mockReturnValue('connected');
    const app = createApp({
      environment: 'production',
      allowedOrigins: ['https://demo.example.com'],
      publicDemoMode: true,
      demoAccessKey: 'ignored-in-public-demo-mode',
    });

    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.publicDemoMode).toBe(true);
    expect(healthRes.body.data.accessProtected).toBe(false);

    // Middleware lets requests pass through to the route handler instead of returning 401.
    const missingRouteRes = await request(app).get('/api/does-not-exist');
    expect(missingRouteRes.status).toBe(404);
  });

  it('blocks direct API requests when DEMO_ACCESS_KEY is configured and keeps /api/health accessible', async () => {
    vi.spyOn(dbModule, 'getDatabaseStatus').mockReturnValue('connected');
    const demoKey = 'demo-secret-passkey-98765';
    const app = createApp({
      environment: 'production',
      allowedOrigins: ['https://demo.example.com'],
      demoAccessKey: demoKey,
    });

    // Health check stays reachable for Railway probes and reports accessProtected without exposing the key.
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.accessProtected).toBe(true);
    expect(JSON.stringify(healthRes.body)).not.toContain(demoKey);

    // Direct API request with no Origin and no key must be rejected.
    const noKeyRes = await request(app).get('/api/projects');
    expect(noKeyRes.status).toBe(401);
    expect(noKeyRes.body.error.code).toBe('DEMO_ACCESS_REQUIRED');

    // Wrong key must be rejected.
    const badKeyRes = await request(app)
      .get('/api/projects')
      .set('x-demo-access-key', 'wrong-key-value');
    expect(badKeyRes.status).toBe(401);
    expect(badKeyRes.body.error.code).toBe('DEMO_ACCESS_REQUIRED');

    // Valid x-demo-access-key passes auth middleware (hits route/DB layer; here unknown route confirms auth passed).
    const validHeaderRes = await request(app)
      .get('/api/nonexistent-protected-check')
      .set('x-demo-access-key', demoKey);
    expect(validHeaderRes.status).toBe(404);
    expect(validHeaderRes.body.error.code).toBe('ROUTE_NOT_FOUND');

    // Valid Authorization: Bearer <key> also passes auth middleware.
    const validBearerRes = await request(app)
      .get('/api/nonexistent-protected-check')
      .set('Authorization', `Bearer ${demoKey}`);
    expect(validBearerRes.status).toBe(404);
    expect(validBearerRes.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
