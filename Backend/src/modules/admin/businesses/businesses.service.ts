import crypto from 'crypto';
import type { Pool } from 'pg';
import { NotFoundError } from '../../../utils/app-error';
import type { AuthenticatedContext } from '../../auth/types/auth.types';
import { invalidateBusinessDashboardCache } from '../../admin-dashboard/admin-dashboard.cache';
import { notifyBusinessStatusChanged } from '../../notifications/notification-events.service';
import type {
  ListBusinessesQuery,
  UpdateBusinessStatusInput,
} from './businesses.validation';

export type ManagedBusinessStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';

export interface BusinessStatsDto {
  total: number;
  active: number;
  inactive: number;
  suspended: number;
}

export interface BusinessListItemDto {
  id: string;
  companyName: string;
  email: string;
  phone: string;
  businessType: string;
  subscriptionPlan: string | null;
  subscriptionStatus: string | null;
  registrationDate: string;
  status: ManagedBusinessStatus;
}

export interface BusinessListResponseDto {
  businesses: BusinessListItemDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: BusinessStatsDto;
}

export interface BusinessDetailsDto {
  id: string;
  companyName: string;
  email: string;
  phone: string;
  businessType: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string | null;
  gstin: string | null;
  status: ManagedBusinessStatus;
  registrationDate: string;
  updatedAt: string;
  owner: {
    id: string;
    fullName: string;
    email: string;
    phoneNumber: string;
    createdAt: string;
  } | null;
}

export interface BusinessSubscriptionDto {
  id: string;
  planName: string;
  status: 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED';
  billingCycle: 'MONTHLY' | 'YEARLY';
  startDate: string;
  endDate: string | null;
  nextRenewalDate: string | null;
  amount: number;
  currency: 'INR';
}

export interface BusinessActivityItemDto {
  id: string;
  type:
    | 'BUSINESS_REGISTERED'
    | 'SUBSCRIPTION_CREATED'
    | 'SUBSCRIPTION_RENEWED'
    | 'PAYMENT_SUCCESSFUL'
    | 'PAYMENT_FAILED'
    | 'BUSINESS_SUSPENDED'
    | 'BUSINESS_ACTIVATED'
    | 'BUSINESS_DEACTIVATED';
  description: string;
  reason: string | null;
  performedBy: string | null;
  occurredAt: string;
}

export interface BusinessRegistrationHistoryDto {
  businessId: string;
  companyName: string;
  businessRegistrationDate: string;
  accountCreationDate: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
  authProvider: string | null;
  isEmailVerified: boolean;
  events: BusinessActivityItemDto[];
}

const SORT_COLUMN_MAP: Record<ListBusinessesQuery['sortBy'], string> = {
  createdAt: 'b.created_at',
  name: 'LOWER(b.name)',
  email: 'LOWER(b.email)',
  status: 'b.status',
};

function toNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.length > 0) return new Date(val).toISOString();
  return new Date().toISOString();
}

