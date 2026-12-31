import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { createInMemoryDatabase } from '../src/config/database';
import { createTokenService } from '../src/modules/auth/services/token.service';
import type { CustomerPortalService } from '../src/modules/customer-portal/customer-portal.service';

function makeFakeCustomerPortalService(): CustomerPortalService {
  return {
    getDashboard: vi.fn(async () => ({
      stats: {
        totalSpent: 1500,
        currency: 'INR',
        activeSubscriptions: 1,
        activeTrials: 0,
        totalPayments: 1,
        successfulPayments: 1,
        totalInvoices: 1,
        pendingInvoices: 0,
      },
      recentPayments: [],
      activeSubscriptions: [],
      recentInvoices: [],
    })),
    listPayments: vi.fn(async () => ({ items: [], total: 0, page: 1, limit: 10 })),
    listSubscriptions: vi.fn(async () => []),
    listInvoices: vi.fn(async () => ({ items: [], total: 0, page: 1, limit: 10 })),
    getSettings: vi.fn(async (userId: string) => ({
      id: userId,
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      phoneNumber: '+91 98765 43210',
      country: 'India',
      pincode: '400001',
      isEmailVerified: true,
      authProvider: 'LOCAL',
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      linkedBusinesses: [],
    })),
    updateSettings: vi.fn(async (userId: string, input) => ({
      id: userId,
      fullName: input.fullName,
      email: 'alice@example.com',
      phoneNumber: input.phoneNumber,
      country: input.country || null,
      pincode: input.pincode || null,
      isEmailVerified: true,
      authProvider: 'LOCAL',
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      linkedBusinesses: [],
    })),
    changePassword: vi.fn(async () => undefined),
  };
}

describe('Customer Portal API access control', () => {
  const db = createInMemoryDatabase();
  const tokenService = createTokenService(db);
  const service = makeFakeCustomerPortalService();
  const app = createApp({ database: db, customerPortalService: service });

  const makeToken = (
    userId: string,
    accountType: 'CUSTOMER' | 'BUSINESS' | 'SUPER_ADMIN',
    role: 'CUSTOMER' | 'BUSINESS_OWNER' | 'SUPER_ADMIN',
    businessId: string | null = null,
  ) =>
    `Bearer ${tokenService.signAccessToken({
      sub: userId,
      email: `${accountType.toLowerCase()}@example.com`,
      accountType,
      role,
      businessId,
    })}`;

  const customerAuth = makeToken('cust-1', 'CUSTOMER', 'CUSTOMER', null);
  const businessAuth = makeToken('biz-1', 'BUSINESS', 'BUSINESS_OWNER', 'business-1');
  const adminAuth = makeToken('admin-1', 'SUPER_ADMIN', 'SUPER_ADMIN', null);

  it.each([
    '/api/v1/customer/dashboard',
    '/api/v1/customer/payments',
    '/api/v1/customer/subscriptions',
    '/api/v1/customer/invoices',
    '/api/v1/customer/settings',
    '/api/customer/dashboard',
  ])('rejects unauthenticated access to %s with 401', async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(401);
  });

  it.each([
    ['BUSINESS', businessAuth],
    ['SUPER_ADMIN', adminAuth],
  ])('rejects %s accounts from customer portal endpoints with 403', async (_label, auth) => {
    const res = await request(app).get('/api/v1/customer/dashboard').set('Authorization', auth);
    expect(res.status).toBe(403);
  });

  it('rejects CUSTOMER accounts from admin and business dashboards with 403', async () => {
    const adminRes = await request(app)
      .get('/api/v1/admin/dashboard/overview')
      .set('Authorization', customerAuth);
    expect(adminRes.status).toBe(403);

    const bizRes = await request(app)
      .get('/api/v1/business/dashboard/overview')
      .set('Authorization', customerAuth);
    expect(bizRes.status).toBe(403);
  });

  it('allows CUSTOMER accounts to access all five portal sections', async () => {
    const dash = await request(app).get('/api/v1/customer/dashboard').set('Authorization', customerAuth);
    expect(dash.status).toBe(200);
    expect(dash.body.data.stats.activeSubscriptions).toBe(1);

    const payments = await request(app).get('/api/v1/customer/payments').set('Authorization', customerAuth);
    expect(payments.status).toBe(200);

    const subs = await request(app).get('/api/v1/customer/subscriptions').set('Authorization', customerAuth);
    expect(subs.status).toBe(200);

    const invoices = await request(app).get('/api/v1/customer/invoices').set('Authorization', customerAuth);
    expect(invoices.status).toBe(200);

    const settings = await request(app).get('/api/v1/customer/settings').set('Authorization', customerAuth);
    expect(settings.status).toBe(200);
    expect(settings.body.data.email).toBe('alice@example.com');
  });

  it('updates customer profile settings and validates bad input', async () => {
    const bad = await request(app)
      .patch('/api/v1/customer/settings')
      .set('Authorization', customerAuth)
      .send({ fullName: 'A', phoneNumber: 'invalid' });
    expect(bad.status).toBe(422);

    const ok = await request(app)
      .patch('/api/v1/customer/settings')
      .set('Authorization', customerAuth)
      .send({
        fullName: 'Alice Updated',
        phoneNumber: '+91 98765 43210',
        country: 'India',
        pincode: '400001',
      });
    expect(ok.status).toBe(200);
    expect(ok.body.data.fullName).toBe('Alice Updated');
  });
});
