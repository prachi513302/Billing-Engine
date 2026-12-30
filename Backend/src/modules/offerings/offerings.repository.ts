/** Every query is scoped by business id and offering type. */
import crypto from 'crypto';
import type { Pool, PoolClient } from 'pg';
import { ServiceUnavailableError } from '../../utils/app-error';
import {
  ListQuery,
  OfferingInput,
  OfferingStatus,
  OfferingType,
  TRIAL_DAYS,
} from './offerings.validator';

const COLUMNS = `
  id, offering_type, name, description, category, features, image_url, price, currency,
  billing_interval_unit, billing_interval_count, trial_duration_days,
  TO_CHAR(available_from, 'YYYY-MM-DD') AS available_from,
  TO_CHAR(available_until, 'YYYY-MM-DD') AS available_until,
  access_type, access_duration_days, status, created_at, updated_at`;

export interface Offering {
  id: string;
  type: OfferingType;
  name: string;
  description: string;
  category: string | null;
  features: string[];
  imageUrl: string | null;
  price: number | null;
  currency: string;
  billingIntervalUnit: 'MONTH' | 'YEAR' | null;
  billingIntervalCount: number | null;
  trialDurationDays: number | null;
  availableFrom: string | null;
  availableUntil: string | null;
  accessType: OfferingInput['accessType'] | null;
  accessDurationDays: number | null;
  status: OfferingStatus;
  createdAt: Date;
  updatedAt: Date;
}

