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
        PORT: '5000',
        MONGODB_URI: '',
      })
    ).toThrow(/MONGODB_URI is required when NODE_ENV is production/);

    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        MONGODB_URI: 'postgres://invalid',
      })
    ).toThrow(/mongodb:\/\//);

    const valid = parseEnv({
      NODE_ENV: 'development',
      PORT: '5000',
      CLIENT_ORIGIN: 'http://localhost:5173, https://app.example.com',
    });
    expect(valid.allowedOrigins).toEqual(['http://localhost:5173', 'https://app.example.com']);
  });
});
