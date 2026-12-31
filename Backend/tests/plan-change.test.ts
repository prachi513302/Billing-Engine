/**
 * Upgrades, downgrades and switches against a disposable PostgreSQL database
 * with a fake Razorpay. Route is off, as in a normal test-mode setup.
 */
import crypto from 'crypto';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
  process.env.RAZORPAY_KEY_ID = 'rzp_test_unit';
  process.env.RAZORPAY_KEY_SECRET = 'unit_secret';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'unit_webhook_secret';
  process.env.RAZORPAY_ROUTE_ENABLED = 'false';
  process.env.RAZORPAY_KEY_ID_BUSINESS_ADMIN = 'rzp_test_customer';
  process.env.RAZORPAY_KEY_SECRET_BUSINESS_ADMIN = 'customer_secret';
  process.env.RAZORPAY_WEBHOOK_SECRET_BUSINESS_ADMIN = 'customer_webhook_secret';
  const gateway = () => ({ orders: { create: vi.fn(), fetchPayments: vi.fn() }, payments: { fetch: vi.fn() } });
  return { platform: gateway(), customer: gateway() };
});

vi.mock('../src/config/razorpay', () => ({
  getRazorpayClient: () => fake.platform,
  getCustomerRazorpayClient: () => fake.customer,
}));

import { createApp } from '../src/app';
import type { AuthDatabase } from '../src/config/database';
import { createPostgresDatabase } from '../src/config/postgres-database';
import { createTokenService } from '../src/modules/auth/services/token.service';
import { applyDueCustomerPlanChanges } from '../src/modules/plan-change/customer-plan-change.service';
import { applyDueSubscriptionChanges } from '../src/modules/subscription/subscription.lifecycle';

const url = process.env.TEST_DATABASE_URL;
const rid = (prefix: string) => `${prefix}_${crypto.randomBytes(7).toString('hex')}`;
const sign = (value: string, secret: string) =>
  crypto.createHmac('sha256', secret).update(value).digest('hex');

