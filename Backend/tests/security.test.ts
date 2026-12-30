import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { escapeCsvCell } from '../src/modules/reports/utils/reportExport';

describe('admin API access control', () => {
  const app = createApp();

  it.each([
    '/api/admin/dashboard/overview',
    '/api/admin/businesses',
    '/api/admin/plans',
    '/api/admin/subscriptions',
    '/api/admin/invoices',
    '/api/admin/payments',
    '/api/admin/payments/refunds',
    '/api/admin/reports/revenue',
    '/api/admin/settings/profile',
    '/api/v1/admin/notifications',
  ])('rejects anonymous requests to %s', async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(401);
  });

  it('rejects a forged bearer token', async () => {
    const res = await request(app).get('/api/admin/businesses').set('Authorization', 'Bearer nope');
    expect(res.status).toBe(401);
  });

  it('answers 403, not 500, to a disallowed origin', async () => {
    const res = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CORS_ORIGIN_DENIED');
  });

  it('answers 413 to an oversized body', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a'.repeat(1_100_000) });
    expect(res.status).toBe(413);
  });
});

describe('CSV export', () => {
  it('neutralises text that a spreadsheet would run as a formula', () => {
    expect(escapeCsvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('leaves ordinary text and negative numbers alone', () => {
    expect(escapeCsvCell('Acme Traders')).toBe('Acme Traders');
    expect(escapeCsvCell(-25.5)).toBe('-25.5');
    expect(escapeCsvCell('-25.50')).toBe('-25.50');
  });
});
