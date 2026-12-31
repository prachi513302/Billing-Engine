import crypto from 'crypto';
import type { Pool, QueryResultRow } from 'pg';
import { ServiceUnavailableError } from '../../utils/app-error';
import { assertCustomerCapacity } from '../plan-change/entitlements';
import type { OfferingType } from '../offerings/offerings.validator';

export interface WhyChooseUsItem {
  title: string;
  description: string;
}

export interface SocialLinks {
  website?: string;
  linkedin?: string;
  twitter?: string;
  instagram?: string;
  facebook?: string;
}

export interface StoreBusinessRow {
  id: string;
  slug: string;
  name: string;
  email: string;
  phone: string;
  businessType: string;
  country: string;
  state: string;
  city: string;
  address: string;
  status: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';
  isPublicWebsiteEnabled: boolean;
  logoUrl: string | null;
  bannerUrl: string | null;
  tagline: string | null;
  description: string | null;
  mission: string | null;
  vision: string | null;
  workingHours: string | null;
  socialLinks: SocialLinks;
  whyChooseUs: WhyChooseUsItem[];
}

export interface PublicOfferingDto {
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
  accessType: 'LIFETIME' | 'FIXED_DURATION' | 'SERVICE_DELIVERY' | null;
  accessDurationDays: number | null;
  updatedAt: string;
}

export interface CustomerTrialRecord {
  id: string;
  offeringId: string;
  offeringName: string;
  trialDays: number;
  startedAt: string;
  endsAt: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CONVERTED' | 'CANCELLED';
}

const OFFERING_COLUMNS = `
  id, offering_type, name, description, category, features, image_url, price, currency,
  billing_interval_unit, billing_interval_count, trial_duration_days,
  TO_CHAR(available_from, 'YYYY-MM-DD') AS available_from,
  TO_CHAR(available_until, 'YYYY-MM-DD') AS available_until,
  access_type, access_duration_days, updated_at
`;

const ACTIVE_OFFERING_FILTER = `
  status = 'ACTIVE'
  AND (
    offering_type <> 'FREE_TRIAL'
    OR (
      (available_from IS NULL OR available_from <= CURRENT_DATE)
      AND (available_until IS NULL OR available_until >= CURRENT_DATE)
    )
  )
`;

function sanitizeSocialLinks(raw: unknown): SocialLinks {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const out: SocialLinks = {};
  for (const key of ['website', 'linkedin', 'twitter', 'instagram', 'facebook'] as const) {
    const val = source[key];
    if (typeof val === 'string' && val.trim().length > 0 && /^https?:\/\//i.test(val.trim())) {
      out[key] = val.trim();
    }
  }
  return out;
}

function sanitizeWhyChooseUs(raw: unknown): WhyChooseUsItem[] {
  if (!Array.isArray(raw)) return [];
  const items: WhyChooseUsItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const title = typeof (entry as Record<string, unknown>).title === 'string'
      ? String((entry as Record<string, unknown>).title).trim()
      : '';
    const description = typeof (entry as Record<string, unknown>).description === 'string'
      ? String((entry as Record<string, unknown>).description).trim()
      : '';
    if (title) {
      items.push({ title, description });
    }
  }
  return items;
}

function mapBusinessRow(row: QueryResultRow): StoreBusinessRow {
  return {
    id: row.id as string,
    slug: (row.slug as string) ?? '',
    name: row.name as string,
    email: row.email as string,
    phone: row.phone as string,
    businessType: row.business_type as string,
    country: (row.country as string) ?? '',
    state: (row.state as string) ?? '',
    city: (row.city as string) ?? '',
    address: (row.address as string) ?? '',
    status: row.status as 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED',
    isPublicWebsiteEnabled: row.is_public_website_enabled !== false,
    logoUrl: (row.logo_url as string | null) ?? null,
    bannerUrl: (row.banner_url as string | null) ?? null,
    tagline: (row.tagline as string | null) ?? null,
    description: (row.description as string | null) ?? null,
    mission: (row.mission as string | null) ?? null,
    vision: (row.vision as string | null) ?? null,
    workingHours: (row.working_hours as string | null) ?? null,
    socialLinks: sanitizeSocialLinks(row.social_links),
    whyChooseUs: sanitizeWhyChooseUs(row.why_choose_us),
  };
}