function computeNextRenewalDate(
  startDate: Date,
  endDate: Date | null,
  billingCycle: string,
  status: string,
): string | null {
  if (status !== 'ACTIVE') return null;
  if (endDate) return endDate.toISOString();
  const next = new Date(startDate.getTime());
  if (billingCycle === 'YEARLY') {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next.toISOString();
}

export function createAdminBusinessesService(pool: Pool | null) {
  function assertPool(): Pool {
    if (!pool) {
      throw new Error('PostgreSQL connection pool is required for Business Management APIs.');
    }
    return pool;
  }

  async function ensureBusinessExists(businessId: string): Promise<void> {
    const pg = assertPool();
    const check = await pg.query('SELECT id FROM businesses WHERE id = $1 LIMIT 1', [businessId]);
    if (check.rows.length === 0) {
      throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
    }
  }

  async function getStats(): Promise<BusinessStatsDto> {
    const pg = assertPool();
    const res = await pg.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active,
        COUNT(*) FILTER (WHERE status IN ('INACTIVE', 'PENDING_VERIFICATION'))::int AS inactive,
        COUNT(*) FILTER (WHERE status = 'SUSPENDED')::int AS suspended
      FROM businesses
    `);
    const row = res.rows[0] ?? {};
    return {
      total: toNumber(row.total),
      active: toNumber(row.active),
      inactive: toNumber(row.inactive),
      suspended: toNumber(row.suspended),
    };
  }

  async function listBusinesses(query: ListBusinessesQuery): Promise<BusinessListResponseDto> {
    const pg = assertPool();

    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      whereClauses.push(`(b.name ILIKE $${idx} OR b.email ILIKE $${idx})`);
    }

    if (query.status && query.status !== 'ALL') {
      if (query.status === 'INACTIVE') {
        whereClauses.push(`b.status IN ('INACTIVE', 'PENDING_VERIFICATION')`);
      } else {
        params.push(query.status);
        whereClauses.push(`b.status = $${params.length}`);
      }
    }

    if (query.startDate) {
      params.push(`${query.startDate}T00:00:00.000Z`);
      whereClauses.push(`b.created_at >= $${params.length}::timestamptz`);
    }

    if (query.endDate) {
      params.push(`${query.endDate}T23:59:59.999Z`);
      whereClauses.push(`b.created_at <= $${params.length}::timestamptz`);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const sortColumn = SORT_COLUMN_MAP[query.sortBy] ?? 'b.created_at';
    const sortDir = query.sortOrder === 'asc' ? 'ASC' : 'DESC';
    const offset = (query.page - 1) * query.limit;

    const countParams = [...params];
    const listParams = [...params, query.limit, offset];

    const [stats, countRes, listRes] = await Promise.all([
      getStats(),
      pg.query(`SELECT COUNT(*)::int AS total FROM businesses b ${whereSql}`, countParams),
      pg.query(
        `
        SELECT
          b.id,
          b.name,
          b.email,
          b.phone,
          b.business_type,
          b.status,
          b.created_at,
          latest_sub.plan_name AS subscription_plan,
          latest_sub.status AS subscription_status
        FROM businesses b
        LEFT JOIN LATERAL (
          SELECT p.name AS plan_name, s.status AS status
          FROM subscriptions s
          JOIN plans p ON p.id = s.plan_id
          WHERE s.business_id = b.id
          ORDER BY s.created_at DESC
          LIMIT 1
        ) latest_sub ON TRUE
        ${whereSql}
        ORDER BY ${sortColumn} ${sortDir}, b.created_at DESC
        LIMIT $${listParams.length - 1} OFFSET $${listParams.length}
        `,
        listParams,
      ),
    ]);

    const total = toNumber(countRes.rows[0]?.total ?? 0);
    const totalPages = Math.max(Math.ceil(total / query.limit), 1);

    return {
      businesses: listRes.rows.map((row) => ({
        id: String(row.id),
        companyName: String(row.name),
        email: String(row.email),
        phone: String(row.phone),
        businessType: String(row.business_type),
        subscriptionPlan: row.subscription_plan ? String(row.subscription_plan) : null,
        subscriptionStatus: row.subscription_status ? String(row.subscription_status) : null,
        registrationDate: toIso(row.created_at),
        status: String(row.status) as ManagedBusinessStatus,
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
      stats,
    };
  }

  async function getBusinessById(businessId: string): Promise<BusinessDetailsDto> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT
        b.*,
        u.id AS owner_id,
        u.full_name AS owner_full_name,
        u.email AS owner_email,
        u.phone_number AS owner_phone,
        u.created_at AS owner_created_at
      FROM businesses b
      LEFT JOIN LATERAL (
        SELECT u2.*
        FROM business_members bm
        JOIN users u2 ON u2.id = bm.user_id
        WHERE bm.business_id = b.id AND bm.is_active = TRUE
        ORDER BY CASE bm.role WHEN 'OWNER' THEN 0 WHEN 'ADMIN' THEN 1 ELSE 2 END, bm.created_at ASC
        LIMIT 1
      ) u ON TRUE
      WHERE b.id = $1
      LIMIT 1
      `,
      [businessId],
    );

    if (res.rows.length === 0) {
      throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
    }

    const row = res.rows[0];
    return {
      id: String(row.id),
      companyName: String(row.name),
      email: String(row.email),
      phone: String(row.phone),
      businessType: String(row.business_type),
      address: String(row.address),
      city: String(row.city),
      state: String(row.state),
      country: String(row.country),
      // Postal code is not yet stored on the businesses table
      postalCode: null,
      gstin: row.gstin ? String(row.gstin) : null,
      status: String(row.status) as ManagedBusinessStatus,
      registrationDate: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
      owner: row.owner_id
        ? {
            id: String(row.owner_id),
            fullName: String(row.owner_full_name),
            email: String(row.owner_email),
            phoneNumber: String(row.owner_phone),
            createdAt: toIso(row.owner_created_at),
          }
        : null,
    };
  }

  async function getBusinessSubscription(
    businessId: string,
  ): Promise<BusinessSubscriptionDto | null> {
    const pg = assertPool();
    await ensureBusinessExists(businessId);

    const res = await pg.query(
      `
      SELECT
        s.id,
        p.name AS plan_name,
        s.status,
        s.billing_cycle,
        s.start_date,
        s.end_date,
        s.amount
      FROM subscriptions s
      JOIN plans p ON p.id = s.plan_id
      WHERE s.business_id = $1
      ORDER BY s.created_at DESC
      LIMIT 1
      `,
      [businessId],
    );

    if (res.rows.length === 0) return null;

    const row = res.rows[0];
    const startDate = row.start_date instanceof Date ? row.start_date : new Date(String(row.start_date));
    const endDate = row.end_date
      ? row.end_date instanceof Date
        ? row.end_date
        : new Date(String(row.end_date))
      : null;

    return {
      id: String(row.id),
      planName: String(row.plan_name),
      status: String(row.status) as BusinessSubscriptionDto['status'],
      billingCycle: String(row.billing_cycle) as BusinessSubscriptionDto['billingCycle'],
      startDate: startDate.toISOString(),
      endDate: endDate ? endDate.toISOString() : null,
      nextRenewalDate: computeNextRenewalDate(
        startDate,
        endDate,
        String(row.billing_cycle),
        String(row.status),
      ),
      amount: toNumber(row.amount),
      currency: 'INR',
    };
  }

  async function getBusinessActivity(businessId: string): Promise<BusinessActivityItemDto[]> {
    const pg = assertPool();

    const bizRes = await pg.query(
      `
      SELECT b.id, b.name, b.created_at, u.email AS owner_email
      FROM businesses b
      LEFT JOIN LATERAL (
        SELECT u2.email
        FROM business_members bm
        JOIN users u2 ON u2.id = bm.user_id
        WHERE bm.business_id = b.id
        ORDER BY CASE bm.role WHEN 'OWNER' THEN 0 ELSE 1 END, bm.created_at ASC
        LIMIT 1
      ) u ON TRUE
      WHERE b.id = $1
      LIMIT 1
      `,
      [businessId],
    );

    if (bizRes.rows.length === 0) {
      throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
    }

    const biz = bizRes.rows[0];
    const [subRes, payRes, auditRes] = await Promise.all([
      pg.query(
        `
        SELECT s.id, p.name AS plan_name, s.billing_cycle, s.status, s.created_at
        FROM subscriptions s
        JOIN plans p ON p.id = s.plan_id
        WHERE s.business_id = $1
        ORDER BY s.created_at DESC
        LIMIT 25
        `,
        [businessId],
      ),
      pg.query(
        `
        SELECT id, transaction_id, plan_name, amount, status, COALESCE(paid_at, created_at) AS event_at
        FROM payments
        WHERE business_id = $1 AND status IN ('SUCCESS', 'FAILED')
        ORDER BY COALESCE(paid_at, created_at) DESC
        LIMIT 25
        `,
        [businessId],
      ),
      pg.query(
        `
        SELECT id, action, description, reason, actor_email, created_at
        FROM audit_logs
        WHERE entity_type = 'BUSINESS' AND entity_id = $1
        ORDER BY created_at DESC
        LIMIT 50
        `,
        [businessId],
      ),
    ]);

    const events: BusinessActivityItemDto[] = [
      {
        id: `reg-${biz.id}`,
        type: 'BUSINESS_REGISTERED',
        description: `${biz.name} was registered on BillSphere.`,
        reason: null,
        performedBy: biz.owner_email ? String(biz.owner_email) : null,
        occurredAt: toIso(biz.created_at),
      },
    ];

    for (const sub of subRes.rows) {
      events.push({
        id: `sub-${sub.id}`,
        type: 'SUBSCRIPTION_CREATED',
        description: `Subscribed to ${sub.plan_name} (${String(sub.billing_cycle).toLowerCase()}).`,
        reason: null,
        performedBy: null,
        occurredAt: toIso(sub.created_at),
      });
    }

    for (const pay of payRes.rows) {
      const isSuccess = pay.status === 'SUCCESS';
      events.push({
        id: `pay-${pay.id}`,
        type: isSuccess ? 'PAYMENT_SUCCESSFUL' : 'PAYMENT_FAILED',
        description: isSuccess
          ? `Payment ${pay.transaction_id} succeeded for ${pay.plan_name} (₹${toNumber(pay.amount).toLocaleString('en-IN')}).`
          : `Payment ${pay.transaction_id} failed for ${pay.plan_name} (₹${toNumber(pay.amount).toLocaleString('en-IN')}).`,
        reason: null,
        performedBy: null,
        occurredAt: toIso(pay.event_at),
      });
    }

    for (const log of auditRes.rows) {
      const action = String(log.action);
      const type: BusinessActivityItemDto['type'] =
        action === 'BUSINESS_SUSPENDED'
          ? 'BUSINESS_SUSPENDED'
          : action === 'BUSINESS_ACTIVATED'
            ? 'BUSINESS_ACTIVATED'
            : action === 'BUSINESS_DEACTIVATED'
              ? 'BUSINESS_DEACTIVATED'
              : action === 'SUBSCRIPTION_RENEWED'
                ? 'SUBSCRIPTION_RENEWED'
                : 'BUSINESS_REGISTERED';

      events.push({
        id: `audit-${log.id}`,
        type,
        description: String(log.description),
        reason: log.reason ? String(log.reason) : null,
        performedBy: log.actor_email ? String(log.actor_email) : null,
        occurredAt: toIso(log.created_at),
      });
    }

    return events.sort(
      (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
    );
  }

  async function getRegistrationHistory(
    businessId: string,
  ): Promise<BusinessRegistrationHistoryDto> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT
        b.id,
        b.name,
        b.created_at AS business_created_at,
        u.full_name AS owner_name,
        u.email AS owner_email,
        u.created_at AS account_created_at,
        u.auth_provider,
        u.is_email_verified
      FROM businesses b
      LEFT JOIN LATERAL (
        SELECT u2.*
        FROM business_members bm
        JOIN users u2 ON u2.id = bm.user_id
        WHERE bm.business_id = b.id
        ORDER BY CASE bm.role WHEN 'OWNER' THEN 0 ELSE 1 END, bm.created_at ASC
        LIMIT 1
      ) u ON TRUE
      WHERE b.id = $1
      LIMIT 1
      `,
      [businessId],
    );

    if (res.rows.length === 0) {
      throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
    }

    const row = res.rows[0];
    const allActivity = await getBusinessActivity(businessId);
    const registrationEvents = allActivity.filter(
      (e) =>
        e.type === 'BUSINESS_REGISTERED' ||
        e.type === 'BUSINESS_SUSPENDED' ||
        e.type === 'BUSINESS_ACTIVATED' ||
        e.type === 'BUSINESS_DEACTIVATED',
    );

    return {
      businessId: String(row.id),
      companyName: String(row.name),
      businessRegistrationDate: toIso(row.business_created_at),
      accountCreationDate: row.account_created_at ? toIso(row.account_created_at) : null,
      ownerName: row.owner_name ? String(row.owner_name) : null,
      ownerEmail: row.owner_email ? String(row.owner_email) : null,
      authProvider: row.auth_provider ? String(row.auth_provider) : null,
      isEmailVerified: Boolean(row.is_email_verified),
      events: registrationEvents,
    };
  }

  async function updateBusinessStatus(
    businessId: string,
    input: UpdateBusinessStatusInput,
    actor: AuthenticatedContext,
  ): Promise<BusinessDetailsDto> {
    const pg = assertPool();
    const client = await pg.connect();
    let existingPrevStatus = '';
    let existingBusinessName = '';

    try {
      await client.query('BEGIN');

      const existingRes = await client.query(
        'SELECT id, name, status FROM businesses WHERE id = $1 FOR UPDATE',
        [businessId],
      );

      if (existingRes.rows.length === 0) {
        throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
      }

      const existing = existingRes.rows[0];
      const previousStatus = String(existing.status);
      existingPrevStatus = previousStatus;
      const businessName = String(existing.name);
      existingBusinessName = businessName;

      await client.query(
        'UPDATE businesses SET status = $1, updated_at = NOW() WHERE id = $2',
        [input.status, businessId],
      );

      const action =
        input.status === 'SUSPENDED'
          ? 'BUSINESS_SUSPENDED'
          : input.status === 'ACTIVE'
            ? 'BUSINESS_ACTIVATED'
            : 'BUSINESS_DEACTIVATED';

      const description =
        input.status === 'SUSPENDED'
          ? `${businessName} was suspended by administrator.`
          : input.status === 'ACTIVE'
            ? `${businessName} was activated by administrator.`
            : `${businessName} was marked inactive by administrator.`;

      await client.query(
        `
        INSERT INTO audit_logs (
          id, actor_user_id, actor_email, entity_type, entity_id,
          action, description, reason, metadata, created_at
        ) VALUES ($1, $2, $3, 'BUSINESS', $4, $5, $6, $7, $8::jsonb, NOW())
        `,
        [
          crypto.randomUUID(),
          actor.userId,
          actor.email,
          businessId,
          action,
          description,
          input.reason ?? null,
          JSON.stringify({ previousStatus, nextStatus: input.status }),
        ],
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    // Invalidate dashboard cache only after the transaction commits
    await invalidateBusinessDashboardCache();

    const updated = await getBusinessById(businessId);
    void notifyBusinessStatusChanged({
      businessId: updated.id,
      businessName: existingBusinessName,
      businessEmail: updated.email,
      previousStatus: existingPrevStatus,
      nextStatus: input.status,
      reason: input.reason ?? null,
    });

    return updated;
  }

  return {
    getStats,
    listBusinesses,
    getBusinessById,
    getBusinessSubscription,
    getBusinessActivity,
    getRegistrationHistory,
    updateBusinessStatus,
  };
}

export type AdminBusinessesService = ReturnType<typeof createAdminBusinessesService>;
