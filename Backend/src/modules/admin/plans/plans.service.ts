import crypto from 'crypto';
import type { Pool, QueryResultRow } from 'pg';
import { BadRequestError, ConflictError, NotFoundError } from '../../../utils/app-error';
import type { AuthenticatedContext } from '../../auth/types/auth.types';
import {
  PLAN_FEATURE_KEYS,
  type CreatePlanInput,
  type ListPlansQuery,
  type PlanFeatures,
  type UpdatePlanInput,
  type UpdatePlanStatusInput,
} from './plans.validation';

export type PlanStatus = 'ACTIVE' | 'INACTIVE';

export interface PlanDto {
  id: string;
  name: string;
  displayName: string;
  description: string;
  businessCategory: string;
  status: PlanStatus;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  allowMonthly: boolean;
  allowAnnual: boolean;
  trialDays: number;
  maxUsers: number | null;
  maxClients: number | null;
  maxInvoices: number | null;
  maxStorageMb: number | null;
  features: PlanFeatures;
  subscribedBusinesses: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicPlanDto {
  id: string;
  name: string;
  displayName: string;
  description: string;
  businessCategory: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  allowMonthly: boolean;
  allowAnnual: boolean;
  trialDays: number;
  maxUsers: number | null;
  maxClients: number | null;
  maxInvoices: number | null;
  maxStorageMb: number | null;
  features: PlanFeatures;
  isPopular: boolean;
  updatedAt: string;
}

export interface PlanStatsDto {
  totalPlans: number;
  activePlans: number;
  inactivePlans: number;
  totalSubscribedBusinesses: number;
  mostPopularPlan: {
    id: string;
    name: string;
    subscribedBusinesses: number;
  } | null;
}

export interface PlanListResponseDto {
  plans: PlanDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: PlanStatsDto;
}

export interface PlanSubscriberDto {
  businessId: string;
  companyName: string;
  email: string;
  businessStatus: string;
  subscriptionId: string;
  subscriptionStatus: string;
  billingCycle: string;
  agreedAmount: number;
  currency: string;
  startDate: string;
  endDate: string | null;
}

const SORT_COLUMN_MAP: Record<ListPlansQuery['sortBy'], string> = {
  createdAt: 'p.created_at',
  monthlyPrice: 'p.monthly_price',
  annualPrice: 'p.annual_price',
  name: 'LOWER(p.name)',
};

function toNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

function toNullableInt(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? Math.trunc(num) : null;
}

function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.length > 0) return new Date(val).toISOString();
  return new Date().toISOString();
}

function normalizeFeatures(raw: unknown): PlanFeatures {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const normalized = {} as PlanFeatures;
  for (const key of PLAN_FEATURE_KEYS) {
    normalized[key] = Boolean(src[key]);
  }
  return normalized;
}

function mapPlanRow(row: QueryResultRow): PlanDto {
  const monthlyPrice = toNumber(row.monthly_price ?? row.price);
  return {
    id: String(row.id),
    name: String(row.name),
    displayName: row.display_name ? String(row.display_name) : String(row.name),
    description: row.description ? String(row.description) : '',
    businessCategory: row.business_category ? String(row.business_category) : 'ALL',
    status: String(row.status) === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    monthlyPrice,
    annualPrice: toNumber(row.annual_price),
    currency: row.currency ? String(row.currency) : 'INR',
    allowMonthly: row.allow_monthly !== false,
    allowAnnual: row.allow_annual !== false,
    trialDays: Math.max(0, Math.trunc(Number(row.trial_days ?? 0) || 0)),
    maxUsers: toNullableInt(row.max_users),
    maxClients: toNullableInt(row.max_clients),
    maxInvoices: toNullableInt(row.max_invoices),
    maxStorageMb: toNullableInt(row.max_storage_mb),
    features: normalizeFeatures(row.features),
    subscribedBusinesses: toNumber(row.subscribed_businesses ?? 0),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === '23505'
  );
}

