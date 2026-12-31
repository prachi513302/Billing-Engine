/**
 * Razorpay checkout against a real, disposable PostgreSQL database with a fake
 * Razorpay client. Set TEST_DATABASE_URL (name must contain "test" or "audit");
 * skipped otherwise. Signatures are checked for real with test secrets.
 */
import crypto from 'crypto';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
  process.env.RAZORPAY_KEY_ID = 'rzp_test_unit';
  process.env.RAZORPAY_KEY_SECRET = 'unit_secret';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'unit_webhook_secret';
  process.env.RAZORPAY_ROUTE_ENABLED = 'true';
  process.env.RAZORPAY_KEY_ID_BUSINESS_ADMIN = 'rzp_test_customer';
  process.env.RAZORPAY_KEY_SECRET_BUSINESS_ADMIN = 'customer_secret';
  process.env.RAZORPAY_WEBHOOK_SECRET_BUSINESS_ADMIN = 'customer_webhook_secret';
  return {
    customer: { orders: { create: vi.fn(), fetchPayments: vi.fn() }, payments: { fetch: vi.fn() } },
    orders: { create: vi.fn(), fetchPayments: vi.fn(), fetchTransferOrder: vi.fn() },
    payments: { fetch: vi.fn() },
    accounts: { fetch: vi.fn() },
  };
});

vi.mock('../src/config/razorpay', () => ({
  getRazorpayClient: () => fake,
  getCustomerRazorpayClient: () => fake.customer,
}));

import { createApp } from '../src/app';
import type { AuthDatabase } from '../src/config/database';
import { createPostgresDatabase } from '../src/config/postgres-database';
import { env } from '../src/config/env';
import { createTokenService } from '../src/modules/auth/services/token.service';

const url = process.env.TEST_DATABASE_URL;

const rid = (prefix: string) => `${prefix}_${crypto.randomBytes(7).toString('hex')}`;
const sign = (value: string, secret: string) =>
  crypto.createHmac('sha256', secret).update(value).digest('hex');