function mapOfferingRow(row: QueryResultRow): PublicOfferingDto {
  return {
    id: row.id as string,
    type: row.offering_type as OfferingType,
    name: row.name as string,
    description: (row.description as string) ?? '',
    category: (row.category as string | null) ?? null,
    features: Array.isArray(row.features) ? row.features.map(String) : [],
    imageUrl: (row.image_url as string | null) ?? null,
    price: row.price === null || row.price === undefined ? null : Number(row.price),
    currency: (row.currency as string) ?? 'INR',
    billingIntervalUnit: (row.billing_interval_unit as 'MONTH' | 'YEAR' | null) ?? null,
    billingIntervalCount:
      row.billing_interval_count === null || row.billing_interval_count === undefined
        ? null
        : Number(row.billing_interval_count),
    trialDurationDays:
      row.trial_duration_days === null || row.trial_duration_days === undefined
        ? null
        : Number(row.trial_duration_days),
    availableFrom: (row.available_from as string | null) ?? null,
    availableUntil: (row.available_until as string | null) ?? null,
    accessType: (row.access_type as PublicOfferingDto['accessType']) ?? null,
    accessDurationDays:
      row.access_duration_days === null || row.access_duration_days === undefined
        ? null
        : Number(row.access_duration_days),
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

function mapTrialRow(row: QueryResultRow): CustomerTrialRecord {
  return {
    id: row.id as string,
    offeringId: row.offering_id as string,
    offeringName: row.offering_name_snapshot as string,
    trialDays: Number(row.trial_days),
    startedAt:
      row.started_at instanceof Date ? row.started_at.toISOString() : String(row.started_at),
    endsAt: row.ends_at instanceof Date ? row.ends_at.toISOString() : String(row.ends_at),
    status: row.status as CustomerTrialRecord['status'],
  };
}

export function createStorefrontRepository(pool: Pool | null) {
  function requirePool(): Pool {
    if (!pool) {
      throw new ServiceUnavailableError('Storefront requires a database connection.');
    }
    return pool;
  }

  async function findBusinessBySlug(slug: string): Promise<StoreBusinessRow | null> {
    const res = await requirePool().query(
      `
      SELECT id, slug, name, email, phone, business_type, country, state, city, address, status,
             is_public_website_enabled, logo_url, banner_url, tagline, description, mission, vision,
             working_hours, social_links, why_choose_us
      FROM businesses
      WHERE LOWER(slug) = $1
      LIMIT 1
      `,
      [slug.trim().toLowerCase()],
    );
    return res.rows[0] ? mapBusinessRow(res.rows[0]) : null;
  }

  async function listPublicOfferings(
    businessId: string,
    options: {
      types: OfferingType[];
      search?: string;
      category?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<{ total: number; items: PublicOfferingDto[]; categories: string[] }> {
    const params: unknown[] = [businessId, options.types];
    const where = ['business_id = $1', 'offering_type = ANY($2)', ACTIVE_OFFERING_FILTER];

    if (options.search) {
      params.push(`%${options.search.replace(/[\\%_]/g, '\\$&')}%`);
      const p = `$${params.length}`;
      where.push(`(name ILIKE ${p} OR description ILIKE ${p} OR COALESCE(category, '') ILIKE ${p})`);
    }

    if (options.category) {
      params.push(options.category.trim().toLowerCase());
      where.push(`LOWER(COALESCE(category, '')) = $${params.length}`);
    }

    const filter = where.join(' AND ');
    const page = options.page ?? 1;
    const limit = options.limit ?? 50;
    const offset = (page - 1) * limit;

    const [countRes, rowsRes, catRes] = await Promise.all([
      requirePool().query(
        `SELECT COUNT(*)::int AS total FROM business_offerings WHERE ${filter}`,
        params,
      ),
      requirePool().query(
        `SELECT ${OFFERING_COLUMNS}
         FROM business_offerings
         WHERE ${filter}
         ORDER BY
           CASE offering_type WHEN 'FREE_TRIAL' THEN 1 WHEN 'SUBSCRIPTION' THEN 2 ELSE 3 END,
           COALESCE(price, 0) ASC,
           created_at DESC,
           id ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      requirePool().query(
        `SELECT DISTINCT category
         FROM business_offerings
         WHERE business_id = $1
           AND offering_type = ANY($2)
           AND ${ACTIVE_OFFERING_FILTER}
           AND category IS NOT NULL
           AND TRIM(category) <> ''
         ORDER BY category ASC`,
        [businessId, options.types],
      ),
    ]);

    return {
      total: Number(countRes.rows[0]?.total ?? 0),
      items: rowsRes.rows.map(mapOfferingRow),
      categories: catRes.rows.map((r) => String(r.category)),
    };
  }

  /**
   * Companies that bought the billing engine (a successful platform payment or a
   * running platform subscription), with their plans. A company with none is kept.
   */
  async function listDirectory() {
    const res = await requirePool().query(
      `SELECT b.slug, b.name AS business_name, b.city, b.logo_url, b.tagline,
              o.id, o.name, o.category, o.offering_type, o.price,
              o.billing_interval_unit, o.billing_interval_count
       FROM businesses b
       LEFT JOIN (
         SELECT * FROM business_offerings
         WHERE ${ACTIVE_OFFERING_FILTER}
           AND (offering_type = 'FREE_TRIAL' OR (currency = 'INR' AND price >= 1))
       ) o ON o.business_id = b.id
       WHERE b.status = 'ACTIVE'
         AND b.is_public_website_enabled IS NOT FALSE
         AND COALESCE(b.slug, '') <> ''
         AND (
           EXISTS (SELECT 1 FROM payments p WHERE p.business_id = b.id AND p.status = 'SUCCESS')
           OR EXISTS (
             SELECT 1 FROM subscriptions s
             WHERE s.business_id = b.id AND s.customer_id IS NULL AND s.status = 'ACTIVE'
               AND (s.end_date IS NULL OR s.end_date > NOW())
           )
         )
       ORDER BY LOWER(b.name), b.slug, o.price, o.id`,
    );
    return res.rows;
  }

  async function findPublicOfferingById(
    businessId: string,
    offeringId: string,
  ): Promise<PublicOfferingDto | null> {
    const res = await requirePool().query(
      `SELECT ${OFFERING_COLUMNS}
       FROM business_offerings
       WHERE id = $1
         AND business_id = $2
         AND ${ACTIVE_OFFERING_FILTER}
       LIMIT 1`,
      [offeringId, businessId],
    );
    return res.rows[0] ? mapOfferingRow(res.rows[0]) : null;
  }

  async function createContactSubmission(data: {
    businessId: string;
    fullName: string;
    email: string;
    phone?: string;
    subject?: string;
    message: string;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<{ id: string; createdAt: string }> {
    const id = crypto.randomUUID();
    const res = await requirePool().query(
      `INSERT INTO business_contact_submissions
         (id, business_id, full_name, email, phone, subject, message, status, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'NEW', $8, $9)
       RETURNING id, created_at`,
      [
        id,
        data.businessId,
        data.fullName,
        data.email,
        data.phone ?? null,
        data.subject ?? null,
        data.message,
        data.ipAddress ? data.ipAddress.slice(0, 64) : null,
        data.userAgent ? data.userAgent.slice(0, 512) : null,
      ],
    );
    const row = res.rows[0];
    return {
      id: row.id as string,
      createdAt:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
  }

  /** Refuses a new customer beyond the business's plan limit. */
  async function assertCapacity(businessId: string, userId: string | null): Promise<void> {
    await assertCustomerCapacity(requirePool(), businessId, userId);
  }

  async function linkBusinessCustomer(businessId: string, userId: string): Promise<void> {
    await assertCapacity(businessId, userId);
    await requirePool().query(
      `INSERT INTO storefront_customers (id, business_id, user_id, status)
       VALUES ($1, $2, $3, 'ACTIVE')
       ON CONFLICT (business_id, user_id) DO NOTHING`,
      [crypto.randomUUID(), businessId, userId],
    );
  }

  async function findTrial(
    businessId: string,
    customerUserId: string,
    offeringId: string,
  ): Promise<CustomerTrialRecord | null> {
    const res = await requirePool().query(
      `SELECT id, offering_id, offering_name_snapshot, trial_days, started_at, ends_at, status
       FROM customer_offering_trials
       WHERE business_id = $1 AND customer_user_id = $2 AND offering_id = $3
       LIMIT 1`,
      [businessId, customerUserId, offeringId],
    );
    return res.rows[0] ? mapTrialRow(res.rows[0]) : null;
  }

  async function createTrial(data: {
    businessId: string;
    customerUserId: string;
    offeringId: string;
    offeringName: string;
    trialDays: number;
    startedAt: Date;
    endsAt: Date;
  }): Promise<CustomerTrialRecord> {
    const id = crypto.randomUUID();
    const res = await requirePool().query(
      `INSERT INTO customer_offering_trials
         (id, business_id, customer_user_id, offering_id, offering_name_snapshot, trial_days, started_at, ends_at, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE')
       RETURNING id, offering_id, offering_name_snapshot, trial_days, started_at, ends_at, status`,
      [
        id,
        data.businessId,
        data.customerUserId,
        data.offeringId,
        data.offeringName,
        data.trialDays,
        data.startedAt,
        data.endsAt,
      ],
    );
    return mapTrialRow(res.rows[0]);
  }

  async function listCustomerTrials(
    businessId: string,
    customerUserId: string,
  ): Promise<CustomerTrialRecord[]> {
    const res = await requirePool().query(
      `SELECT id, offering_id, offering_name_snapshot, trial_days, started_at, ends_at, status
       FROM customer_offering_trials
       WHERE business_id = $1 AND customer_user_id = $2
       ORDER BY created_at DESC`,
      [businessId, customerUserId],
    );
    return res.rows.map(mapTrialRow);
  }

  return {
    findBusinessBySlug,
    listPublicOfferings,
    findPublicOfferingById,
    listDirectory,
    createContactSubmission,
    assertCapacity,
    linkBusinessCustomer,
    findTrial,
    createTrial,
    listCustomerTrials,
  };
}

export type StorefrontRepository = ReturnType<typeof createStorefrontRepository>;
