import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import * as dbModule from '../src/config/db.js';
import { parseEnv } from '../src/config/env.js';

describe('Health check API and error handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns healthy response structure when MongoDB is connected', async () => {
    vi.spyOn(dbModule, 'getDatabaseStatus').mockReturnValue('connected');
    const app = createApp({ environment: 'test' });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      application: 'ChangeLens',
      status: 'healthy',
      api: 'available',
      environment: 'test',
      database: 'connected',
    });
    expect(response.body.data).not.toHaveProperty('accessProtected');
    expect(response.body.data).not.toHaveProperty('publicDemoMode');
    expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
  });

  it('honestly reports degraded readiness when MongoDB is not configured', async () => {
    vi.spyOn(dbModule, 'getDatabaseStatus').mockReturnValue('not_configured');
    const app = createApp({ environment: 'development' });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('degraded');
    expect(response.body.data.api).toBe('available');
    expect(response.body.data.database).toBe('not_configured');
  });

  it('returns 503 in production when MongoDB is unavailable', async () => {
    vi.spyOn(dbModule, 'getDatabaseStatus').mockReturnValue('disconnected');
    const app = createApp({ environment: 'production' });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.data.status).toBe('degraded');
    expect(response.body.data.database).toBe('disconnected');
  });

  it('returns consistent 404 response for unknown routes', async () => {
    const app = createApp({ environment: 'test' });

    const response = await request(app).get('/api/nonexistent-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route not found: GET /api/nonexistent-route',
      },
    });
  });

  it('handles unexpected errors without leaking stack traces or secrets', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = createApp({
      environment: 'production',
      configureTestRoutes: (expressApp) => {
        expressApp.get('/api/_test/error', () => {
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
    consoleErrorSpy.mockRestore();
  });

  it('validates environment configuration requirements without requiring auth keys', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        PORT: '5001',
        MONGODB_URI: '',
        CLIENT_ORIGIN: 'https://demo.example.com',
      })
    ).toThrow(/MONGODB_URI is required when NODE_ENV is production/);

    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        MONGODB_URI: 'postgres://invalid',
      })
    ).toThrow(/mongodb:\/\//);

    for (const origin of [undefined, '*', 'http://example.com', 'https://example.com/path']) {
      expect(() =>
        parseEnv({
          NODE_ENV: 'production',
          MONGODB_URI: 'mongodb://localhost/demo',
          CLIENT_ORIGIN: origin,
        })
      ).toThrow(/CLIENT_ORIGIN/);
    }

    const validProduction = parseEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb://localhost/changelens_demo',
      CLIENT_ORIGIN: 'https://demo.example.com',
    });
    expect(validProduction.allowedOrigins).toEqual(['https://demo.example.com']);

    const validDev = parseEnv({
      NODE_ENV: 'development',
      PORT: '5001',
      CLIENT_ORIGIN: 'http://localhost:5173, https://app.example.com',
    });
    expect(validDev.allowedOrigins).toEqual(['http://localhost:5173', 'https://app.example.com']);
    expect(validDev.PORT).toBe(5001);

    const defaulted = parseEnv({ NODE_ENV: 'development' });
    expect(defaulted.PORT).toBe(5001);
  });

  it('allows CORS for configured origins and denies unconfigured origins', async () => {
    vi.spyOn(dbModule, 'getDatabaseStatus').mockReturnValue('connected');
    const app = createApp({
      environment: 'production',
      allowedOrigins: ['https://demo.example.com'],
    });

    const allowed = await request(app).get('/api/health').set('Origin', 'https://demo.example.com');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('https://demo.example.com');

    const denied = await request(app).get('/api/health').set('Origin', 'https://evil.example.com');
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('CORS_ORIGIN_DENIED');
  });
});
