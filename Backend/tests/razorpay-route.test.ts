/**
 * Linked-account onboarding with a mocked Razorpay client. Always runs on the
 * in-memory adapter; also on PostgreSQL when TEST_DATABASE_URL is set.
 */
import crypto from 'crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { createInMemoryDatabase, type AuthDatabase } from '../src/config/database';
import { createPostgresDatabase } from '../src/config/postgres-database';
import { createTokenService } from '../src/modules/auth/services/token.service';

const createAccount = vi.hoisted(() => vi.fn());

vi.mock('../src/config/razorpay', () => ({
  getRazorpayClient: () => ({ accounts: { create: createAccount } }),
}));

const BASE = '/api/business/razorpay/linked-account';

const body = {
  legalBusinessName: 'Acme Private Limited',
  contactName: 'Asha Shah',
  businessType: 'private_limited',
  category: 'services',
  subcategory: 'consulting',
  street1: '1 Ring Road',
  postalCode: '395007',
};

const url = process.env.TEST_DATABASE_URL;

describe.each(['memory', 'postgres'])('Razorpay linked account (%s)', (adapter) => {
  const skip = adapter === 'postgres' && !url;
  let db: AuthDatabase;
  let app: ReturnType<typeof createApp>;
  let close: () => Promise<void> = async () => {};

  beforeAll(async () => {
    if (skip) return;
    if (adapter === 'postgres') {
      const name = new URL(url!).pathname.slice(1);
      if (!/test|audit/i.test(name)) {
        throw new Error(`Refusing to run against "${name}": use a disposable test database.`);
      }
      const pg = createPostgresDatabase(url!);
      await pg.init();
      db = pg.db;
      close = pg.disconnect;
    } else {
      db = createInMemoryDatabase();
    }
    app = createApp({ database: db, postgresPool: null, razorpayOwnerOnboarding: true });
  });

  afterAll(async () => {
    await close();
  });

  beforeEach((context) => {
    if (skip) context.skip();
    createAccount.mockReset();
    createAccount.mockImplementation(async () => ({
      id: `acc_${crypto.randomBytes(7).toString('hex')}`,
      status: 'created',
    }));
  });

  async function newBusiness(overrides: Record<string, string> = {}) {
    const key = crypto.randomUUID();
    return db.business.create({
      data: {
        name: `Acme ${key}`,
        email: `${key}@example.com`,
        phone: '+91 98765 43210',
        businessType: 'OTHER',
        country: 'India',
        state: 'Gujarat',
        city: 'Surat',
        address: '1 Ring Road',
        ...overrides,
      },
    });
  }

  function bearer(businessId: string | null, accountType = 'BUSINESS', role = 'BUSINESS_OWNER') {
    const token = createTokenService(db).signAccessToken({
      sub: crypto.randomUUID(),
      email: 'owner@example.com',
      accountType: accountType as 'BUSINESS',
      role: role as 'BUSINESS_OWNER',
      businessId,
    });
    return `Bearer ${token}`;
  }

  const create = (businessId: string, payload: object = body) =>
    request(app).post(BASE).set('Authorization', bearer(businessId)).send(payload);

  const stored = (businessId: string) => db.business.findUnique({ where: { id: businessId } });

  it('creates an account, persists it and reports its status', async () => {
    const business = await newBusiness();
    expect(business.razorpayReferenceId).toBeNull();

    const res = await create(business.id);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ onboardingStatus: 'PENDING', accountStatus: 'created' });

    const sent = createAccount.mock.calls[0][0];
    expect(sent).toMatchObject({ type: 'route', phone: '919876543210' });
    expect(sent.profile.addresses.registered.country).toBe('IN');
    expect(sent.reference_id).toMatch(/^b_[0-9a-f]{18}$/);

    const row = await stored(business.id);
    expect(row.razorpayAccountId).toMatch(/^acc_/);
    expect(row.razorpayReferenceId).toBe(sent.reference_id);

    const status = await request(app)
      .get(`${BASE}/status`)
      .set('Authorization', bearer(business.id));
    expect(status.status).toBe(200);
    expect(status.body.data).toEqual({
      linkedAccountId: row.razorpayAccountId,
      accountStatus: 'created',
      onboardingStatus: 'PENDING',
      referenceId: sent.reference_id,
    });
  });

  it('saves the reference ID as part of the claim', async () => {
    const business = await newBusiness();
    createAccount.mockImplementation(async () => {
      const row = await stored(business.id);
      expect(row.razorpayOnboardingStatus).toBe('CREATING');
      expect(row.razorpayReferenceId).toMatch(/^b_/);
      return { id: `acc_${crypto.randomBytes(7).toString('hex')}`, status: 'created' };
    });
    expect((await create(business.id)).status).toBe(201);
  });

  it('calls Razorpay once for concurrent and repeated requests', async () => {
    const business = await newBusiness();
    const results = await Promise.all([create(business.id), create(business.id)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await create(business.id)).status).toBe(409);
    expect(createAccount).toHaveBeenCalledTimes(1);
  });

  it('never overwrites a saved account ID', async () => {
    const business = await newBusiness();
    await create(business.id);
    const before = await stored(business.id);

    await expect(
      db.business.updateRazorpayRoute({
        where: { id: business.id },
        data: {
          razorpayAccountId: null,
          razorpayAccountStatus: null,
          razorpayOnboardingStatus: 'REQUIRES_RECONCILIATION',
        },
      }),
    ).rejects.toThrow();
    expect((await stored(business.id)).razorpayAccountId).toBe(before.razorpayAccountId);
  });

  it.each([
    ['a network error', new TypeError('socket hang up')],
    ['a server error', { statusCode: 500, error: { description: 'Server error' } }],
    ['a rate limit', { statusCode: 429, error: { description: 'Too many requests' } }],
    [
      'an existing merchant email',
      { statusCode: 400, error: { description: 'Merchant email already exists for account - x' } },
    ],
  ])('requires reconciliation after %s and does not retry', async (_name, failure) => {
    const business = await newBusiness();
    createAccount.mockRejectedValue(failure);

    const res = await create(business.id);
    expect(res.status).toBe(502);
    expect(res.body.code).toBe('LINKED_ACCOUNT_UNCONFIRMED');

    const row = await stored(business.id);
    expect(row.razorpayOnboardingStatus).toBe('REQUIRES_RECONCILIATION');
    expect(res.body.message).toContain(row.razorpayReferenceId);

    expect((await create(business.id)).status).toBe(409);
    expect(createAccount).toHaveBeenCalledTimes(1);
  });

  it('lets the business correct its details after a definite rejection', async () => {
    const business = await newBusiness();
    createAccount.mockRejectedValueOnce({
      statusCode: 400,
      error: { description: 'Invalid business type: xyz' },
    });

    const res = await create(business.id);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('RAZORPAY_REJECTED');
    expect((await stored(business.id)).razorpayOnboardingStatus).toBe('NOT_STARTED');
    expect((await create(business.id)).status).toBe(201);
  });

  it('hides our own credential failures from the business', async () => {
    const business = await newBusiness();
    createAccount.mockRejectedValue({
      statusCode: 401,
      error: { description: 'Authentication failed' },
    });

    const res = await create(business.id);
    expect(res.status).toBe(502);
    expect(res.body.message).not.toContain('Authentication failed');
    expect((await stored(business.id)).razorpayOnboardingStatus).toBe('NOT_STARTED');
  });

  it.each([1, 2])('handles %i failed database write(s) after creation', async (failures) => {
    const business = await newBusiness();
    const original = db.business.updateRazorpayRoute;
    let remaining = failures;
    db.business.updateRazorpayRoute = async (args) => {
      if (remaining-- > 0) throw new Error('connection lost');
      return original(args);
    };

    const res = await create(business.id);
    db.business.updateRazorpayRoute = original;

    expect(createAccount).toHaveBeenCalledTimes(1);
    if (failures === 1) {
      expect(res.status).toBe(201);
      expect((await stored(business.id)).razorpayAccountId).toMatch(/^acc_/);
    } else {
      expect(res.body.code).toBe('LINKED_ACCOUNT_NOT_SAVED');
      expect((await stored(business.id)).razorpayOnboardingStatus).toBe('CREATING');
      expect((await create(business.id)).status).toBe(409);
      expect(createAccount).toHaveBeenCalledTimes(1);
    }
  });

  it('rejects invalid input and incomplete business details before claiming', async () => {
    const business = await newBusiness();
    expect((await create(business.id, {})).status).toBe(422);
    const badPin = await create(business.id, { ...body, postalCode: '12' });
    expect(badPin.status).toBe(422);
    expect(badPin.body.errors[0].field).toBe('postalCode');

    const badPhone = await newBusiness({ phone: '123' });
    expect((await create(badPhone.id)).status).toBe(422);
    expect((await stored(badPhone.id)).razorpayOnboardingStatus).toBe('NOT_STARTED');
    expect(createAccount).not.toHaveBeenCalled();
  });

  it('does not let owners create Linked Accounts in the normal app', async () => {
    const business = await newBusiness();
    const res = await request(createApp({ database: db, postgresPool: null }))
      .post(BASE)
      .set('Authorization', bearer(business.id))
      .send(body);
    expect(res.status).toBe(404);
    expect(createAccount).not.toHaveBeenCalled();
  });

  it('is also served under /api/v1', async () => {
    const business = await newBusiness();
    const res = await request(app)
      .get('/api/v1/business/razorpay/linked-account/status')
      .set('Authorization', bearer(business.id));
    expect(res.status).toBe(200);
  });

  it('allows only the authenticated business owner', async () => {
    const business = await newBusiness();
    expect((await request(app).post(BASE).send(body)).status).toBe(401);
    expect((await request(app).get(`${BASE}/status`)).status).toBe(401);

    for (const [accountType, role] of [
      ['CUSTOMER', 'CUSTOMER'],
      ['SUPER_ADMIN', 'SUPER_ADMIN'],
      ['BUSINESS', 'BUSINESS_MEMBER'],
    ]) {
      const res = await request(app)
        .post(BASE)
        .set('Authorization', bearer(business.id, accountType, role))
        .send(body);
      expect(res.status).toBe(403);
    }
    expect(createAccount).not.toHaveBeenCalled();
  });

  it('ignores a business ID sent by the client', async () => {
    const mine = await newBusiness();
    const other = await newBusiness();
    await create(mine.id, { ...body, businessId: other.id });
    expect((await stored(other.id)).razorpayAccountId).toBeNull();
    expect((await stored(mine.id)).razorpayAccountId).toMatch(/^acc_/);
  });
});