function toOffering(row: Record<string, any>): Offering {
  return {
    id: row.id,
    type: row.offering_type,
    name: row.name,
    description: row.description,
    category: row.category,
    features: row.features ?? [],
    imageUrl: row.image_url,
    price: row.price === null ? null : Number(row.price),
    currency: row.currency,
    billingIntervalUnit: row.billing_interval_unit,
    billingIntervalCount: row.billing_interval_count,
    trialDurationDays: row.trial_duration_days,
    availableFrom: row.available_from,
    availableUntil: row.available_until,
    accessType: row.access_type,
    accessDurationDays: row.access_duration_days,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Column values for the fields each type uses; the rest stay NULL. */
function columnValues(type: OfferingType, input: OfferingInput) {
  const isTrial = type === 'FREE_TRIAL';
  const isSubscription = type === 'SUBSCRIPTION';
  const isOneTime = type === 'ONE_TIME';
  return [
    input.name,
    input.description,
    isSubscription ? null : input.category,
    JSON.stringify(input.features),
    isTrial ? null : input.price,
    isSubscription ? input.billingIntervalUnit : null,
    isSubscription ? input.billingIntervalCount : null,
    isTrial ? TRIAL_DAYS : null,
    isTrial ? input.availableFrom : null,
    isTrial ? input.availableUntil : null,
    isOneTime ? input.accessType : null,
    isOneTime && input.accessType === 'FIXED_DURATION' ? input.accessDurationDays : null,
    input.status,
  ];
}

export function createOfferingsRepository(pool: Pool | null) {
  function requirePool(): Pool {
    if (!pool) {
      throw new ServiceUnavailableError('Offerings require a database connection.');
    }
    return pool;
  }

  async function findMemberRole(businessId: string, userId: string): Promise<string | null> {
    const res = await requirePool().query(
      `SELECT role FROM business_members
       WHERE business_id = $1 AND user_id = $2 AND is_active = TRUE LIMIT 1`,
      [businessId, userId],
    );
    return res.rows[0]?.role ?? null;
  }

  async function list(businessId: string, type: OfferingType, query: ListQuery) {
    const params: unknown[] = [businessId, type];
    const where = ['business_id = $1', 'offering_type = $2'];
    if (query.status) {
      params.push(query.status);
      where.push(`status = $${params.length}`);
    } else {
      where.push(`status <> 'ARCHIVED'`);
    }
    if (query.search) {
      params.push(`%${query.search.replace(/[\\%_]/g, '\\$&')}%`);
      const p = `$${params.length}`;
      where.push(`(name ILIKE ${p} OR description ILIKE ${p} OR category ILIKE ${p})`);
    }
    const filter = where.join(' AND ');

    const [count, rows, categories] = await Promise.all([
      requirePool().query(`SELECT COUNT(*)::int AS total FROM business_offerings WHERE ${filter}`, params),
      requirePool().query(
        `SELECT ${COLUMNS} FROM business_offerings WHERE ${filter}
         ORDER BY created_at DESC, id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, query.limit, (query.page - 1) * query.limit],
      ),
      requirePool().query(
        `SELECT DISTINCT category FROM business_offerings
         WHERE business_id = $1 AND category IS NOT NULL ORDER BY category`,
        [businessId],
      ),
    ]);
    return {
      total: count.rows[0].total as number,
      items: rows.rows.map(toOffering),
      categories: categories.rows.map((r) => r.category as string),
    };
  }

  async function find(
    businessId: string,
    type: OfferingType,
    id: string,
    client?: PoolClient,
  ): Promise<Offering | null> {
    const res = await (client ?? requirePool()).query(
      `SELECT ${COLUMNS} FROM business_offerings
       WHERE id = $1 AND business_id = $2 AND offering_type = $3${client ? ' FOR UPDATE' : ''}`,
      [id, businessId, type],
    );
    return res.rows[0] ? toOffering(res.rows[0]) : null;
  }

  async function insert(
    businessId: string,
    userId: string,
    type: OfferingType,
    input: OfferingInput,
  ): Promise<string> {
    const id = crypto.randomUUID();
    await requirePool().query(
      `INSERT INTO business_offerings
         (id, business_id, offering_type, created_by, name, description, category, features, price,
          billing_interval_unit, billing_interval_count, trial_duration_days, available_from,
          available_until, access_type, access_duration_days, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [id, businessId, type, userId, ...columnValues(type, input)],
    );
    return id;
  }

  /** Locks the row, and records the old price whenever price or interval changes. */
  async function update(
    businessId: string,
    userId: string,
    type: OfferingType,
    id: string,
    build: (current: Offering) => OfferingInput,
  ): Promise<boolean> {
    const client = await requirePool().connect();
    try {
      await client.query('BEGIN');
      const current = await find(businessId, type, id, client);
      if (!current) {
        await client.query('ROLLBACK');
        return false;
      }
      const input = build(current);
      const priceChanged =
        current.price !== null &&
        (current.price !== input.price ||
          (type === 'SUBSCRIPTION' &&
            (current.billingIntervalUnit !== input.billingIntervalUnit ||
              current.billingIntervalCount !== input.billingIntervalCount)));
      if (priceChanged) {
        await client.query(
          `INSERT INTO business_offering_price_history
             (id, offering_id, price, currency, billing_interval_unit, billing_interval_count, changed_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            crypto.randomUUID(),
            id,
            current.price,
            current.currency,
            current.billingIntervalUnit,
            current.billingIntervalCount,
            userId,
          ],
        );
      }
      await client.query(
        `UPDATE business_offerings SET
           name = $2, description = $3, category = $4, features = $5, price = $6,
           billing_interval_unit = $7, billing_interval_count = $8, trial_duration_days = $9,
           available_from = $10, available_until = $11, access_type = $12,
           access_duration_days = $13, status = $14, updated_at = NOW()
         WHERE id = $1`,
        [id, ...columnValues(type, input)],
      );
      await client.query('COMMIT');
      return true;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async function setStatus(businessId: string, type: OfferingType, id: string, status: OfferingStatus) {
    const res = await requirePool().query(
      `UPDATE business_offerings SET status = $4, updated_at = NOW()
       WHERE id = $1 AND business_id = $2 AND offering_type = $3`,
      [id, businessId, type, status],
    );
    return Boolean(res.rowCount);
  }

  async function setImage(businessId: string, type: OfferingType, id: string, url: string | null) {
    await requirePool().query(
      `UPDATE business_offerings SET image_url = $4, updated_at = NOW()
       WHERE id = $1 AND business_id = $2 AND offering_type = $3`,
      [id, businessId, type, url],
    );
  }

  async function remove(businessId: string, type: OfferingType, id: string): Promise<void> {
    await requirePool().query(
      `DELETE FROM business_offerings WHERE id = $1 AND business_id = $2 AND offering_type = $3`,
      [id, businessId, type],
    );
  }

  return { findMemberRole, list, find, insert, update, setStatus, setImage, remove };
}

export type OfferingsRepository = ReturnType<typeof createOfferingsRepository>;