describe.skipIf(!url)('Razorpay checkout (PostgreSQL)', () => {
  let db: AuthDatabase;
  let pool: Pool;
  let app: ReturnType<typeof createApp>;
  let close: () => Promise<void>;
  /** What the fake Razorpay knows about each order. */
  const orders = new Map<string, { amount: number; transfers?: Array<Record<string, unknown>> }>();
  const payments = new Map<string, Record<string, unknown>>();

  beforeAll(async () => {
    const name = new URL(url!).pathname.slice(1);
    if (!/test|audit/i.test(name)) {
      throw new Error(`Refusing to run against "${name}": use a disposable test database.`);
    }
    const pg = createPostgresDatabase(url!);
    await pg.init();
    ({ db, pool, disconnect: close } = pg);
    app = createApp({ database: db, postgresPool: pool });
  });

  afterAll(async () => {
    await close?.();
  });

  beforeEach(() => {
    orders.clear();
    payments.clear();
    fake.orders.create.mockReset().mockImplementation(async (body) => {
      const id = rid('order');
      const transfers = body.transfers?.map((t: Record<string, unknown>) => ({
        ...t,
        id: rid('trf'),
        recipient: t.account,
        status: 'created',
      }));
      orders.set(id, { amount: body.amount, transfers });
      return { id, ...body, transfers };
    });
    fake.orders.fetchPayments.mockReset().mockImplementation(async (orderId) => ({
      items: [...payments.values()].filter((p) => p.order_id === orderId),
    }));
    fake.orders.fetchTransferOrder.mockReset().mockImplementation(async (orderId) => ({
      id: orderId,
      transfers: { items: orders.get(orderId)?.transfers ?? [] },
    }));
    fake.payments.fetch.mockReset().mockImplementation(async (id) => payments.get(id));
    fake.accounts.fetch.mockReset().mockImplementation(async (id) => ({ id, status: 'created' }));
    fake.customer.orders.create.mockReset().mockImplementation(async (body) => {
      const id = rid('order');
      orders.set(id, { amount: body.amount });
      return { id, ...body };
    });
    fake.customer.orders.fetchPayments.mockReset().mockImplementation(async (orderId) => ({
      items: [...payments.values()].filter((p) => p.order_id === orderId),
    }));
    fake.customer.payments.fetch.mockReset().mockImplementation(async (id) => payments.get(id));
  });

  // ---------------------------------------------------------------- helpers

  function pay(orderId: string, overrides: Record<string, unknown> = {}) {
    const id = rid('pay');
    payments.set(id, {
      id,
      order_id: orderId,
      amount: orders.get(orderId)!.amount,
      currency: 'INR',
      status: 'captured',
      ...overrides,
    });
    return id;
  }

  const proof = (orderId: string, paymentId: string) => ({
    razorpayOrderId: orderId,
    razorpayPaymentId: paymentId,
    razorpaySignature: sign(`${orderId}|${paymentId}`, 'unit_secret'),
  });

  function bearer(userId: string, accountType: string, role: string, businessId: string | null) {
    const token = createTokenService(db).signAccessToken({
      sub: userId,
      email: 'someone@example.com',
      accountType: accountType as 'BUSINESS',
      role: role as 'BUSINESS_OWNER',
      businessId,
    });
    return `Bearer ${token}`;
  }

  async function newUser(accountType: 'BUSINESS' | 'CUSTOMER' | 'SUPER_ADMIN') {
    return db.user.create({
      data: {
        fullName: 'Test Person',
        email: `${crypto.randomUUID()}@example.com`,
        phoneNumber: '9000090000',
        passwordHash: 'x',
        accountType,
        role: accountType === 'BUSINESS' ? 'BUSINESS_OWNER' : accountType,
      },
    });
  }

  async function newBusiness() {
    const key = crypto.randomUUID();
    const business = await db.business.create({
      data: {
        name: `Shop ${key}`,
        email: `${key}@example.com`,
        phone: '9876543210',
        businessType: 'OTHER',
        country: 'India',
        state: 'Gujarat',
        city: 'Surat',
        address: '1 Ring Road',
      },
    });
    const user = await newUser('BUSINESS');
    return { ...business, userId: user.id, auth: bearer(user.id, 'BUSINESS', 'BUSINESS_OWNER', business.id) };
  }

  async function newPlan(monthly: number, trialDays = 0) {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO plans (id, name, price, monthly_price, annual_price, trial_days)
       VALUES ($1, $2, $3, $3, $4, $5)`,
      [id, `plan-${id}`, monthly, monthly * 10, trialDays],
    );
    return id;
  }

  const rows = async (sql: string, params: unknown[]) => (await pool.query(sql, params)).rows;

  // ------------------------------------------------------ Business -> Admin

  describe('business subscription', () => {
    type Business = Awaited<ReturnType<typeof newBusiness>>;
    const order = (business: Business, planId: string, extra: object = {}) =>
      request(app)
        .post('/api/v1/business/checkout/orders')
        .set('Authorization', business.auth)
        .send({ planId, billingCycle: 'MONTHLY', ...extra });
    const verify = (business: Business, body: object) =>
      request(app)
        .post('/api/v1/business/checkout/verify')
        .set('Authorization', business.auth)
        .send(body);
    const subs = (businessId: string) =>
      rows('SELECT * FROM subscriptions WHERE business_id = $1', [businessId]);

    async function buy(business: Business, planId: string) {
      const orderId = (await order(business, planId)).body.data.orderId as string;
      return verify(business, proof(orderId, pay(orderId)));
    }

    it('takes the amount from the database, not the browser', async () => {
      const business = await newBusiness();
      const planId = await newPlan(499);

      const res = await order(business, planId, { amount: 1, currency: 'USD' });
      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({ amount: 49900, currency: 'INR', keyId: 'rzp_test_unit' });
      expect(fake.orders.create.mock.calls[0][0]).toMatchObject({ amount: 49900, currency: 'INR' });
      expect(fake.orders.create.mock.calls[0][0].transfers).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('unit_secret');
      expect(await subs(business.id)).toHaveLength(0);

      // Asking again reuses the unpaid order.
      expect((await order(business, planId)).body.data.orderId).toBe(res.body.data.orderId);
      expect(fake.orders.create).toHaveBeenCalledTimes(1);
    });

    it('activates only after a valid, captured payment for the right amount', async () => {
      const business = await newBusiness();
      const orderId = (await order(business, await newPlan(499))).body.data.orderId;

      const good = pay(orderId);
      const forged = await verify(business, { ...proof(orderId, good), razorpaySignature: 'f'.repeat(64) });
      expect(forged.body.code).toBe('INVALID_PAYMENT_SIGNATURE');

      const authorized = await verify(business, proof(orderId, pay(orderId, { status: 'authorized' })));
      expect(authorized.body.code).toBe('PAYMENT_NOT_CAPTURED');

      const cheap = await verify(business, proof(orderId, pay(orderId, { amount: 100 })));
      expect(cheap.body.code).toBe('PAYMENT_MISMATCH');
      expect(await subs(business.id)).toHaveLength(0);

      const res = await verify(business, proof(orderId, good));
      expect(res.body.data).toMatchObject({ status: 'SUCCESS', subscriptionActive: true });
      expect((await subs(business.id))[0].status).toBe('ACTIVE');
    });

    it('activates once when the same payment is verified twice at the same time', async () => {
      const business = await newBusiness();
      const orderId = (await order(business, await newPlan(499))).body.data.orderId;
      const body = proof(orderId, pay(orderId));

      const results = await Promise.all([verify(business, body), verify(business, body)]);
      expect(results.map((r) => r.status)).toEqual([200, 200]);
      expect((await verify(business, body)).status).toBe(200);
      expect(await subs(business.id)).toHaveLength(1);
    });

    it('renews the same plan by extending the period', async () => {
      const business = await newBusiness();
      const planId = await newPlan(499);
      await buy(business, planId);
      const [first] = await subs(business.id);

      expect((await buy(business, planId)).status).toBe(200);
      const after = await subs(business.id);
      expect(after).toHaveLength(1);
      expect(after[0].end_date.getTime()).toBeGreaterThan(first.end_date.getTime());
      const history = await rows(
        `SELECT 1 FROM subscription_history WHERE subscription_id = $1 AND event_type = 'RENEWED'`,
        [first.id],
      );
      expect(history).toHaveLength(1);
    });

    it('refuses a different plan while one is active', async () => {
      const business = await newBusiness();
      await buy(business, await newPlan(499));
      const res = await order(business, await newPlan(999));
      expect(res.body.code).toBe('PLAN_CHANGE_NOT_ALLOWED');
    });

    it('asks a new business to pay even when the plan has trial days', async () => {
      const business = await newBusiness();
      const res = await order(business, await newPlan(499, 14));
      expect(res.body.data).toMatchObject({ activated: false, amount: 49900 });
      expect(await subs(business.id)).toHaveLength(0);
    });

    it('starts free plans without Razorpay', async () => {
      const business = await newBusiness();
      const res = await order(business, await newPlan(0));
      expect(res.body.data.activated).toBe(true);
      expect((await subs(business.id))[0].status).toBe('ACTIVE');
      expect(fake.orders.create).not.toHaveBeenCalled();
    });

    it("hides one business's order from another", async () => {
      const owner = await newBusiness();
      const other = await newBusiness();
      const orderId = (await order(owner, await newPlan(499))).body.data.orderId;

      expect((await verify(other, proof(orderId, pay(orderId)))).status).toBe(404);
      const status = await request(app)
        .get(`/api/v1/business/checkout/orders/${orderId}`)
        .set('Authorization', other.auth);
      expect(status.status).toBe(404);
      expect(await subs(owner.id)).toHaveLength(0);
    });

    it('activates, not charges again, when the paid order was never confirmed', async () => {
      const business = await newBusiness();
      const planId = await newPlan(499);
      pay((await order(business, planId)).body.data.orderId);

      const again = await order(business, planId);
      expect(again.body.data).toEqual({ activated: true, reason: 'PAID' });
      expect(fake.orders.create).toHaveBeenCalledTimes(1);
      expect(await subs(business.id)).toHaveLength(1);
    });

    it('recovers a payment whose browser callback was lost, and records failures', async () => {
      const business = await newBusiness();
      const planId = await newPlan(499);
      const orderId = (await order(business, planId)).body.data.orderId;
      const check = () =>
        request(app)
          .get(`/api/v1/business/checkout/orders/${orderId}`)
          .set('Authorization', business.auth);

      pay(orderId, { status: 'failed', error_description: 'Card declined' });
      expect((await check()).body.data.status).toBe('FAILED');

      pay(orderId);
      expect((await check()).body.data).toMatchObject({ status: 'SUCCESS', subscriptionActive: true });
    });
  });

  // ------------------------------------------------------ Customer -> Business

  async function newOffering(businessId: string, price: number | null = 750, type = 'ONE_TIME', name = 'Gym pass') {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO business_offerings
         (id, business_id, offering_type, name, price, access_type, trial_duration_days)
       VALUES ($1, $2, $3, $7, $4, $5, $6)`,
      [id, businessId, type, price, type === 'ONE_TIME' ? 'LIFETIME' : null, type === 'FREE_TRIAL' ? 14 : null, name],
    );
    return id;
  }

  async function newStore({ account = true, enabled = true } = {}) {
    const business = await newBusiness();
    const accountId = account ? rid('acc') : null;
    await pool.query(
      'UPDATE businesses SET razorpay_account_id = $2, razorpay_route_enabled = $3 WHERE id = $1',
      [business.id, accountId, enabled],
    );
    return { ...business, accountId, offeringId: await newOffering(business.id) };
  }

  async function newCustomer() {
    const user = await newUser('CUSTOMER');
    return { id: user.id, auth: bearer(user.id, 'CUSTOMER', 'CUSTOMER', null) };
  }

  type Store = Awaited<ReturnType<typeof newStore>>;
  type Customer = Awaited<ReturnType<typeof newCustomer>>;

  const storeUrl = (store: { slug: string }, path: string) => `/api/v1/store/${store.slug}/checkout${path}`;
  const startPurchase = (store: Store, customer: Customer, extra: object = {}) =>
    request(app)
      .post(storeUrl(store, '/orders'))
      .set('Authorization', customer.auth)
      .send({ offeringId: store.offeringId, ...extra });
  const confirm = (store: Store, customer: Customer, body: object) =>
    request(app).post(storeUrl(store, '/verify')).set('Authorization', customer.auth).send(body);
  const purchases = (businessId: string) =>
    rows('SELECT * FROM customer_purchases WHERE business_id = $1', [businessId]);

  function webhook(body: object, eventId: string = rid('evt'), secret = 'unit_webhook_secret') {
    const raw = JSON.stringify(body);
    return request(app)
      .post('/api/v1/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', sign(raw, secret))
      .set('x-razorpay-event-id', eventId)
      .send(raw);
  }
  const paymentEvent = (event: string, paymentId: string) => ({
    event,
    payload: { payment: { entity: payments.get(paymentId) } },
  });
  function transferEvent(orderId: string, status: 'processed' | 'failed') {
    const transfer = orders.get(orderId)!.transfers![0];
    return {
      event: `transfer.${status}`,
      payload: { transfer: { entity: { ...transfer, source: orderId, status } } },
    };
  }

  async function paidPurchase() {
    const store = await newStore();
    const customer = await newCustomer();
    const orderId = (await startPurchase(store, customer)).body.data.orderId as string;
    const paymentId = pay(orderId);
    const res = await confirm(store, customer, proof(orderId, paymentId));
    return { store, customer, orderId, paymentId, res };
  }

  const setPlatformRoute = (on: boolean) => {
    (env as { RAZORPAY_ROUTE_ENABLED: boolean }).RAZORPAY_ROUTE_ENABLED = on;
  };

  describe('customer purchase through Route', () => {
    it('creates a Route order for the database price and the right account', async () => {
      const store = await newStore();
      const res = await startPurchase(store, await newCustomer(), { amount: 1, account: 'acc_attacker' });

      expect(res.status).toBe(201);
      expect(res.body.data.amount).toBe(75000);
      expect(fake.orders.create.mock.calls[0][0].transfers).toEqual([
        { account: store.accountId, amount: 75000, currency: 'INR' },
      ]);
      const [row] = await purchases(store.id);
      expect(row).toMatchObject({ status: 'PENDING', settlement_status: 'NOT_STARTED' });
      expect(row.razorpay_transfer_id).toMatch(/^trf_/);
    });

    it.each([
      ['there is no Linked Account', () => {}, { account: false }],
      ['the admin has not enabled Route', () => {}, { enabled: false }],
      ['the account is suspended', () => fake.accounts.fetch.mockResolvedValue({ status: 'suspended' }), {}],
      ['Razorpay answers 403', () => fake.accounts.fetch.mockRejectedValue({ statusCode: 403 }), {}],
    ])('blocks checkout when %s', async (_name, arrange, setup) => {
      const store = await newStore(setup);
      arrange();
      try {
        const res = await startPurchase(store, await newCustomer());
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('CHECKOUT_UNAVAILABLE');
        const availability = await request(app).get(storeUrl(store, '/availability'));
        expect(availability.body.data.available).toBe(false);
        expect(fake.orders.create).not.toHaveBeenCalled();
        expect(await purchases(store.id)).toHaveLength(0);
      } finally {
        setPlatformRoute(true);
      }
    });

    it('never falls back to a plain order when Razorpay rejects the transfer', async () => {
      const store = await newStore();
      fake.orders.create.mockRejectedValue({ statusCode: 400, error: { description: 'Transfer rejected' } });

      const res = await startPurchase(store, await newCustomer());
      expect(res.status).toBe(502);
      expect(res.body.code).toBe('CHECKOUT_UNAVAILABLE');
      expect(fake.orders.create).toHaveBeenCalledTimes(1);
      expect(fake.orders.create.mock.calls[0][0].transfers).toHaveLength(1);
      expect(await purchases(store.id)).toHaveLength(0);
    });

    it('keeps settlement pending until the transfer is processed', async () => {
      const { store, orderId, res } = await paidPurchase();
      expect(res.body.data).toMatchObject({ paymentStatus: 'SUCCESS', settlementStatus: 'PENDING' });

      await webhook(transferEvent(orderId, 'processed')).expect(200);
      expect((await purchases(store.id))[0].settlement_status).toBe('TRANSFERRED');

      // A late failure event must not undo a confirmed transfer.
      await webhook(transferEvent(orderId, 'failed')).expect(200);
      expect((await purchases(store.id))[0].settlement_status).toBe('TRANSFERRED');
    });

    it('records a failed transfer without calling it settled', async () => {
      const { store, orderId } = await paidPurchase();
      await webhook(transferEvent(orderId, 'failed')).expect(200);
      expect((await purchases(store.id))[0]).toMatchObject({ status: 'SUCCESS', settlement_status: 'FAILED' });
    });

    it('rejects a bad signature, an uncaptured payment and a second purchase', async () => {
      const store = await newStore();
      const customer = await newCustomer();
      const orderId = (await startPurchase(store, customer)).body.data.orderId;

      const good = pay(orderId);
      const forged = await confirm(store, customer, { ...proof(orderId, good), razorpaySignature: 'abc' });
      expect(forged.body.code).toBe('INVALID_PAYMENT_SIGNATURE');
      const early = await confirm(store, customer, proof(orderId, pay(orderId, { status: 'authorized' })));
      expect(early.body.code).toBe('PAYMENT_NOT_CAPTURED');
      expect((await purchases(store.id))[0].status).toBe('PENDING');

      await confirm(store, customer, proof(orderId, good)).expect(200);
      await confirm(store, customer, proof(orderId, good)).expect(200);
      expect((await startPurchase(store, customer)).body.code).toBe('ALREADY_PURCHASED');
      expect(await purchases(store.id)).toHaveLength(1);
    });

    it('creates one order for simultaneous Pay clicks', async () => {
      const store = await newStore();
      const customer = await newCustomer();
      const [a, b] = await Promise.all([startPurchase(store, customer), startPurchase(store, customer)]);
      expect(a.body.data.orderId).toBe(b.body.data.orderId);
      expect(fake.orders.create).toHaveBeenCalledTimes(1);
    });

    it('isolates customers and businesses', async () => {
      const { store, orderId, paymentId } = await paidPurchase();
      const stranger = await newCustomer();
      expect((await confirm(store, stranger, proof(orderId, paymentId))).status).toBe(404);
      const history = await request(app).get(storeUrl(store, '/purchases')).set('Authorization', stranger.auth);
      expect(history.body.data).toEqual([]);

      const list = (auth: string) => request(app).get('/api/v1/business/customers').set('Authorization', auth);
      expect((await list(store.auth)).body.data.total).toBe(1);
      expect((await list((await newBusiness()).auth)).body.data.total).toBe(0);
      expect((await list(stranger.auth)).status).toBe(403);
    });

    it('takes no payment for a free trial offering', async () => {
      const store = await newStore();
      const trial = { ...store, offeringId: await newOffering(store.id, null, 'FREE_TRIAL') };
      const res = await startPurchase(trial, await newCustomer());
      expect(res.body.code).toBe('FREE_TRIAL_NO_PAYMENT');
      expect(fake.orders.create).not.toHaveBeenCalled();
    });
  });

  describe('customer purchase with Route off', () => {
    beforeEach(() => setPlatformRoute(false));
    afterEach(() => setPlatformRoute(true));

    const directProof = (orderId: string, paymentId: string) => ({
      ...proof(orderId, paymentId),
      razorpaySignature: sign(`${orderId}|${paymentId}`, 'customer_secret'),
    });
    const plainStore = () => newStore({ account: false, enabled: false });

    async function start() {
      const store = await plainStore();
      const customer = await newCustomer();
      const res = await startPurchase(store, customer);
      return { store, customer, res, orderId: res.body.data.orderId as string };
    }

    it('creates a plain order on the customer payments account', async () => {
      const { store, res } = await start();

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({ amount: 75000, keyId: 'rzp_test_customer' });
      expect(fake.customer.orders.create.mock.calls[0][0].transfers).toBeUndefined();
      expect(fake.orders.create).not.toHaveBeenCalled();
      expect(JSON.stringify(res.body)).not.toContain('customer_secret');
      const [row] = await purchases(store.id);
      expect(row).toMatchObject({ linked_account_id: null, razorpay_key_id: 'rzp_test_customer' });
    });

    it('accepts only the customer account signature and shows the business its buyer', async () => {
      const { store, customer, orderId } = await start();
      const paymentId = pay(orderId);

      const wrong = await confirm(store, customer, proof(orderId, paymentId));
      expect(wrong.body.code).toBe('INVALID_PAYMENT_SIGNATURE');
      const res = await confirm(store, customer, directProof(orderId, paymentId));
      expect(res.body.data).toMatchObject({
        paymentStatus: 'SUCCESS',
        settlementStatus: 'NOT_STARTED',
        direct: true,
      });

      const list = await request(app).get('/api/v1/business/customers').set('Authorization', store.auth);
      expect(list.body.data.items).toEqual([
        expect.objectContaining({ customerName: 'Test Person', offeringName: 'Gym pass', direct: true }),
      ]);
    });

    it('takes customer webhooks for purchases but never for plan payments', async () => {
      const { store, orderId } = await start();
      const send = (event: object) => webhook(event, rid('evt'), 'customer_webhook_secret');

      await send(paymentEvent('payment.captured', pay(orderId))).expect(200);
      expect((await purchases(store.id))[0].status).toBe('SUCCESS');

      const business = await newBusiness();
      const planOrder = await request(app)
        .post('/api/v1/business/checkout/orders')
        .set('Authorization', business.auth)
        .send({ planId: await newPlan(499), billingCycle: 'MONTHLY' });
      await send(paymentEvent('payment.captured', pay(planOrder.body.data.orderId))).expect(200);
      expect(await rows('SELECT * FROM subscriptions WHERE business_id = $1', [business.id])).toEqual([]);
    });
  });

  describe('company directory', () => {
    async function markPaid(businessId: string) {
      await pool.query(
        `INSERT INTO payments (id, transaction_id, business_id, plan_name, amount, status)
         VALUES ($1, $2, $3, 'Pro', 499, 'SUCCESS')`,
        [crypto.randomUUID(), rid('txn'), businessId],
      );
    }

    it('lists only companies that bought billing and are available, with public fields', async () => {
      const shown = await newStore();
      await markPaid(shown.id);
      const unpaid = await newStore();
      const subscribed = await newBusiness();
      await pool.query(
        `INSERT INTO subscriptions (id, business_id, plan_id, status) VALUES ($1, $2, $3, 'ACTIVE')`,
        [crypto.randomUUID(), subscribed.id, await newPlan(499)],
      );
      await newOffering(shown.id, null, 'FREE_TRIAL', 'Trial pass');
      await newOffering(shown.id, 0.5, 'ONE_TIME', 'Token pass');
      const hidden = await newStore();
      await markPaid(hidden.id);
      await pool.query('UPDATE businesses SET is_public_website_enabled = FALSE WHERE id = $1', [hidden.id]);
      const suspended = await newStore();
      await markPaid(suspended.id);
      await pool.query(`UPDATE businesses SET status = 'SUSPENDED' WHERE id = $1`, [suspended.id]);

      const res = await request(app).get('/api/v1/companies').expect(200);
      const find = (slug: string) => res.body.data.find((c: { slug: string }) => c.slug === slug);

      expect(find(hidden.slug)).toBeUndefined();
      expect(find(suspended.slug)).toBeUndefined();
      expect(find(unpaid.slug)).toBeUndefined();
      expect(find(subscribed.slug).plans).toEqual([]);
      expect(Object.keys(find(shown.slug)).sort()).toEqual(['city', 'logoUrl', 'name', 'plans', 'slug', 'tagline']);
      expect(find(shown.slug).plans).toEqual([
        expect.objectContaining({ id: shown.offeringId, price: 750, type: 'ONE_TIME' }),
        expect.objectContaining({ type: 'FREE_TRIAL', price: null }),
      ]);
    });
  });

  describe('template plans', () => {
    it('gives a new business its own copy of the active template plans', async () => {
      const template = await newBusiness();
      await newOffering(template.id);
      await newOffering(template.id, null, 'FREE_TRIAL', 'Trial pass');
      await pool.query('UPDATE businesses SET is_plan_template = TRUE WHERE id = $1', [template.id]);

      try {
        const created = await newBusiness();
        const copied = await rows(
          'SELECT name FROM business_offerings WHERE business_id = $1 ORDER BY name',
          [created.id],
        );
        expect(copied).toEqual([{ name: 'Gym pass' }, { name: 'Trial pass' }]);
      } finally {
        await pool.query('UPDATE businesses SET is_plan_template = FALSE WHERE id = $1', [template.id]);
      }
    });
  });

  describe('company dashboard', () => {
    it('shows what customers paid the company, not what the company paid the platform', async () => {
      const { store } = await paidPurchase();
      await pool.query(
        `INSERT INTO payments (id, transaction_id, business_id, plan_name, amount, status)
         VALUES ($1, $2, $3, 'Platform plan', 499, 'SUCCESS')`,
        [crypto.randomUUID(), rid('txn'), store.id],
      );
      const get = async (path: string) =>
        (await request(app).get(`/api/v1/business/dashboard/${path}`).set('Authorization', store.auth).expect(200))
          .body.data;

      expect(await get('overview')).toMatchObject({ totalRevenue: 750, totalCustomers: 1 });
      expect((await get('analytics?period=7days')).totalRevenueInPeriod).toBe(750);
      const activity = await get('recent-activity');
      expect(activity.recentPayments).toEqual([
        expect.objectContaining({ planName: 'Gym pass · Test Person', amount: 750, status: 'SUCCESS' }),
      ]);
      expect(activity.recentCustomerActivity.map((a: { activityType: string }) => a.activityType).sort())
        .toEqual(['CUSTOMER_JOINED', 'PURCHASE']);
    });
  });

  describe('webhooks', () => {
    it('rejects a wrong signature', async () => {
      const res = await webhook({ event: 'payment.captured' }, rid('evt'), 'wrong');
      expect(res.body.code).toBe('INVALID_WEBHOOK_SIGNATURE');
    });

    it('fulfils once however often an event is delivered', async () => {
      const store = await newStore();
      const customer = await newCustomer();
      const orderId = (await startPurchase(store, customer)).body.data.orderId;
      const event = paymentEvent('payment.captured', pay(orderId));
      const id = rid('evt');

      await webhook(event, id).expect(200);
      await webhook(event, id).expect(200);
      expect(await purchases(store.id)).toHaveLength(1);
      const [stored] = await rows('SELECT * FROM razorpay_webhook_events WHERE event_id = $1', [id]);
      expect(stored).toMatchObject({ status: 'PROCESSED', attempts: 1 });
    });

    it('processes a failed event again when Razorpay redelivers it', async () => {
      const business = await newBusiness();
      const planId = await newPlan(499);
      const orderId = (
        await request(app)
          .post('/api/v1/business/checkout/orders')
          .set('Authorization', business.auth)
          .send({ planId, billingCycle: 'MONTHLY' })
      ).body.data.orderId;
      const event = paymentEvent('payment.captured', pay(orderId));
      const id = rid('evt');
      const status = async () =>
        (await rows('SELECT status FROM razorpay_webhook_events WHERE event_id = $1', [id]))[0].status;

      await pool.query(`UPDATE plans SET status = 'INACTIVE' WHERE id = $1`, [planId]);
      expect((await webhook(event, id)).status).toBeGreaterThanOrEqual(400);
      expect(await status()).toBe('FAILED');

      await pool.query(`UPDATE plans SET status = 'ACTIVE' WHERE id = $1`, [planId]);
      await webhook(event, id).expect(200);
      expect(await status()).toBe('PROCESSED');
      const subs = await rows('SELECT status FROM subscriptions WHERE business_id = $1', [business.id]);
      expect(subs).toEqual([{ status: 'ACTIVE' }]);
    });
  });

  describe('admin Route setup', () => {
    it('lets only an admin set the Linked Account, which starts disabled', async () => {
      const business = await newBusiness();
      const admin = await newUser('SUPER_ADMIN');
      const adminAuth = bearer(admin.id, 'SUPER_ADMIN', 'SUPER_ADMIN', null);
      const base = `/api/v1/admin/route-accounts/${business.id}`;
      const accountId = rid('acc');
      const save = (auth: string) =>
        request(app).put(`${base}/linked-account`).set('Authorization', auth).send({ linkedAccountId: accountId });

      expect((await save(business.auth)).status).toBe(403);
      expect((await save(adminAuth)).body.data).toMatchObject({
        linkedAccountId: accountId,
        routeEnabled: false,
        eligible: false,
      });

      const enabled = await request(app)
        .patch(`${base}/enabled`)
        .set('Authorization', adminAuth)
        .send({ enabled: true });
      expect(enabled.body.data).toMatchObject({ routeEnabled: true, eligible: true });
    });
  });
});