describe.skipIf(!url)('plan changes (PostgreSQL)', () => {
  let db: AuthDatabase;
  let pool: Pool;
  let app: ReturnType<typeof createApp>;
  let close: () => Promise<void>;
  const orders = new Map<string, number>();
  const payments = new Map<string, Record<string, unknown>>();

  beforeAll(async () => {
    const name = new URL(url!).pathname.slice(1);
    if (!/test|audit/i.test(name)) throw new Error(`Refusing to run against "${name}".`);
    const pg = createPostgresDatabase(url!);
    await pg.init();
    await pg.init(); // the schema must stay safe to run again
    ({ db, pool, disconnect: close } = pg);
    app = createApp({ database: db, postgresPool: pool });
  });

  afterAll(async () => {
    await close?.();
  });

  beforeEach(() => {
    orders.clear();
    payments.clear();
    for (const gateway of [fake.platform, fake.customer]) {
      gateway.orders.create.mockReset().mockImplementation(async (body) => {
        const id = rid('order');
        orders.set(id, body.amount);
        return { id, ...body };
      });
      gateway.orders.fetchPayments.mockReset().mockImplementation(async (orderId) => ({
        items: [...payments.values()].filter((p) => p.order_id === orderId),
      }));
      gateway.payments.fetch.mockReset().mockImplementation(async (id) => payments.get(id));
    }
  });

  // ---------------------------------------------------------------- helpers

  const rows = async (sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows;

  function pay(orderId: string, overrides: Record<string, unknown> = {}) {
    const id = rid('pay');
    payments.set(id, {
      id,
      order_id: orderId,
      amount: orders.get(orderId),
      currency: 'INR',
      status: 'captured',
      created_at: Math.floor(Date.now() / 1000),
      ...overrides,
    });
    return id;
  }

  const proof = (orderId: string, paymentId: string, secret: string) => ({
    razorpayOrderId: orderId,
    razorpayPaymentId: paymentId,
    razorpaySignature: sign(`${orderId}|${paymentId}`, secret),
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

  async function newUser(accountType: 'BUSINESS' | 'CUSTOMER' | 'SUPER_ADMIN', role?: string) {
    return db.user.create({
      data: {
        fullName: 'Test Person',
        email: `${crypto.randomUUID()}@example.com`,
        phoneNumber: '9000090000',
        passwordHash: 'x',
        accountType,
        role: (role ?? (accountType === 'BUSINESS' ? 'BUSINESS_OWNER' : accountType)) as 'CUSTOMER',
      },
    });
  }

  async function newBusiness() {
    const key = crypto.randomUUID();
    const business = await db.business.create({
      data: {
        name: `Plans ${key}`,
        email: `${key}@example.com`,
        phone: '9876543210',
        businessType: 'OTHER',
        country: 'India',
        state: 'Gujarat',
        city: 'Surat',
        address: '1 Ring Road',
      },
    });
    const slug = `plans-${key}`;
    await pool.query('UPDATE businesses SET slug = $2 WHERE id = $1', [business.id, slug]);
    // Template plans copied at creation would get in the way of these.
    await pool.query('DELETE FROM business_offerings WHERE business_id = $1', [business.id]);
    const user = await newUser('BUSINESS');
    return {
      id: business.id,
      slug,
      userId: user.id,
      auth: bearer(user.id, 'BUSINESS', 'BUSINESS_OWNER', business.id),
    };
  }
  type Business = Awaited<ReturnType<typeof newBusiness>>;

  const newAdmin = async () => bearer((await newUser('SUPER_ADMIN')).id, 'SUPER_ADMIN', 'SUPER_ADMIN', null);

  // ------------------------------------------------------ Customer -> Business

  describe('customer', () => {
    async function newOffering(business: Business, price: number, unit = 'MONTH', category: string | null = null) {
      const id = crypto.randomUUID();
      await pool.query(
        `INSERT INTO business_offerings (
           id, business_id, offering_type, name, price, billing_interval_unit, billing_interval_count, category)
         VALUES ($1, $2, 'SUBSCRIPTION', $3, $4, $5, 1, $6)`,
        [id, business.id, `Plan ${id}`, price, unit, category],
      );
      return id;
    }

    /** A business with the company price list, and a customer who bought one of them. */
    async function scene(bought: 'basic' | 'pro' | 'professional' | 'yearly') {
      const business = await newBusiness();
      const plans = {
        basic: await newOffering(business, 4999),
        pro: await newOffering(business, 12999),
        professional: await newOffering(business, 24999),
        twin: await newOffering(business, 4999),
        yearly: await newOffering(business, 249990, 'YEAR'),
      };
      const user = await newUser('CUSTOMER');
      const auth = bearer(user.id, 'CUSTOMER', 'CUSTOMER', null);
      const store = `/api/v1/store/${business.slug}/checkout`;
      const order = await request(app).post(`${store}/orders`).set('Authorization', auth).send({ offeringId: plans[bought] });
      expect(order.status).toBe(201);
      const orderId = order.body.data.orderId as string;
      await request(app)
        .post(`${store}/verify`)
        .set('Authorization', auth)
        .send(proof(orderId, pay(orderId), 'customer_secret'))
        .expect(200);
      const purchaseId = (await rows('SELECT id FROM customer_purchases WHERE razorpay_order_id = $1', [orderId]))[0]
        .id as string;
      const base = `/api/v1/customer/subscriptions/${purchaseId}/plan-change`;

      return {
        business,
        plans,
        auth,
        store,
        purchaseId,
        overview: () => request(app).get(base).set('Authorization', auth),
        quote: (offeringId: string) =>
          request(app).post(`${base}/quote`).set('Authorization', auth).send({ offeringId }),
        change: (offeringId: string, extra: object = {}) =>
          request(app).post(base).set('Authorization', auth).send({ offeringId, ...extra }),
        cancel: () => request(app).delete(base).set('Authorization', auth),
        verify: (orderId: string, paymentId = pay(orderId)) =>
          request(app)
            .post(`${store}/verify`)
            .set('Authorization', auth)
            .send(proof(orderId, paymentId, 'customer_secret')),
        /** What the customer currently has access to. */
        active: () =>
          rows(
            `SELECT offering_id, access_ends_at, amount FROM customer_purchases
             WHERE customer_id = $1 AND status = 'SUCCESS' AND access_ends_at > NOW()`,
            [user.id],
          ),
        changes: () =>
          rows('SELECT * FROM customer_plan_changes WHERE customer_id = $1 ORDER BY created_at', [user.id]),
        /** Moves the period end into the past, as if the renewal date arrived. */
        async reachRenewal() {
          await pool.query(
            `UPDATE customer_purchases SET access_ends_at = NOW() - INTERVAL '1 minute' WHERE id = $1`,
            [purchaseId],
          );
          await pool.query(
            `UPDATE customer_plan_changes SET effective_date = NOW() - INTERVAL '1 minute' WHERE from_purchase_id = $1`,
            [purchaseId],
          );
          await applyDueCustomerPlanChanges(pool);
        },
      };
    }

    it('lists plans company by company, only for associated companies', async () => {
      const s = await scene('basic');
      const hr = await newOffering(s.business, 999, 'MONTH', 'HR');
      const stranger = await newBusiness();
      await newOffering(stranger, 100);

      const res = await request(app).get('/api/v1/customer/plans').set('Authorization', s.auth).expect(200);
      expect(res.body.data).toHaveLength(1);
      const [company] = res.body.data;
      expect(company).toMatchObject({ businessId: s.business.id, currentPurchaseIds: [s.purchaseId] });
      // The category already held is changed through Upgrade and Downgrade, not bought again.
      expect(company.otherPlans.map((p: { id: string }) => p.id)).toEqual([hr]);
      await request(app).get('/api/customer/plans').set('Authorization', 'Bearer nonsense').expect(401);
      await request(app)
        .get('/api/customer/plans')
        .set('Authorization', (await newBusiness()).auth)
        .expect(403);
    });

    it('keeps the earlier changes in the history after an upgrade', async () => {
      const s = await scene('basic');
      const { orderId } = (await s.change(s.plans.pro)).body.data.checkout;
      await s.verify(orderId).expect(200);
      const overview = (await s.overview()).body.data;
      expect(overview.current).toMatchObject({ price: 12999, status: 'ACTIVE' });
      expect(overview.history).toHaveLength(1);
    });

    it('upgrades Basic to Professional only after payment, at the prorated price', async () => {
      const s = await scene('basic');
      const before = (await s.active())[0];
      const quoted = await s.quote(s.plans.professional);
      expect(quoted.body.data).toMatchObject({ changeType: 'UPGRADE', timing: 'NOW' });
      expect(quoted.body.data.charge).toBeGreaterThan(19_990);
      expect(quoted.body.data.charge).toBeLessThanOrEqual(20_000);

      const started = await s.change(s.plans.professional, { amount: 1, price: 1 });
      expect(started.body.data.state).toBe('PAYMENT');
      expect(started.body.data.checkout.amount).toBeGreaterThan(19_990_00);
      expect((await s.active())[0].offering_id).toBe(s.plans.basic);

      const paid = await s.verify(started.body.data.checkout.orderId);
      expect(paid.body.data.changeStatus).toBe('APPLIED');
      const after = await s.active();
      expect(after).toHaveLength(1);
      expect(after[0].offering_id).toBe(s.plans.professional);
      expect(after[0].access_ends_at).toEqual(before.access_ends_at);
    });

    it.each([
      ['professional', 'pro', 12999],
      ['pro', 'basic', 4999],
      ['professional', 'basic', 4999],
    ] as const)('schedules %s to %s and charges it at renewal', async (from, to, price) => {
      const s = await scene(from);
      const started = await s.change(s.plans[to]);
      expect(started.body.data.state).toBe('SCHEDULED');
      expect((await s.active())[0].offering_id).toBe(s.plans[from]);

      await s.reachRenewal();
      expect(await s.active()).toHaveLength(0); // due, but not paid yet
      expect((await s.overview()).body.data.pending).toMatchObject({ status: 'AWAITING_PAYMENT' });

      const due = await s.change(s.plans[to]);
      expect(due.body.data.checkout.amount).toBe(price * 100);
      // Closing the payment window and trying again gives the same order.
      const retry = await s.change(s.plans[to]);
      expect(retry.body.data.checkout.orderId).toBe(due.body.data.checkout.orderId);
      const paid = await s.verify(due.body.data.checkout.orderId).expect(200);
      expect(paid.body.data.changeStatus).toBe('APPLIED');
      expect((await s.active())[0].offering_id).toBe(s.plans[to]);
    });

    it('cancels a pending downgrade before its date', async () => {
      const s = await scene('pro');
      await s.change(s.plans.basic).expect(201);
      await s.change(s.plans.professional).expect(409);
      await s.cancel().expect(200);
      await s.reachRenewal();
      expect((await s.changes()).map((c) => c.status)).toEqual(['CANCELLED']);
    });

    it('switches between equal prices at once, without payment', async () => {
      const s = await scene('basic');
      const started = await s.change(s.plans.twin);
      expect(started.body.data.state).toBe('APPLIED');
      expect((await s.active())[0].offering_id).toBe(s.plans.twin);
      const history = await request(app).get('/api/v1/customer/payments').set('Authorization', s.auth);
      expect(history.body.data.items).toHaveLength(1);
    });

    it('moves monthly to yearly with credit, and yearly to monthly at renewal', async () => {
      const monthly = await scene('professional');
      const quoted = await monthly.quote(monthly.plans.yearly);
      // 249990 a year is less per month than 24999 a month.
      expect(quoted.body.data).toMatchObject({ changeType: 'DOWNGRADE', timing: 'RENEWAL' });

      const up = await scene('basic');
      const started = await up.change(up.plans.yearly);
      expect(started.body.data.checkout.amount).toBeGreaterThanOrEqual(244_991_00);
      expect(started.body.data.checkout.amount).toBeLessThan(245_100_00);
      await up.verify(started.body.data.checkout.orderId).expect(200);
      const ends = new Date((await up.active())[0].access_ends_at).getTime();
      expect(ends - Date.now()).toBeGreaterThan(360 * 86_400_000);

      const down = await scene('yearly');
      expect((await down.change(down.plans.basic)).body.data.state).toBe('SCHEDULED');
    });

    it('keeps the old plan when the payment fails or the signature is wrong', async () => {
      const s = await scene('basic');
      const { orderId } = (await s.change(s.plans.pro)).body.data.checkout;
      await request(app)
        .post(`${s.store}/verify`)
        .set('Authorization', s.auth)
        .send(proof(orderId, pay(orderId), 'wrong'))
        .expect(400);
      payments.clear();
      pay(orderId, { status: 'failed' });
      await request(app).get(`${s.store}/orders/${orderId}`).set('Authorization', s.auth).expect(200);
      expect((await s.active())[0].offering_id).toBe(s.plans.basic);
    });

    it('applies one payment once, however often it is reported', async () => {
      const s = await scene('basic');
      const { orderId, amount } = (await s.change(s.plans.pro)).body.data.checkout;
      const paymentId = pay(orderId);
      await Promise.all([s.verify(orderId, paymentId), s.verify(orderId, paymentId)]);
      const body = JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: paymentId, order_id: orderId, amount, currency: 'INR', status: 'captured' } } },
      });
      for (let i = 0; i < 2; i += 1) {
        await request(app)
          .post('/api/v1/webhooks/razorpay')
          .set('x-razorpay-signature', sign(body, 'customer_webhook_secret'))
          .set('x-razorpay-event-id', `evt_${paymentId}_${i}`)
          .set('Content-Type', 'application/json')
          .send(body)
          .expect(200);
      }
      expect(await s.active()).toHaveLength(1);
      expect((await s.changes()).map((c) => c.status)).toEqual(['APPLIED']);
    });

    it('keeps one open change when two requests arrive together', async () => {
      const s = await scene('basic');
      await Promise.all([s.change(s.plans.pro), s.change(s.plans.professional)]);
      const open = (await s.changes()).filter((c) => c.status === 'AWAITING_PAYMENT');
      expect(open).toHaveLength(1);
      const [same, again] = [await s.change(open[0].to_offering_id), await s.change(open[0].to_offering_id)];
      expect(again.body.data.checkout.orderId).toBe(same.body.data.checkout.orderId);
    });

    it.each([
      ['the quote had expired', `UPDATE customer_plan_changes SET quote_expires_at = NOW() - INTERVAL '1 hour' WHERE from_purchase_id = $1`],
      ['the subscription changed', `UPDATE customer_purchases SET access_ends_at = access_ends_at + INTERVAL '1 day' WHERE id = $1`],
    ])('sends a payment for review when %s', async (_name, sql) => {
      const s = await scene('basic');
      const { orderId } = (await s.change(s.plans.pro)).body.data.checkout;
      await pool.query(sql, [s.purchaseId]);
      const paid = await s.verify(orderId);
      expect(paid.body.data.changeStatus).toBe('NEEDS_RECONCILIATION');
      expect((await s.active()).map((p) => p.offering_id)).toEqual([s.plans.basic]);
    });

    it('sends a late payment on a replaced order to the admin to resolve', async () => {
      const s = await scene('basic');
      const first = (await s.change(s.plans.pro)).body.data.checkout.orderId;
      const second = (await s.change(s.plans.professional)).body.data.checkout.orderId;
      expect(second).not.toBe(first);

      const late = await s.verify(first);
      expect(late.body.data.changeStatus).toBe('NEEDS_RECONCILIATION');
      expect((await s.active())[0].offering_id).toBe(s.plans.basic);

      const admin = await newAdmin();
      const list = await request(app).get('/api/v1/admin/subscriptions/reconciliations').set('Authorization', admin);
      const item = list.body.data.find((r: { orderId: string }) => r.orderId === first);
      expect(item).toMatchObject({ type: 'CUSTOMER', status: 'NEEDS_RECONCILIATION' });
      await request(app)
        .post(`/api/v1/admin/subscriptions/reconciliations/${item.id}/resolve`)
        .set('Authorization', admin)
        .send({ type: 'CUSTOMER', note: 'Refunded in Razorpay', refundReference: 'rfnd_1' })
        .expect(200);
      await request(app)
        .get('/api/v1/admin/subscriptions/reconciliations')
        .set('Authorization', s.auth)
        .expect(403);
    });

    it("refuses another customer, another business's plan and a second tier", async () => {
      const mine = await scene('basic');
      const theirs = await scene('basic');
      const theirUrl = `/api/v1/customer/subscriptions/${theirs.purchaseId}/plan-change`;
      await request(app).get(theirUrl).set('Authorization', mine.auth).expect(404);
      await request(app).post(theirUrl).set('Authorization', mine.auth).send({ offeringId: theirs.plans.pro }).expect(404);
      await mine.change(theirs.plans.pro).expect(404);
      await mine.change(await newOffering(mine.business, 9999, 'MONTH', 'Other')).expect(404);

      const second = await request(app)
        .post(`${mine.store}/orders`)
        .set('Authorization', mine.auth)
        .send({ offeringId: mine.plans.pro });
      expect(second.body.code ?? second.body.error?.code).toBe('CHANGE_PLAN_REQUIRED');
    });
  });

  // ------------------------------------------------------- Business -> Admin

  describe('business owner', () => {
    async function newPlan(monthly: number, limits: { users?: number; clients?: number } = {}) {
      const id = crypto.randomUUID();
      await pool.query(
        `INSERT INTO plans (id, name, price, monthly_price, annual_price, max_users, max_clients)
         VALUES ($1, $2, $3, $3, $4, $5, $6)`,
        [id, `change-${id}`, monthly, monthly * 10, limits.users ?? null, limits.clients ?? null],
      );
      return id;
    }

    const api = '/api/v1/business/checkout';

    async function scene(price = 999, limits: { users?: number; clients?: number } = {}) {
      const business = await newBusiness();
      const planId = await newPlan(price, limits);
      const post = (path: string, body: object) =>
        request(app).post(`${api}${path}`).set('Authorization', business.auth).send(body);
      const verify = (orderId: string) => post('/verify', proof(orderId, pay(orderId), 'unit_secret'));
      const order = await post('/orders', { planId, billingCycle: 'MONTHLY' });
      await verify(order.body.data.orderId);
      const sub = async () =>
        (await rows('SELECT * FROM subscriptions WHERE business_id = $1', [business.id]))[0];

      return {
        business,
        planId,
        post,
        verify,
        sub,
        change: (id: string, billingCycle = 'MONTHLY') =>
          post('/subscription/plan-change', { planId: id, billingCycle }),
        overview: () => request(app).get(`${api}/subscription/plan-change`).set('Authorization', business.auth),
        cancel: () => request(app).delete(`${api}/subscription/plan-change`).set('Authorization', business.auth),
        async reachRenewal() {
          await pool.query(
            `UPDATE subscriptions SET end_date = NOW() - INTERVAL '1 minute' WHERE business_id = $1`,
            [business.id],
          );
          await pool.query(
            `UPDATE subscription_changes SET effective_date = NOW() - INTERVAL '1 minute'
             WHERE subscription_id IN (SELECT id FROM subscriptions WHERE business_id = $1)`,
            [business.id],
          );
          await applyDueSubscriptionChanges(pool);
        },
      };
    }

    async function trialScene() {
      const s = await scene();
      await pool.query(
        `UPDATE subscriptions SET trial_end_date = NOW() + INTERVAL '7 days' WHERE business_id = $1`,
        [s.business.id],
      );
      // A trial has not been paid for.
      await pool.query('UPDATE payments SET subscription_id = NULL WHERE business_id = $1', [s.business.id]);
      const all = () => rows('SELECT * FROM subscriptions WHERE business_id = $1', [s.business.id]);
      return { ...s, all };
    }

    it('replaces a free trial at once, without a second subscription', async () => {
      const s = await trialScene();
      const pro = await newPlan(2499);
      const overview = (await s.overview()).body.data;
      expect(overview).toMatchObject({ purchaseMode: 'BUY', canChange: true, current: { status: 'TRIAL' } });

      const order = await s.post('/orders', { planId: pro, billingCycle: 'MONTHLY' });
      expect(order.body.data.amount).toBe(2499_00);
      expect((await s.sub()).plan_id).toBe(s.planId);
      await s.verify(order.body.data.orderId).expect(200);

      const subs = await s.all();
      expect(subs).toHaveLength(1);
      expect(subs[0]).toMatchObject({ plan_id: pro, status: 'ACTIVE' });
      expect(new Date(subs[0].trial_end_date).getTime()).toBeLessThanOrEqual(Date.now());
      expect((await s.overview()).body.data.purchaseMode).toBe('CHANGE');
    });

    it('lets a business with no plan, or an expired one, buy any plan', async () => {
      const fresh = await newBusiness();
      const overview = () =>
        request(app).get(`${api}/subscription/plan-change`).set('Authorization', fresh.auth);
      expect((await overview()).body.data).toMatchObject({ purchaseMode: 'BUY', canChange: true, current: null });

      const s = await scene();
      await s.reachRenewal();
      const expired = (await s.overview()).body.data;
      expect(expired).toMatchObject({ purchaseMode: 'BUY', current: { status: 'EXPIRED' } });
      expect(expired.options.find((o: { id: string; billingCycle: string }) => o.id === s.planId && o.billingCycle === 'MONTHLY'))
        .toMatchObject({ renewal: true, price: 999 });
      const other = await newPlan(499);
      const order = await s.post('/orders', { planId: other, billingCycle: 'MONTHLY' });
      expect(order.body.data.amount).toBe(499_00);
      await s.verify(order.body.data.orderId).expect(200);
      expect((await s.overview()).body.data.current).toMatchObject({ price: 499, status: 'ACTIVE' });
    });

    it('upgrades after payment without moving the renewal date', async () => {
      const s = await scene();
      const before = await s.sub();
      const pro = await newPlan(2499);
      const started = await s.change(pro);
      expect(started.body.data.state).toBe('PAYMENT');
      expect((await s.sub()).plan_id).toBe(s.planId);

      const paid = await s.verify(started.body.data.checkout.orderId);
      expect(paid.body.data).toMatchObject({ changeStatus: 'APPLIED', subscriptionActive: true });
      const after = await s.sub();
      expect(after.plan_id).toBe(pro);
      expect(Number(after.amount)).toBe(2499);
      expect(after.end_date).toEqual(before.end_date);
    });

    it('starts a new period when moving from monthly to yearly', async () => {
      const s = await scene();
      const started = await s.change(s.planId, 'YEARLY');
      // Ten months' price for a year is less per month, so it waits for renewal.
      expect(started.body.data.state).toBe('SCHEDULED');
      await s.cancel().expect(200);

      const pro = await newPlan(2499);
      const up = await s.change(pro, 'YEARLY');
      await s.verify(up.body.data.checkout.orderId);
      const sub = await s.sub();
      expect(sub.billing_cycle).toBe('YEARLY');
      expect(new Date(sub.end_date).getTime() - Date.now()).toBeGreaterThan(360 * 86_400_000);
    });

    it('applies a downgrade at renewal and charges the lower price', async () => {
      const s = await scene(2499);
      const basic = await newPlan(999);
      expect((await s.change(basic)).body.data.state).toBe('SCHEDULED');
      // Early renewal of the old plan would contradict the scheduled change.
      await s.post('/orders', { planId: s.planId, billingCycle: 'MONTHLY' }).expect(409);
      expect((await s.overview()).body.data.pending).toMatchObject({ status: 'PENDING' });

      await s.reachRenewal();
      expect(await s.sub()).toMatchObject({ plan_id: basic, status: 'EXPIRED' });
      const renewal = await s.post('/orders', { planId: basic, billingCycle: 'MONTHLY' });
      expect(renewal.body.data.amount).toBe(999_00);
      await s.verify(renewal.body.data.orderId);
      expect(await s.sub()).toMatchObject({ plan_id: basic, status: 'ACTIVE' });
    });

    it('sends a late payment for review and lets staff only look', async () => {
      const s = await scene();
      const [pro, enterprise] = [await newPlan(2499), await newPlan(7999)];
      const first = (await s.change(pro)).body.data.checkout.orderId;
      await s.change(enterprise).expect(201);
      const late = await s.verify(first);
      expect(late.body.data).toMatchObject({ changeStatus: 'NEEDS_RECONCILIATION', subscriptionActive: false });
      expect((await s.sub()).plan_id).toBe(s.planId);

      const member = await newUser('BUSINESS', 'BUSINESS_MEMBER');
      await db.businessMember.create({ data: { businessId: s.business.id, userId: member.id } });
      const staff = bearer(member.id, 'BUSINESS', 'BUSINESS_MEMBER', s.business.id);
      await request(app).get(`${api}/subscription/plan-change`).set('Authorization', staff).expect(200);
      await request(app)
        .post(`${api}/subscription/plan-change`)
        .set('Authorization', staff)
        .send({ planId: pro, billingCycle: 'MONTHLY' })
        .expect(403);
    });

    it('limits staff and new customers to the plan, on every request', async () => {
      const s = await scene(999, { users: 2, clients: 1 });
      const staff = [];
      for (let i = 0; i < 2; i += 1) {
        const member = await newUser('BUSINESS', 'BUSINESS_MEMBER');
        await db.businessMember.create({ data: { businessId: s.business.id, userId: member.id } });
        staff.push(bearer(member.id, 'BUSINESS', 'BUSINESS_MEMBER', s.business.id));
      }
      const look = (auth: string) => request(app).get('/api/v1/business/customers').set('Authorization', auth);
      expect((await look(staff[0])).status).toBe(200);
      expect((await look(staff[1])).status).toBe(403);

      const offering = crypto.randomUUID();
      await pool.query(
        `INSERT INTO business_offerings (
           id, business_id, offering_type, name, price, billing_interval_unit, billing_interval_count)
         VALUES ($1, $2, 'SUBSCRIPTION', 'Only plan', 500, 'MONTH', 1)`,
        [offering, s.business.id],
      );
      const buy = async () => {
        const user = await newUser('CUSTOMER');
        return request(app)
          .post(`/api/v1/store/${s.business.slug}/checkout/orders`)
          .set('Authorization', bearer(user.id, 'CUSTOMER', 'CUSTOMER', null))
          .send({ offeringId: offering });
      };
      expect((await buy()).status).toBe(201);
      expect((await buy()).status).toBe(403);

      await pool.query(
        `UPDATE subscriptions SET end_date = NOW() - INTERVAL '1 minute' WHERE business_id = $1`,
        [s.business.id],
      );
      expect((await look(staff[0])).status).toBe(403);
      expect((await look(s.business.auth)).status).toBe(200);
    });
  });
});
