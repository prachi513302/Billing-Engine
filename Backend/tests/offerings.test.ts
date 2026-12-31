/**
 * Business offerings API against a real PostgreSQL database. Set TEST_DATABASE_URL
 * to a disposable database (its name must contain "test" or "audit").
 */
import crypto from 'crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createPostgresDatabase } from '../src/config/postgres-database';
import { createTokenService } from '../src/modules/auth/services/token.service';

const url = process.env.TEST_DATABASE_URL;
const BASE = '/api/v1/business/offerings';

describe.skipIf(!url)('business offerings (PostgreSQL)', () => {
  let database: ReturnType<typeof createPostgresDatabase>;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    const dbName = new URL(url!).pathname.slice(1);
    if (!/test|audit/i.test(dbName)) {
      throw new Error(`Refusing to run against "${dbName}": use a disposable test database.`);
    }
    database = createPostgresDatabase(url!);
    await database.init();
    app = createApp({ database: database.db, postgresPool: database.pool });
  });

  afterAll(async () => {
    await database?.disconnect();
  });

  async function newOwner(memberRole: 'OWNER' | 'MEMBER' = 'OWNER', businessId?: string) {
    const userId = crypto.randomUUID();
    const email = `${userId}@test.local`;
    const role = memberRole === 'OWNER' ? 'BUSINESS_OWNER' : 'BUSINESS_MEMBER';
    if (!businessId) {
      businessId = crypto.randomUUID();
      await database.pool.query(
        `INSERT INTO businesses (id, name, email, phone, business_type, country, state, city, address)
         VALUES ($1, $2, $3, '9999999999', 'OTHER', 'India', 'Gujarat', 'Surat', 'Test address')`,
        [businessId, `Test ${businessId.slice(0, 8)}`, `${businessId}@test.local`],
      );
    }
    await database.pool.query(
      `INSERT INTO users (id, full_name, email, password_hash, account_type, role)
       VALUES ($1, 'Owner', $2, 'x', 'BUSINESS', $3)`,
      [userId, email, role],
    );
    await database.pool.query(
      `INSERT INTO business_members (id, business_id, user_id, role) VALUES ($1, $2, $3, $4)`,
      [crypto.randomUUID(), businessId, userId, memberRole],
    );
    const token = createTokenService(database.db).signAccessToken({
      sub: userId,
      email,
      accountType: 'BUSINESS',
      role,
      businessId,
    });
    return { businessId, auth: { Authorization: `Bearer ${token}` } };
  }

  const plan = (over: object = {}) => ({
    name: 'Pro',
    price: 499,
    billingIntervalUnit: 'MONTH',
    features: ['Reports'],
    ...over,
  });

  it('requires a signed-in business user', async () => {
    await request(app).get(`${BASE}/free-trials`).expect(401);
  });

  it('fixes the trial at 14 days and ignores a supplied business id', async () => {
    const owner = await newOwner();
    const other = await newOwner();
    const body = { name: 'Gym pass', category: 'Fitness' };
    const bad = await request(app)
      .post(`${BASE}/free-trials`)
      .set(owner.auth)
      .send({ ...body, trialDurationDays: 30 })
      .expect(422);
    expect(bad.body.errors[0].field).toBe('trialDurationDays');

    const made = await request(app)
      .post(`${BASE}/free-trials`)
      .set(owner.auth)
      .send({ ...body, businessId: other.businessId, price: 10 })
      .expect(201);
    expect(made.body.data.offering).toMatchObject({ trialDurationDays: 14, price: null });

    const theirs = await request(app).get(`${BASE}/free-trials`).set(other.auth).expect(200);
    expect(theirs.body.data.items).toHaveLength(0);
  });

  it('validates prices and access duration', async () => {
    const owner = await newOwner();
    for (const price of [0, -5, 1.999, 'abc']) {
      await request(app)
        .post(`${BASE}/subscription-plans`)
        .set(owner.auth)
        .send(plan({ price }))
        .expect(422);
    }
    await request(app)
      .post(`${BASE}/one-time`)
      .set(owner.auth)
      .send({ name: 'Course', category: 'Education', price: 100, accessType: 'FIXED_DURATION' })
      .expect(422);
  });

  it('keeps the old price in history and rejects a duplicate name', async () => {
    const owner = await newOwner();
    const path = `${BASE}/subscription-plans`;
    const { id } = (await request(app).post(path).set(owner.auth).send(plan()).expect(201)).body.data
      .offering;
    await request(app).post(path).set(owner.auth).send(plan({ name: 'pro' })).expect(409);

    await request(app).patch(`${path}/${id}`).set(owner.auth).send({ price: 599 }).expect(200);
    await request(app).patch(`${path}/${id}`).set(owner.auth).send({ name: 'Pro plus' }).expect(200);
    const history = await database.pool.query(
      'SELECT price FROM business_offering_price_history WHERE offering_id = $1',
      [id],
    );
    expect(history.rows.map((r) => Number(r.price))).toEqual([499]);
  });

  it('blocks cross-business and cross-section access, and writes by members', async () => {
    const owner = await newOwner();
    const other = await newOwner();
    const member = await newOwner('MEMBER', owner.businessId);
    // Staff can only work while their business has an active plan.
    await database.pool.query(
      `WITH plan AS (
         INSERT INTO plans (id, name, price) VALUES (gen_random_uuid(), 'staff-' || gen_random_uuid(), 1)
         RETURNING id)
       INSERT INTO subscriptions (id, business_id, plan_id) SELECT gen_random_uuid(), $1, id FROM plan`,
      [owner.businessId],
    );
    const path = `${BASE}/subscription-plans`;
    const { id } = (await request(app).post(path).set(owner.auth).send(plan()).expect(201)).body.data
      .offering;

    await request(app).get(`${path}/${id}`).set(other.auth).expect(404);
    await request(app).patch(`${path}/${id}`).set(other.auth).send({ price: 1 }).expect(404);
    await request(app).delete(`${path}/${id}`).set(other.auth).expect(404);
    await request(app).get(`${BASE}/free-trials/${id}`).set(owner.auth).expect(404);

    await request(app).get(`${path}/${id}`).set(member.auth).expect(200);
    await request(app).delete(`${path}/${id}`).set(member.auth).expect(403);
    await request(app).delete(`${path}/${id}`).set(owner.auth).expect(200);
  });

  it('archives instead of deleting when records reference the offering', async () => {
    const owner = await newOwner();
    const path = `${BASE}/subscription-plans`;
    const { id } = (await request(app).post(path).set(owner.auth).send(plan()).expect(201)).body.data
      .offering;
    // Stands in for a future customer order table.
    await database.pool.query(
      `CREATE TABLE IF NOT EXISTS test_offering_orders (
         offering_id UUID NOT NULL REFERENCES business_offerings(id) ON DELETE RESTRICT)`,
    );
    await database.pool.query('INSERT INTO test_offering_orders VALUES ($1)', [id]);

    const res = await request(app).delete(`${path}/${id}`).set(owner.auth).expect(200);
    expect(res.body.data.outcome).toBe('ARCHIVED');
    const live = await request(app).get(path).set(owner.auth).expect(200);
    expect(live.body.data.items).toHaveLength(0);
    await request(app).patch(`${path}/${id}`).set(owner.auth).send({ price: 1 }).expect(409);
    const restored = await request(app)
      .patch(`${path}/${id}/status`)
      .set(owner.auth)
      .send({ status: 'INACTIVE' })
      .expect(200);
    expect(restored.body.data.offering.status).toBe('INACTIVE');
  });

  it('accepts a real image only, and searches and paginates', async () => {
    const owner = await newOwner();
    const path = `${BASE}/one-time`;
    const make = (name: string) =>
      request(app)
        .post(path)
        .set(owner.auth)
        .send({ name, category: 'Books', price: 100, accessType: 'LIFETIME' })
        .expect(201);
    const { id } = (await make('100% Guide')).body.data.offering;
    await make('1000 Recipes');

    await request(app)
      .post(`${path}/${id}/image`)
      .set(owner.auth)
      .attach('image', Buffer.from('not really an image'), { filename: 'a.png', contentType: 'image/png' })
      .expect(400);
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    const saved = await request(app)
      .post(`${path}/${id}/image`)
      .set(owner.auth)
      .attach('image', png, { filename: 'a.png', contentType: 'image/png' })
      .expect(200);
    expect(saved.body.data.offering.imageUrl).toMatch(/^\/uploads\/offerings\//);

    const found = await request(app).get(`${path}?search=100%25`).set(owner.auth).expect(200);
    expect(found.body.data.items.map((i: { name: string }) => i.name)).toEqual(['100% Guide']);
    const page = await request(app).get(`${path}?limit=1&page=2`).set(owner.auth).expect(200);
    expect(page.body.data.pagination).toMatchObject({ total: 2, totalPages: 2 });

    // Deleting also removes the uploaded file.
    await request(app).delete(`${path}/${id}`).set(owner.auth).expect(200);
  });
});
