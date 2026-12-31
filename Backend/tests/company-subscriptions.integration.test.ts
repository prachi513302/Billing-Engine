/**
 * Company Subscription Overview against a real PostgreSQL database. Set
 * TEST_DATABASE_URL to a disposable database (its name must contain "test" or
 * "audit"); rows are left in it. Skipped when the variable is not set.
 */
import crypto from 'crypto';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createInMemoryDatabase } from '../src/config/database';
import { initializePostgresSchema } from '../src/config/postgres-database';
import { createAdminCompanySubscriptionsService } from '../src/modules/admin/company-subscriptions/company-subscriptions.service';
import { createTokenService } from '../src/modules/auth/services/token.service';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('company subscription overview (PostgreSQL)', () => {
  let pool: Pool;
  let service: ReturnType<typeof createAdminCompanySubscriptionsService>;
  const marker = `Overview ${crypto.randomUUID().slice(0, 8)}`;
  let seller: string;
  let idle: string;
  let gold: string;
  let silver: string;
  let before: { totalCompanies: number; totalActiveSubscriptions: number; totalCustomerPurchases: number; totalCustomerRevenue: number };

  const summaryNow = async () => (await service.list({ page: 1, limit: 1 })).summary;

  async function newBusiness(name: string): Promise<string> {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO businesses (id, name, email, phone, business_type, country, state, city, address)
       VALUES ($1, $2, $3, '9999999999', 'OTHER', 'India', 'Gujarat', 'Surat', 'Test address')`,
      [id, name, `${id}@test.local`],
    );
    return id;
  }

  async function newCustomer(): Promise<string> {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO users (id, full_name, email, password_hash, account_type, role)
       VALUES ($1, 'Customer', $2, 'x', 'CUSTOMER', 'CUSTOMER')`,
      [id, `${id}@test.local`],
    );
    return id;
  }

  async function newOffering(
    businessId: string,
    name: string,
    type: 'SUBSCRIPTION' | 'ONE_TIME' = 'SUBSCRIPTION',
    status = 'ACTIVE',
  ): Promise<string> {
    const id = crypto.randomUUID();
    const subscription = type === 'SUBSCRIPTION';
    await pool.query(
      `INSERT INTO business_offerings (
         id, business_id, offering_type, name, price, status,
         billing_interval_unit, billing_interval_count, access_type
       ) VALUES ($1, $2, $3, $4, 100, $5, $6, $7, $8)`,
      [id, businessId, type, name, status, subscription ? 'MONTH' : null, subscription ? 1 : null,
        subscription ? null : 'LIFETIME'],
    );
    return id;
  }

  /** `days` is how long from now access lasts; negative means it has ended. */
  async function purchase(
    offeringId: string,
    customerId: string,
    amount: number,
    days: number | null,
    status = 'SUCCESS',
  ): Promise<string> {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO customer_purchases (
         id, business_id, customer_id, offering_id, offering_name, offering_type, amount,
         status, razorpay_order_id, access_ends_at, paid_at
       )
       SELECT $1, business_id, $2, id, name, offering_type, $3, $4, $5,
              NOW() + make_interval(days => $6::int), NOW()
       FROM business_offerings WHERE id = $7`,
      [id, customerId, amount, status, `order_${id}`, days, offeringId],
    );
    return id;
  }

  async function planChange(from: string, payment: string, status: string, refund: string | null) {
    await pool.query(
      `INSERT INTO customer_plan_changes (
         id, business_id, customer_id, from_purchase_id, to_offering_id, to_offering_name,
         change_type, timing, from_price_paise, to_price_paise, to_billing_period,
         source_period_end, effective_date, payment_purchase_id, status, refund_reference
       )
       SELECT $1, business_id, customer_id, id, offering_id, offering_name, 'UPGRADE',
              'IMMEDIATE', 0, 0, 'MONTH:1', NOW(), NOW(), $2, $3, $4
       FROM customer_purchases WHERE id = $5`,
      [crypto.randomUUID(), payment, status, refund, from],
    );
  }

  beforeAll(async () => {
    const dbName = new URL(url!).pathname.slice(1);
    if (!/test|audit/i.test(dbName)) {
      throw new Error(`Refusing to run against "${dbName}": use a disposable test database.`);
    }
    pool = new Pool({ connectionString: url });
    await initializePostgresSchema(pool);
    service = createAdminCompanySubscriptionsService(pool);
    before = await summaryNow();

    seller = await newBusiness(`${marker} Seller`);
    idle = await newBusiness(`${marker} Idle`);
    gold = await newOffering(seller, 'Gold');
    silver = await newOffering(seller, 'Silver');
    await newOffering(seller, 'Retired', 'SUBSCRIPTION', 'INACTIVE');
    const setup = await newOffering(seller, 'Setup', 'ONE_TIME');

    const [renewer, lapsed, switcher, unlucky] = [
      await newCustomer(), await newCustomer(), await newCustomer(), await newCustomer(),
    ];
    // Renewed: an ended period and a running one are one active subscription.
    await purchase(gold, renewer, 100, -5);
    await purchase(gold, renewer, 100, 25);
    // Lapsed: one expired subscription.
    await purchase(gold, lapsed, 100, -1);
    // Switched from Silver to Gold: the old plan is neither active nor expired.
    const old = await purchase(silver, switcher, 50, -1);
    const upgraded = await purchase(gold, switcher, 70, 20);
    await pool.query('UPDATE customer_purchases SET replaced_by_purchase_id = $2 WHERE id = $1', [
      old,
      upgraded,
    ]);
    // One-time service: revenue only.
    await purchase(setup, renewer, 500, null);
    // Never paid: ignored.
    await purchase(silver, lapsed, 999, null, 'FAILED');
    // A captured upgrade that was refunded, and one still waiting for review.
    const source = await purchase(silver, unlucky, 50, 10);
    await planChange(source, await purchase(gold, unlucky, 40, 10), 'RESOLVED', 'rfnd_1');
    const source2 = await purchase(silver, lapsed, 50, 10);
    await planChange(source2, await purchase(gold, lapsed, 30, 10), 'NEEDS_RECONCILIATION', null);
  });

  afterAll(async () => {
    await pool?.end();
  });

  // Paid: 100 + 100 + 100 + 50 + 70 + 500 + 50 + 50 + 30; the refunded 40 is left out.
  const revenue = 1050;

  it('aggregates one row per company, including companies with no sales', async () => {
    const result = await service.list({ page: 1, limit: 10, search: marker });

    expect(result.pagination.total).toBe(2);
    expect(result.companies.map((c) => c.businessId)).toEqual([idle, seller]);
    expect(result.companies[0]).toMatchObject({
      plansOffered: 0, totalCustomers: 0, activeSubscriptions: 0, revenue: 0,
    });
    expect(result.companies[1]).toMatchObject({
      plansOffered: 2,
      totalCustomers: 4,
      // renewer/Gold, switcher/Gold, unlucky/Silver, lapsed/Silver
      activeSubscriptions: 4,
      // lapsed/Gold
      expiredSubscriptions: 1,
      customerPurchases: 7,
      revenue,
    });
  });

  it('adds the company to the platform summary, whatever the search', async () => {
    const after = await summaryNow();
    expect(after.totalCompanies - before.totalCompanies).toBe(2);
    expect(after.totalActiveSubscriptions - before.totalActiveSubscriptions).toBe(4);
    expect(after.totalCustomerPurchases - before.totalCustomerPurchases).toBe(7);
    expect(after.totalCustomerRevenue - before.totalCustomerRevenue).toBe(revenue);
  });

  it('paginates the table', async () => {
    const second = await service.list({ page: 2, limit: 1, search: marker });
    expect(second.companies.map((c) => c.businessId)).toEqual([seller]);
    expect(second.pagination).toMatchObject({ total: 2, totalPages: 2 });
  });

  it('breaks a company down by plan and adds up to its total revenue', async () => {
    const { plans } = await service.details(seller);
    const byName = Object.fromEntries(plans.map((p) => [p.name, p]));

    expect(byName.Gold).toMatchObject({
      totalCustomers: 3, activeSubscriptions: 2, expiredSubscriptions: 1,
    });
    expect(byName.Silver).toMatchObject({ activeSubscriptions: 2, expiredSubscriptions: 0 });
    expect(byName.Setup).toMatchObject({ type: 'ONE_TIME', revenue: 500, activeSubscriptions: 0 });
    expect(byName.Retired).toMatchObject({ revenue: 0, status: 'INACTIVE' });
    expect(plans.reduce((sum, p) => sum + p.revenue, 0)).toBe(revenue);
  });

  it('serves the API to a Super Admin only', async () => {
    const db = createInMemoryDatabase();
    const tokens = createTokenService(db);
    const app = createApp({ database: db, postgresPool: pool });
    const token = (accountType: 'SUPER_ADMIN' | 'BUSINESS', role: 'SUPER_ADMIN' | 'BUSINESS_OWNER') =>
      `Bearer ${tokens.signAccessToken({
        sub: crypto.randomUUID(), email: 'a@test.local', accountType, role, businessId: null,
      })}`;
    const path = '/api/admin/company-subscriptions';

    await request(app).get(path).expect(401);
    await request(app).get(path).set('Authorization', token('BUSINESS', 'BUSINESS_OWNER')).expect(403);
    const admin = token('SUPER_ADMIN', 'SUPER_ADMIN');
    const res = await request(app).get(`${path}?search=${encodeURIComponent(marker)}`)
      .set('Authorization', admin).expect(200);
    expect(res.body.data.pagination.total).toBe(2);
    await request(app).get(`/api/v1/admin/company-subscriptions/${seller}`)
      .set('Authorization', admin).expect(200);
    await request(app).get(`${path}/${crypto.randomUUID()}`).set('Authorization', admin).expect(404);
  });
});