export function createAdminPlansService(pool: Pool | null) {
  function assertPool(): Pool {
    if (!pool) {
      throw new Error('PostgreSQL connection pool is required for Plan Management APIs.');
    }
    return pool;
  }

  async function getStats(): Promise<PlanStatsDto> {
    const pg = assertPool();

    const [planCountsRes, subCountRes, popularRes] = await Promise.all([
      pg.query(`
        SELECT
          COUNT(*)::int AS total_plans,
          COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active_plans,
          COUNT(*) FILTER (WHERE status = 'INACTIVE')::int AS inactive_plans
        FROM plans
      `),
      pg.query(`
        SELECT COUNT(DISTINCT business_id)::int AS total_subscribed
        FROM subscriptions
        WHERE status = 'ACTIVE'
      `),
      pg.query(`
        SELECT
          p.id,
          COALESCE(p.display_name, p.name) AS name,
          COUNT(DISTINCT s.business_id)::int AS subscribed_businesses
        FROM plans p
        JOIN subscriptions s ON s.plan_id = p.id AND s.status = 'ACTIVE'
        GROUP BY p.id, p.display_name, p.name
        ORDER BY subscribed_businesses DESC, p.created_at ASC
        LIMIT 1
      `),
    ]);

    const counts = planCountsRes.rows[0] ?? {};
    const popular = popularRes.rows[0];

    return {
      totalPlans: toNumber(counts.total_plans),
      activePlans: toNumber(counts.active_plans),
      inactivePlans: toNumber(counts.inactive_plans),
      totalSubscribedBusinesses: toNumber(subCountRes.rows[0]?.total_subscribed ?? 0),
      mostPopularPlan:
        popular && toNumber(popular.subscribed_businesses) > 0
          ? {
              id: String(popular.id),
              name: String(popular.name),
              subscribedBusinesses: toNumber(popular.subscribed_businesses),
            }
          : null,
    };
  }

  async function listPlans(query: ListPlansQuery): Promise<PlanListResponseDto> {
    const pg = assertPool();
    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      whereClauses.push(`(p.name ILIKE $${idx} OR COALESCE(p.display_name, '') ILIKE $${idx})`);
    }

    if (query.category && query.category !== 'ALL_CATEGORIES') {
      params.push(query.category);
      whereClauses.push(`p.business_category = $${params.length}`);
    }

    if (query.status && query.status !== 'ALL') {
      params.push(query.status);
      whereClauses.push(`p.status = $${params.length}`);
    }

    if (query.minPrice !== undefined) {
      params.push(query.minPrice);
      whereClauses.push(`p.monthly_price >= $${params.length}`);
    }

    if (query.maxPrice !== undefined) {
      params.push(query.maxPrice);
      whereClauses.push(`p.monthly_price <= $${params.length}`);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const sortColumn = SORT_COLUMN_MAP[query.sortBy] ?? 'p.created_at';
    const sortDir = query.sortOrder === 'asc' ? 'ASC' : 'DESC';
    const offset = (query.page - 1) * query.limit;

    const countParams = [...params];
    const listParams = [...params, query.limit, offset];

    const [stats, countRes, listRes] = await Promise.all([
      getStats(),
      pg.query(`SELECT COUNT(*)::int AS total FROM plans p ${whereSql}`, countParams),
      pg.query(
        `
        SELECT
          p.*,
          COALESCE(sub_counts.cnt, 0)::int AS subscribed_businesses
        FROM plans p
        LEFT JOIN (
          SELECT plan_id, COUNT(DISTINCT business_id)::int AS cnt
          FROM subscriptions
          WHERE status = 'ACTIVE'
          GROUP BY plan_id
        ) sub_counts ON sub_counts.plan_id = p.id
        ${whereSql}
        ORDER BY ${sortColumn} ${sortDir}, p.created_at DESC
        LIMIT $${listParams.length - 1} OFFSET $${listParams.length}
        `,
        listParams,
      ),
    ]);

    const total = toNumber(countRes.rows[0]?.total ?? 0);
    return {
      plans: listRes.rows.map(mapPlanRow),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(Math.ceil(total / query.limit), 1),
      },
      stats,
    };
  }

  async function getPlanById(planId: string): Promise<PlanDto> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT
        p.*,
        COALESCE(sub_counts.cnt, 0)::int AS subscribed_businesses
      FROM plans p
      LEFT JOIN (
        SELECT plan_id, COUNT(DISTINCT business_id)::int AS cnt
        FROM subscriptions
        WHERE status = 'ACTIVE'
        GROUP BY plan_id
      ) sub_counts ON sub_counts.plan_id = p.id
      WHERE p.id = $1
      LIMIT 1
      `,
      [planId],
    );

    if (res.rows.length === 0) {
      throw new NotFoundError('Plan not found.', 'PLAN_NOT_FOUND');
    }

    return mapPlanRow(res.rows[0]);
  }

  async function createPlan(
    input: CreatePlanInput,
    actor: AuthenticatedContext,
  ): Promise<PlanDto> {
    const pg = assertPool();
    const client = await pg.connect();

    const planId = crypto.randomUUID();
    const features = normalizeFeatures(input.features);
    const primaryCycle = input.allowMonthly ? 'MONTHLY' : 'YEARLY';
    const primaryPrice = input.allowMonthly ? input.monthlyPrice : input.annualPrice;

    try {
      await client.query('BEGIN');

      const dupCheck = await client.query(
        'SELECT id FROM plans WHERE LOWER(name) = LOWER($1) LIMIT 1',
        [input.name],
      );
      if (dupCheck.rows.length > 0) {
        throw new ConflictError('A plan with this name already exists.', 'PLAN_NAME_EXISTS');
      }

      await client.query(
        `
        INSERT INTO plans (
          id, name, display_name, description, business_category,
          price, billing_cycle, monthly_price, annual_price, currency,
          allow_monthly, allow_annual, trial_days,
          max_users, max_clients, max_invoices, max_storage_mb,
          features, status, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10,
          $11, $12, $13,
          $14, $15, $16, $17,
          $18::jsonb, $19, NOW(), NOW()
        )
        `,
        [
          planId,
          input.name,
          input.displayName,
          input.description ?? '',
          input.businessCategory,
          primaryPrice,
          primaryCycle,
          input.monthlyPrice,
          input.annualPrice,
          input.currency,
          input.allowMonthly,
          input.allowAnnual,
          input.trialDays,
          input.maxUsers ?? null,
          input.maxClients ?? null,
          input.maxInvoices ?? null,
          input.maxStorageMb ?? null,
          JSON.stringify(features),
          input.status,
        ],
      );

      await client.query(
        `
        INSERT INTO audit_logs (
          id, actor_user_id, actor_email, entity_type, entity_id,
          action, description, metadata, created_at
        ) VALUES ($1, $2, $3, 'PLAN', $4, 'PLAN_CREATED', $5, $6::jsonb, NOW())
        `,
        [
          crypto.randomUUID(),
          actor.userId,
          actor.email,
          planId,
          `Created plan "${input.displayName}" (${input.currency} ${input.monthlyPrice}/mo).`,
          JSON.stringify({
            name: input.name,
            monthlyPrice: input.monthlyPrice,
            annualPrice: input.annualPrice,
            status: input.status,
          }),
        ],
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      if (isPgUniqueViolation(err)) {
        throw new ConflictError('A plan with this name already exists.', 'PLAN_NAME_EXISTS');
      }
      throw err;
    } finally {
      client.release();
    }

    return getPlanById(planId);
  }

  async function updatePlan(
    planId: string,
    input: UpdatePlanInput,
    actor: AuthenticatedContext,
  ): Promise<PlanDto> {
    const pg = assertPool();
    const client = await pg.connect();

    try {
      await client.query('BEGIN');

      const existingRes = await client.query('SELECT * FROM plans WHERE id = $1 FOR UPDATE', [
        planId,
      ]);
      if (existingRes.rows.length === 0) {
        throw new NotFoundError('Plan not found.', 'PLAN_NOT_FOUND');
      }

      const existing = mapPlanRow(existingRes.rows[0]);

      const nextName = input.name ?? existing.name;
      const nextDisplayName = input.displayName ?? existing.displayName;
      const nextDescription = input.description !== undefined ? input.description : existing.description;
      const nextCategory = input.businessCategory ?? existing.businessCategory;
      const nextStatus = input.status ?? existing.status;
      const nextMonthlyPrice = input.monthlyPrice ?? existing.monthlyPrice;
      const nextAnnualPrice = input.annualPrice ?? existing.annualPrice;
      const nextCurrency = input.currency ?? existing.currency;
      const nextAllowMonthly = input.allowMonthly ?? existing.allowMonthly;
      const nextAllowAnnual = input.allowAnnual ?? existing.allowAnnual;
      const nextTrialDays = input.trialDays ?? existing.trialDays;
      const nextMaxUsers = input.maxUsers !== undefined ? input.maxUsers : existing.maxUsers;
      const nextMaxClients = input.maxClients !== undefined ? input.maxClients : existing.maxClients;
      const nextMaxInvoices = input.maxInvoices !== undefined ? input.maxInvoices : existing.maxInvoices;
      const nextMaxStorageMb =
        input.maxStorageMb !== undefined ? input.maxStorageMb : existing.maxStorageMb;
      const nextFeatures = normalizeFeatures({
        ...existing.features,
        ...(input.features ?? {}),
      });

      if (!nextAllowMonthly && !nextAllowAnnual) {
        throw new BadRequestError(
          'At least one billing cycle (Monthly or Annual) must remain enabled.',
          'INVALID_BILLING_CYCLES',
        );
      }

      if (nextName.toLowerCase() !== existing.name.toLowerCase()) {
        const dup = await client.query(
          'SELECT id FROM plans WHERE LOWER(name) = LOWER($1) AND id <> $2 LIMIT 1',
          [nextName, planId],
        );
        if (dup.rows.length > 0) {
          throw new ConflictError('A plan with this name already exists.', 'PLAN_NAME_EXISTS');
        }
      }

      const primaryCycle = nextAllowMonthly ? 'MONTHLY' : 'YEARLY';
      const primaryPrice = nextAllowMonthly ? nextMonthlyPrice : nextAnnualPrice;

      // Note: Existing subscriptions retain their own agreed `amount` & `billing_cycle`.
      await client.query(
        `
        UPDATE plans SET
          name = $1,
          display_name = $2,
          description = $3,
          business_category = $4,
          status = $5,
          price = $6,
          billing_cycle = $7,
          monthly_price = $8,
          annual_price = $9,
          currency = $10,
          allow_monthly = $11,
          allow_annual = $12,
          trial_days = $13,
          max_users = $14,
          max_clients = $15,
          max_invoices = $16,
          max_storage_mb = $17,
          features = $18::jsonb,
          updated_at = NOW()
        WHERE id = $19
        `,
        [
          nextName,
          nextDisplayName,
          nextDescription,
          nextCategory,
          nextStatus,
          primaryPrice,
          primaryCycle,
          nextMonthlyPrice,
          nextAnnualPrice,
          nextCurrency,
          nextAllowMonthly,
          nextAllowAnnual,
          nextTrialDays,
          nextMaxUsers,
          nextMaxClients,
          nextMaxInvoices,
          nextMaxStorageMb,
          JSON.stringify(nextFeatures),
          planId,
        ],
      );

      await client.query(
        `
        INSERT INTO audit_logs (
          id, actor_user_id, actor_email, entity_type, entity_id,
          action, description, metadata, created_at
        ) VALUES ($1, $2, $3, 'PLAN', $4, 'PLAN_UPDATED', $5, $6::jsonb, NOW())
        `,
        [
          crypto.randomUUID(),
          actor.userId,
          actor.email,
          planId,
          `Updated plan "${nextDisplayName}". Existing subscriptions retain agreed pricing.`,
          JSON.stringify({
            previous: {
              name: existing.name,
              monthlyPrice: existing.monthlyPrice,
              annualPrice: existing.annualPrice,
              status: existing.status,
            },
            next: {
              name: nextName,
              monthlyPrice: nextMonthlyPrice,
              annualPrice: nextAnnualPrice,
              status: nextStatus,
            },
          }),
        ],
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      if (isPgUniqueViolation(err)) {
        throw new ConflictError('A plan with this name already exists.', 'PLAN_NAME_EXISTS');
      }
      throw err;
    } finally {
      client.release();
    }

    return getPlanById(planId);
  }

  async function updatePlanStatus(
    planId: string,
    input: UpdatePlanStatusInput,
    actor: AuthenticatedContext,
  ): Promise<PlanDto> {
    const pg = assertPool();
    const client = await pg.connect();

    try {
      await client.query('BEGIN');

      const existingRes = await client.query(
        'SELECT id, name, display_name, status FROM plans WHERE id = $1 FOR UPDATE',
        [planId],
      );
      if (existingRes.rows.length === 0) {
        throw new NotFoundError('Plan not found.', 'PLAN_NOT_FOUND');
      }

      const existing = existingRes.rows[0];
      const displayName = existing.display_name ? String(existing.display_name) : String(existing.name);
      const previousStatus = String(existing.status);

      // Existing subscriptions continue uninterrupted when a plan is deactivated.
      await client.query('UPDATE plans SET status = $1, updated_at = NOW() WHERE id = $2', [
        input.status,
        planId,
      ]);

      const action = input.status === 'ACTIVE' ? 'PLAN_ACTIVATED' : 'PLAN_DEACTIVATED';
      const description =
        input.status === 'ACTIVE'
          ? `Activated plan "${displayName}".`
          : `Deactivated plan "${displayName}". Existing subscriptions remain active.`;

      await client.query(
        `
        INSERT INTO audit_logs (
          id, actor_user_id, actor_email, entity_type, entity_id,
          action, description, reason, metadata, created_at
        ) VALUES ($1, $2, $3, 'PLAN', $4, $5, $6, $7, $8::jsonb, NOW())
        `,
        [
          crypto.randomUUID(),
          actor.userId,
          actor.email,
          planId,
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

    return getPlanById(planId);
  }

  async function listPlanBusinesses(planId: string): Promise<PlanSubscriberDto[]> {
    const pg = assertPool();
    await getPlanById(planId);

    const res = await pg.query(
      `
      SELECT
        b.id AS business_id,
        b.name AS company_name,
        b.email,
        b.status AS business_status,
        s.id AS subscription_id,
        s.status AS subscription_status,
        s.billing_cycle,
        s.amount AS agreed_amount,
        p.currency,
        s.start_date,
        s.end_date
      FROM subscriptions s
      JOIN businesses b ON b.id = s.business_id
      JOIN plans p ON p.id = s.plan_id
      WHERE s.plan_id = $1
      ORDER BY s.created_at DESC
      `,
      [planId],
    );

    return res.rows.map((row) => ({
      businessId: String(row.business_id),
      companyName: String(row.company_name),
      email: String(row.email),
      businessStatus: String(row.business_status),
      subscriptionId: String(row.subscription_id),
      subscriptionStatus: String(row.subscription_status),
      billingCycle: String(row.billing_cycle),
      agreedAmount: toNumber(row.agreed_amount),
      currency: row.currency ? String(row.currency) : 'INR',
      startDate: toIso(row.start_date),
      endDate: row.end_date ? toIso(row.end_date) : null,
    }));
  }

  async function listPublicPlans(): Promise<PublicPlanDto[]> {
    if (!pool) {
      return [];
    }

    const res = await pool.query(`
      SELECT
        p.id,
        p.name,
        p.display_name,
        p.description,
        p.business_category,
        p.price,
        p.monthly_price,
        p.annual_price,
        p.currency,
        p.allow_monthly,
        p.allow_annual,
        p.trial_days,
        p.max_users,
        p.max_clients,
        p.max_invoices,
        p.max_storage_mb,
        p.features,
        p.updated_at,
        COALESCE(sub_counts.cnt, 0)::int AS subscribed_businesses
      FROM plans p
      LEFT JOIN (
        SELECT plan_id, COUNT(DISTINCT business_id)::int AS cnt
        FROM subscriptions
        WHERE status = 'ACTIVE'
        GROUP BY plan_id
      ) sub_counts ON sub_counts.plan_id = p.id
      WHERE p.status = 'ACTIVE'
      ORDER BY p.monthly_price ASC, p.annual_price ASC, p.created_at ASC
    `);

    const rows = res.rows;
    if (rows.length === 0) return [];

    // Determine popular plan: highest active subscribers (> 0), otherwise standard mid-tier name.
    let popularId: string | null = null;
    let maxSubs = 0;
    for (const row of rows) {
      const subs = toNumber(row.subscribed_businesses ?? 0);
      if (subs > maxSubs) {
        maxSubs = subs;
        popularId = String(row.id);
      }
    }

    if (!popularId) {
      const fallback = rows.find((row) => {
        const key = String(row.name).toLowerCase();
        return key === 'pro' || key === 'professional' || key === 'growth';
      });
      if (fallback) {
        popularId = String(fallback.id);
      }
    }

    return rows.map((row) => {
      const monthlyPrice = toNumber(row.monthly_price ?? row.price);
      const id = String(row.id);
      return {
        id,
        name: String(row.name),
        displayName: row.display_name ? String(row.display_name) : String(row.name),
        description: row.description ? String(row.description) : '',
        businessCategory: row.business_category ? String(row.business_category) : 'ALL',
        monthlyPrice,
        annualPrice: toNumber(row.annual_price),
        currency: row.currency ? String(row.currency) : 'INR',
        allowMonthly: row.allow_monthly !== false,
        allowAnnual: row.allow_annual !== false,
        trialDays: Math.max(0, Math.trunc(Number(row.trial_days ?? 0) || 0)),
        maxUsers: toNullableInt(row.max_users),
        maxClients: toNullableInt(row.max_clients),
        maxInvoices: toNullableInt(row.max_invoices),
        maxStorageMb: toNullableInt(row.max_storage_mb),
        features: normalizeFeatures(row.features),
        isPopular: id === popularId,
        updatedAt: toIso(row.updated_at),
      };
    });
  }

  return {
    getStats,
    listPlans,
    listPublicPlans,
    getPlanById,
    createPlan,
    updatePlan,
    updatePlanStatus,
    listPlanBusinesses,
  };
}

export type AdminPlansService = ReturnType<typeof createAdminPlansService>;
