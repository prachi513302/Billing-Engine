import crypto from 'crypto';
import type { Pool, PoolClient, QueryResultRow } from 'pg';
import type {
  BillingCycle,
  CancellationStatus,
  CancellationType,
  CustomerOptionDto,
  RenewalItemDto,
  SubscriptionBusinessInfoDto,
  SubscriptionCancellationItemDto,
  SubscriptionChangeItemDto,
  SubscriptionChangeMode,
  SubscriptionChangeStatus,
  SubscriptionChangeType,
  SubscriptionCustomerInfoDto,
  SubscriptionHistoryEventType,
  SubscriptionHistoryItemDto,
  SubscriptionInvoiceItemDto,
  SubscriptionPaymentItemDto,
  SubscriptionPlanInfoDto,
  SubscriptionStatus,
  SubscriptionSummaryDto,
} from './subscription.types';
import {
  calculateDaysUntil,
  deriveRenewalStatus,
  toIso,
  toNullableIso,
  toNumber,
} from './subscription.utils';
import type {
  ListCancellationsQuery,
  ListChangesQuery,
  ListHistoryQuery,
  ListRenewalsQuery,
  ListSubscriptionsQuery,
} from './subscription.validation';

export type QueryExecutor = Pick<Pool | PoolClient, 'query'>;

const SORT_COLUMN_MAP: Record<ListSubscriptionsQuery['sortBy'], string> = {
  createdAt: 's.created_at',
  startDate: 's.start_date',
  nextBillingDate: 'COALESCE(s.next_billing_date, s.end_date, s.start_date)',
  amount: 's.amount',
  status: 's.status',
};

const SUBSCRIPTION_BASE_SELECT = `
  SELECT
    s.id,
    COALESCE(s.subscription_number, 'SUB-' || UPPER(SUBSTRING(REPLACE(s.id::text, '-', ''), 1, 8))) AS subscription_number,
    s.business_id,
    b.name AS business_name,
    b.email AS business_email,
    s.customer_id,
    cu.full_name AS customer_name,
    cu.email AS customer_email,
    s.plan_id,
    p.name AS plan_name,
    COALESCE(p.display_name, p.name) AS plan_display_name,
    s.billing_cycle,
    s.amount,
    COALESCE(s.currency, p.currency, 'INR') AS currency,
    s.start_date,
    s.end_date,
    s.next_billing_date,
    s.trial_start_date,
    s.trial_end_date,
    COALESCE(s.auto_renew, TRUE) AS auto_renew,
    s.status,
    s.cancelled_at,
    s.cancellation_reason,
    s.created_at,
    s.updated_at,
    EXISTS (
      SELECT 1 FROM subscription_changes sc
      WHERE sc.subscription_id = s.id AND sc.status = 'PENDING'
    ) AS has_pending_change,
    EXISTS (
      SELECT 1 FROM subscription_cancellations sca
      WHERE sca.subscription_id = s.id AND sca.status IN ('REQUESTED', 'SCHEDULED')
    ) AS has_active_cancellation
  FROM subscriptions s
  JOIN businesses b ON b.id = s.business_id
  JOIN plans p ON p.id = s.plan_id
  LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
  LEFT JOIN users cu ON cu.id = cp.user_id
`;

function mapSubscriptionRow(row: QueryResultRow): SubscriptionSummaryDto {
  return {
    id: String(row.id),
    subscriptionNumber: String(row.subscription_number),
    businessId: String(row.business_id),
    businessName: String(row.business_name),
    businessEmail: String(row.business_email),
    customerId: row.customer_id ? String(row.customer_id) : null,
    customerName: row.customer_name ? String(row.customer_name) : null,
    customerEmail: row.customer_email ? String(row.customer_email) : null,
    planId: String(row.plan_id),
    planName: String(row.plan_name),
    planDisplayName: String(row.plan_display_name),
    billingCycle: String(row.billing_cycle) === 'YEARLY' ? 'YEARLY' : 'MONTHLY',
    amount: toNumber(row.amount),
    currency: row.currency ? String(row.currency) : 'INR',
    startDate: toIso(row.start_date),
    endDate: toNullableIso(row.end_date),
    nextBillingDate: toNullableIso(row.next_billing_date),
    trialStartDate: toNullableIso(row.trial_start_date),
    trialEndDate: toNullableIso(row.trial_end_date),
    autoRenew: row.auto_renew !== false,
    status: (String(row.status) as SubscriptionStatus) || 'PENDING',
    cancelledAt: toNullableIso(row.cancelled_at),
    cancellationReason: row.cancellation_reason ? String(row.cancellation_reason) : null,
    hasPendingChange: Boolean(row.has_pending_change),
    hasActiveCancellation: Boolean(row.has_active_cancellation),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapHistoryRow(row: QueryResultRow): SubscriptionHistoryItemDto {
  return {
    id: String(row.id),
    subscriptionId: String(row.subscription_id),
    ...(row.subscription_number ? { subscriptionNumber: String(row.subscription_number) } : {}),
    ...(row.business_name ? { businessName: String(row.business_name) } : {}),
    eventType: String(row.event_type) as SubscriptionHistoryEventType,
    previousValues:
      row.previous_values && typeof row.previous_values === 'object'
        ? (row.previous_values as Record<string, unknown>)
        : null,
    newValues:
      row.new_values && typeof row.new_values === 'object'
        ? (row.new_values as Record<string, unknown>)
        : null,
    description: String(row.description),
    performedByUserId: row.performed_by_user_id ? String(row.performed_by_user_id) : null,
    performedByEmail: row.performed_by_email ? String(row.performed_by_email) : null,
    eventDate: toIso(row.event_date),
    createdAt: toIso(row.created_at),
  };
}

function mapChangeRow(row: QueryResultRow): SubscriptionChangeItemDto {
  return {
    id: String(row.id),
    subscriptionId: String(row.subscription_id),
    ...(row.subscription_number ? { subscriptionNumber: String(row.subscription_number) } : {}),
    ...(row.business_name ? { businessName: String(row.business_name) } : {}),
    ...(row.customer_name !== undefined
      ? { customerName: row.customer_name ? String(row.customer_name) : null }
      : {}),
    changeType: String(row.change_type) as SubscriptionChangeType,
    fromPlanId: String(row.from_plan_id),
    fromPlanName: String(row.from_plan_name),
    toPlanId: String(row.to_plan_id),
    toPlanName: String(row.to_plan_name),
    fromBillingCycle: String(row.from_billing_cycle) === 'YEARLY' ? 'YEARLY' : 'MONTHLY',
    toBillingCycle: String(row.to_billing_cycle) === 'YEARLY' ? 'YEARLY' : 'MONTHLY',
    previousAmount: toNumber(row.previous_amount),
    newAmount: toNumber(row.new_amount),
    priceDifference: toNumber(row.price_difference),
    currency: row.currency ? String(row.currency) : 'INR',
    effectiveMode: String(row.effective_mode) as SubscriptionChangeMode,
    effectiveDate: toIso(row.effective_date),
    status: String(row.status) as SubscriptionChangeStatus,
    reason: row.reason ? String(row.reason) : null,
    requestedByUserId: row.requested_by_user_id ? String(row.requested_by_user_id) : null,
    requestedByEmail: row.requested_by_email ? String(row.requested_by_email) : null,
    appliedAt: toNullableIso(row.applied_at),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapCancellationRow(row: QueryResultRow): SubscriptionCancellationItemDto {
  return {
    id: String(row.id),
    subscriptionId: String(row.subscription_id),
    subscriptionNumber: String(row.subscription_number),
    businessId: String(row.business_id),
    businessName: String(row.business_name),
    customerId: row.customer_id ? String(row.customer_id) : null,
    customerName: row.customer_name ? String(row.customer_name) : null,
    planId: String(row.plan_id),
    planName: String(row.plan_name),
    subscriptionStatus: String(row.subscription_status) as SubscriptionStatus,
    reason: String(row.reason),
    cancellationType: String(row.cancellation_type) as CancellationType,
    status: String(row.status) as CancellationStatus,
    requestedDate: toIso(row.requested_date),
    effectiveDate: toIso(row.effective_date),
    processedAt: toNullableIso(row.processed_at),
    requestedByUserId: row.requested_by_user_id ? String(row.requested_by_user_id) : null,
    requestedByEmail: row.requested_by_email ? String(row.requested_by_email) : null,
    notes: row.notes ? String(row.notes) : null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapRenewalRow(row: QueryResultRow, now = new Date()): RenewalItemDto {
  const renewalDateRaw = row.next_billing_date ?? row.end_date;
  const renewalDate = renewalDateRaw instanceof Date ? renewalDateRaw : new Date(String(renewalDateRaw));
  const autoRenew = row.auto_renew !== false;
  const hasActiveCancellation = Boolean(row.has_active_cancellation);

  return {
    id: String(row.id),
    subscriptionNumber: String(row.subscription_number),
    businessId: String(row.business_id),
    businessName: String(row.business_name),
    customerId: row.customer_id ? String(row.customer_id) : null,
    customerName: row.customer_name ? String(row.customer_name) : null,
    planId: String(row.plan_id),
    planName: String(row.plan_display_name),
    billingCycle: String(row.billing_cycle) === 'YEARLY' ? 'YEARLY' : 'MONTHLY',
    renewalAmount: toNumber(row.amount),
    currency: row.currency ? String(row.currency) : 'INR',
    upcomingRenewalDate: renewalDate.toISOString(),
    daysUntilRenewal: calculateDaysUntil(renewalDate, now),
    autoRenew,
    status: String(row.status) as SubscriptionStatus,
    renewalStatus: deriveRenewalStatus(renewalDate, autoRenew, hasActiveCancellation, now),
  };
}

export function createSubscriptionRepository(pool: Pool | null) {
  function assertPool(): Pool {
    if (!pool) {
      throw new Error('PostgreSQL connection pool is required for Subscription Management APIs.');
    }
    return pool;
  }

  async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const pg = assertPool();
    const client = await pg.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async function findSubscriptionSummaryById(
    id: string,
    executor?: QueryExecutor,
  ): Promise<SubscriptionSummaryDto | null> {
    const db = executor ?? assertPool();
    const res = await db.query(`${SUBSCRIPTION_BASE_SELECT} WHERE s.id = $1 LIMIT 1`, [id]);
    return res.rows[0] ? mapSubscriptionRow(res.rows[0]) : null;
  }

  async function findSubscriptionForUpdate(id: string, client: PoolClient): Promise<QueryResultRow | null> {
    const res = await client.query(
      `
      SELECT
        s.*,
        COALESCE(s.subscription_number, 'SUB-' || UPPER(SUBSTRING(REPLACE(s.id::text, '-', ''), 1, 8))) AS subscription_number,
        COALESCE(p.display_name, p.name) AS plan_display_name,
        p.monthly_price AS plan_monthly_price,
        p.annual_price AS plan_annual_price,
        p.price AS plan_base_price,
        p.currency AS plan_currency,
        b.name AS business_name
      FROM subscriptions s
      JOIN plans p ON p.id = s.plan_id
      JOIN businesses b ON b.id = s.business_id
      WHERE s.id = $1
      FOR UPDATE OF s
      `,
      [id],
    );
    return res.rows[0] ?? null;
  }

  async function listSubscriptions(
    query: ListSubscriptionsQuery,
    forcedStatus?: SubscriptionStatus,
  ): Promise<{ subscriptions: SubscriptionSummaryDto[]; total: number }> {
    const pg = assertPool();
    const where: string[] = [];
    const params: unknown[] = [];

    const effectiveStatus = forcedStatus ?? (query.status !== 'ALL' ? query.status : undefined);
    if (effectiveStatus) {
      params.push(effectiveStatus);
      where.push(`s.status = $${params.length}`);
    }

    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      where.push(`(
        COALESCE(s.subscription_number, '') ILIKE $${idx}
        OR b.name ILIKE $${idx}
        OR b.email ILIKE $${idx}
        OR COALESCE(cu.full_name, '') ILIKE $${idx}
        OR COALESCE(cu.email, '') ILIKE $${idx}
        OR COALESCE(p.display_name, p.name) ILIKE $${idx}
      )`);
    }

    if (query.planId) {
      params.push(query.planId);
      where.push(`s.plan_id = $${params.length}`);
    }

    if (query.billingCycle && query.billingCycle !== 'ALL') {
      params.push(query.billingCycle);
      where.push(`s.billing_cycle = $${params.length}`);
    }

    if (query.startDate) {
      params.push(new Date(query.startDate));
      where.push(`s.start_date >= $${params.length}`);
    }

    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setUTCHours(23, 59, 59, 999);
      params.push(end);
      where.push(`s.start_date <= $${params.length}`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const sortCol = SORT_COLUMN_MAP[query.sortBy] ?? 's.created_at';
    const sortDir = query.sortOrder === 'asc' ? 'ASC' : 'DESC';
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM subscriptions s
        JOIN businesses b ON b.id = s.business_id
        JOIN plans p ON p.id = s.plan_id
        LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
        LEFT JOIN users cu ON cu.id = cp.user_id
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        ${SUBSCRIPTION_BASE_SELECT}
        ${whereSql}
        ORDER BY ${sortCol} ${sortDir}, s.created_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    return {
      subscriptions: rowsRes.rows.map(mapSubscriptionRow),
      total: toNumber(countRes.rows[0]?.total ?? 0),
    };
  }

  async function findBusinessById(id: string, executor?: QueryExecutor): Promise<SubscriptionBusinessInfoDto | null> {
    const db = executor ?? assertPool();
    const res = await db.query(
      `
      SELECT id, name, email, phone, business_type, city, state, country, address, gstin, status
      FROM businesses
      WHERE id = $1
      LIMIT 1
      `,
      [id],
    );
    const r = res.rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      name: String(r.name),
      email: String(r.email),
      phone: String(r.phone),
      businessType: String(r.business_type),
      city: String(r.city),
      state: String(r.state),
      country: String(r.country),
      address: String(r.address),
      gstin: r.gstin ? String(r.gstin) : null,
      status: String(r.status),
    };
  }

  async function findCustomerById(
    id: string,
    executor?: QueryExecutor,
  ): Promise<(SubscriptionCustomerInfoDto & { businessId: string | null }) | null> {
    const db = executor ?? assertPool();
    const res = await db.query(
      `
      SELECT
        cp.id, cp.user_id, cp.business_id, cp.country, cp.pincode, cp.status,
        u.full_name, u.email, u.phone_number
      FROM customer_profiles cp
      JOIN users u ON u.id = cp.user_id
      WHERE cp.id = $1
      LIMIT 1
      `,
      [id],
    );
    const r = res.rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      userId: String(r.user_id),
      businessId: r.business_id ? String(r.business_id) : null,
      fullName: String(r.full_name),
      email: String(r.email),
      phoneNumber: String(r.phone_number ?? ''),
      country: r.country ? String(r.country) : null,
      pincode: r.pincode ? String(r.pincode) : null,
      status: String(r.status),
    };
  }

  async function findPlanRowById(id: string, executor?: QueryExecutor): Promise<QueryResultRow | null> {
    const db = executor ?? assertPool();
    const res = await db.query('SELECT * FROM plans WHERE id = $1 LIMIT 1', [id]);
    return res.rows[0] ?? null;
  }

  function mapPlanInfo(row: QueryResultRow): SubscriptionPlanInfoDto {
    return {
      id: String(row.id),
      name: String(row.name),
      displayName: row.display_name ? String(row.display_name) : String(row.name),
      description: row.description ? String(row.description) : '',
      businessCategory: row.business_category ? String(row.business_category) : 'ALL',
      monthlyPrice: toNumber(row.monthly_price ?? row.price),
      annualPrice: toNumber(row.annual_price),
      currency: row.currency ? String(row.currency) : 'INR',
      allowMonthly: row.allow_monthly !== false,
      allowAnnual: row.allow_annual !== false,
      trialDays: Math.max(0, Math.trunc(Number(row.trial_days ?? 0) || 0)),
      status: String(row.status),
      maxUsers: row.max_users === null || row.max_users === undefined ? null : Number(row.max_users),
      maxClients: row.max_clients === null || row.max_clients === undefined ? null : Number(row.max_clients),
      maxInvoices: row.max_invoices === null || row.max_invoices === undefined ? null : Number(row.max_invoices),
      maxStorageMb: row.max_storage_mb === null || row.max_storage_mb === undefined ? null : Number(row.max_storage_mb),
    };
  }

  async function findVerifiedPayment(
    params: { paymentId?: string | null; businessId: string; subscriptionId?: string },
    executor?: QueryExecutor,
  ): Promise<QueryResultRow | null> {
    const db = executor ?? assertPool();
    if (params.paymentId) {
      const res = await db.query(
        `
        SELECT * FROM payments
        WHERE id = $1 AND business_id = $2
        LIMIT 1
        FOR UPDATE
        `,
        [params.paymentId, params.businessId],
      );
      return res.rows[0] ?? null;
    }

    if (params.subscriptionId) {
      const res = await db.query(
        `
        SELECT * FROM payments p
        WHERE subscription_id = $1 AND status = 'SUCCESS'
          AND NOT EXISTS (
            SELECT 1 FROM subscription_history h
            WHERE h.new_values->>'verifiedPaymentId' = p.id::text
          )
        ORDER BY COALESCE(paid_at, created_at) DESC
        LIMIT 1
        FOR UPDATE
        `,
        [params.subscriptionId],
      );
      return res.rows[0] ?? null;
    }

    return null;
  }

  /** A payment activates or renews one billing period only. */
  async function isPaymentAlreadyUsed(
    payment: QueryResultRow,
    subscriptionId: string,
    client: PoolClient,
  ): Promise<boolean> {
    // A plan change payment pays for that change only, even while it waits for review.
    if (payment.change_id) return true;
    if (payment.subscription_id && String(payment.subscription_id) !== subscriptionId) return true;
    const res = await client.query(
      `SELECT 1 FROM subscription_history WHERE new_values->>'verifiedPaymentId' = $1 LIMIT 1`,
      [String(payment.id)],
    );
    return res.rows.length > 0;
  }

  async function linkPaymentToSubscription(
    paymentId: string,
    subscriptionId: string,
    client: PoolClient,
  ): Promise<void> {
    await client.query(
      'UPDATE payments SET subscription_id = $1, updated_at = NOW() WHERE id = $2 AND subscription_id IS NULL',
      [subscriptionId, paymentId],
    );
  }

  async function listPaymentsForSubscription(
    subscriptionId: string,
    businessId: string,
  ): Promise<SubscriptionPaymentItemDto[]> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT id, transaction_id, plan_name, amount, currency, status, paid_at, created_at
      FROM payments
      WHERE subscription_id = $1 OR (subscription_id IS NULL AND business_id = $2)
      ORDER BY created_at DESC
      LIMIT 50
      `,
      [subscriptionId, businessId],
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      transactionId: String(r.transaction_id),
      planName: String(r.plan_name),
      amount: toNumber(r.amount),
      currency: r.currency ? String(r.currency) : 'INR',
      status: String(r.status),
      paidAt: toNullableIso(r.paid_at),
      createdAt: toIso(r.created_at),
    }));
  }

  async function listInvoicesForSubscription(
    subscriptionId: string,
  ): Promise<SubscriptionInvoiceItemDto[]> {
    const pg = assertPool();
    const existsRes = await pg.query(`SELECT to_regclass('public.invoices') AS tbl`);
    if (!existsRes.rows[0]?.tbl) {
      return [];
    }
    const res = await pg.query(
      `
      SELECT id, invoice_number, total_amount AS amount, currency, status, created_at, due_date
      FROM invoices
      WHERE subscription_id = $1
      ORDER BY created_at DESC
      LIMIT 50
      `,
      [subscriptionId],
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      invoiceNumber: String(r.invoice_number ?? r.id),
      amount: toNumber(r.amount),
      currency: r.currency ? String(r.currency) : 'INR',
      status: String(r.status),
      issuedAt: toIso(r.created_at),
      dueDate: toNullableIso(r.due_date),
    }));
  }

  async function insertSubscription(
    data: {
      id: string;
      subscriptionNumber: string;
      businessId: string;
      customerId: string | null;
      planId: string;
      status: SubscriptionStatus;
      billingCycle: BillingCycle;
      amount: number;
      currency: string;
      startDate: Date;
      endDate: Date | null;
      nextBillingDate: Date | null;
      trialStartDate: Date | null;
      trialEndDate: Date | null;
      autoRenew: boolean;
    },
    client: PoolClient,
  ): Promise<void> {
    await client.query(
      `
      INSERT INTO subscriptions (
        id, subscription_number, business_id, customer_id, plan_id,
        status, billing_cycle, amount, currency,
        start_date, end_date, next_billing_date,
        trial_start_date, trial_end_date, auto_renew,
        current_period_start, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12,
        $13, $14, $15,
        COALESCE($14::timestamptz, $10::timestamptz), NOW(), NOW()
      )
      `,
      [
        data.id,
        data.subscriptionNumber,
        data.businessId,
        data.customerId,
        data.planId,
        data.status,
        data.billingCycle,
        data.amount,
        data.currency,
        data.startDate,
        data.endDate,
        data.nextBillingDate,
        data.trialStartDate,
        data.trialEndDate,
        data.autoRenew,
      ],
    );
  }

  async function insertHistory(
    data: {
      subscriptionId: string;
      eventType: SubscriptionHistoryEventType;
      previousValues?: Record<string, unknown> | null;
      newValues?: Record<string, unknown> | null;
      description: string;
      performedByUserId: string | null;
      performedByEmail: string | null;
      eventDate?: Date;
    },
    client: PoolClient,
  ): Promise<void> {
    await client.query(
      `
      INSERT INTO subscription_history (
        id, subscription_id, event_type, previous_values, new_values,
        description, performed_by_user_id, performed_by_email, event_date, created_at
      ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9, NOW())
      `,
      [
        crypto.randomUUID(),
        data.subscriptionId,
        data.eventType,
        data.previousValues ? JSON.stringify(data.previousValues) : null,
        data.newValues ? JSON.stringify(data.newValues) : null,
        data.description,
        data.performedByUserId,
        data.performedByEmail,
        data.eventDate ?? new Date(),
      ],
    );
  }

  async function insertAuditLog(
    data: {
      actorUserId: string;
      actorEmail: string;
      entityId: string;
      action: string;
      description: string;
      reason?: string | null;
      metadata?: Record<string, unknown>;
    },
    client: PoolClient,
  ): Promise<void> {
    await client.query(
      `
      INSERT INTO audit_logs (
        id, actor_user_id, actor_email, entity_type, entity_id,
        action, description, reason, metadata, created_at
      ) VALUES ($1, $2, $3, 'SUBSCRIPTION', $4, $5, $6, $7, $8::jsonb, NOW())
      `,
      [
        crypto.randomUUID(),
        data.actorUserId,
        data.actorEmail,
        data.entityId,
        data.action,
        data.description,
        data.reason ?? null,
        data.metadata ? JSON.stringify(data.metadata) : null,
      ],
    );
  }

  async function listHistoryBySubscription(
    subscriptionId: string,
    eventTypes?: SubscriptionHistoryEventType[],
  ): Promise<SubscriptionHistoryItemDto[]> {
    const pg = assertPool();
    const params: unknown[] = [subscriptionId];
    let filterSql = '';
    if (eventTypes && eventTypes.length > 0) {
      params.push(eventTypes);
      filterSql = `AND h.event_type = ANY($2::text[])`;
    }
    const res = await pg.query(
      `
      SELECT h.*, s.subscription_number, b.name AS business_name
      FROM subscription_history h
      JOIN subscriptions s ON s.id = h.subscription_id
      JOIN businesses b ON b.id = s.business_id
      WHERE h.subscription_id = $1 ${filterSql}
      ORDER BY h.event_date DESC, h.created_at DESC
      `,
      params,
    );
    return res.rows.map(mapHistoryRow);
  }

  async function listGlobalHistory(
    query: ListHistoryQuery,
  ): Promise<{ history: SubscriptionHistoryItemDto[]; total: number }> {
    const pg = assertPool();
    const where: string[] = [];
    const params: unknown[] = [];

    if (query.eventType && query.eventType !== 'ALL') {
      params.push(query.eventType);
      where.push(`h.event_type = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      where.push(`(
        COALESCE(s.subscription_number, '') ILIKE $${idx}
        OR b.name ILIKE $${idx}
        OR h.description ILIKE $${idx}
        OR COALESCE(h.performed_by_email, '') ILIKE $${idx}
      )`);
    }
    if (query.startDate) {
      params.push(new Date(query.startDate));
      where.push(`h.event_date >= $${params.length}`);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setUTCHours(23, 59, 59, 999);
      params.push(end);
      where.push(`h.event_date <= $${params.length}`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM subscription_history h
        JOIN subscriptions s ON s.id = h.subscription_id
        JOIN businesses b ON b.id = s.business_id
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT h.*, s.subscription_number, b.name AS business_name
        FROM subscription_history h
        JOIN subscriptions s ON s.id = h.subscription_id
        JOIN businesses b ON b.id = s.business_id
        ${whereSql}
        ORDER BY h.event_date DESC, h.created_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    return {
      history: rowsRes.rows.map(mapHistoryRow),
      total: toNumber(countRes.rows[0]?.total ?? 0),
    };
  }

  async function findPendingChangeForSubscription(
    subscriptionId: string,
    client: PoolClient,
  ): Promise<QueryResultRow | null> {
    const res = await client.query(
      `SELECT id FROM subscription_changes WHERE subscription_id = $1 AND status = 'PENDING' LIMIT 1`,
      [subscriptionId],
    );
    return res.rows[0] ?? null;
  }

  async function insertChange(
    data: {
      id: string;
      subscriptionId: string;
      changeType: SubscriptionChangeType;
      fromPlanId: string;
      toPlanId: string;
      fromBillingCycle: BillingCycle;
      toBillingCycle: BillingCycle;
      previousAmount: number;
      newAmount: number;
      priceDifference: number;
      currency: string;
      effectiveMode: SubscriptionChangeMode;
      effectiveDate: Date;
      status: SubscriptionChangeStatus;
      reason: string | null;
      requestedByUserId: string;
      requestedByEmail: string;
      appliedAt: Date | null;
    },
    client: PoolClient,
  ): Promise<void> {
    await client.query(
      `
      INSERT INTO subscription_changes (
        id, subscription_id, change_type,
        from_plan_id, to_plan_id, from_billing_cycle, to_billing_cycle,
        previous_amount, new_amount, price_difference, currency,
        effective_mode, effective_date, status, reason,
        requested_by_user_id, requested_by_email, applied_at,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3,
        $4, $5, $6, $7,
        $8, $9, $10, $11,
        $12, $13, $14, $15,
        $16, $17, $18,
        NOW(), NOW()
      )
      `,
      [
        data.id,
        data.subscriptionId,
        data.changeType,
        data.fromPlanId,
        data.toPlanId,
        data.fromBillingCycle,
        data.toBillingCycle,
        data.previousAmount,
        data.newAmount,
        data.priceDifference,
        data.currency,
        data.effectiveMode,
        data.effectiveDate,
        data.status,
        data.reason,
        data.requestedByUserId,
        data.requestedByEmail,
        data.appliedAt,
      ],
    );
  }

  async function listChangesBySubscription(
    subscriptionId: string,
    onlyPending = false,
  ): Promise<SubscriptionChangeItemDto[]> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT
        sc.*,
        s.subscription_number,
        b.name AS business_name,
        cu.full_name AS customer_name,
        COALESCE(fp.display_name, fp.name) AS from_plan_name,
        COALESCE(tp.display_name, tp.name) AS to_plan_name
      FROM subscription_changes sc
      JOIN subscriptions s ON s.id = sc.subscription_id
      JOIN businesses b ON b.id = s.business_id
      LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
      LEFT JOIN users cu ON cu.id = cp.user_id
      JOIN plans fp ON fp.id = sc.from_plan_id
      JOIN plans tp ON tp.id = sc.to_plan_id
      WHERE sc.subscription_id = $1
        ${onlyPending ? "AND sc.status = 'PENDING'" : ''}
      ORDER BY sc.created_at DESC
      `,
      [subscriptionId],
    );
    return res.rows.map(mapChangeRow);
  }

  async function listGlobalChanges(
    query: ListChangesQuery,
  ): Promise<{ changes: SubscriptionChangeItemDto[]; total: number }> {
    const pg = assertPool();
    const where: string[] = [];
    const params: unknown[] = [];

    if (query.changeType && query.changeType !== 'ALL') {
      params.push(query.changeType);
      where.push(`sc.change_type = $${params.length}`);
    }
    if (query.status && query.status !== 'ALL') {
      params.push(query.status);
      where.push(`sc.status = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      where.push(`(
        COALESCE(s.subscription_number, '') ILIKE $${idx}
        OR b.name ILIKE $${idx}
        OR COALESCE(fp.display_name, fp.name) ILIKE $${idx}
        OR COALESCE(tp.display_name, tp.name) ILIKE $${idx}
      )`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM subscription_changes sc
        JOIN subscriptions s ON s.id = sc.subscription_id
        JOIN businesses b ON b.id = s.business_id
        JOIN plans fp ON fp.id = sc.from_plan_id
        JOIN plans tp ON tp.id = sc.to_plan_id
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          sc.*,
          s.subscription_number,
          b.name AS business_name,
          cu.full_name AS customer_name,
          COALESCE(fp.display_name, fp.name) AS from_plan_name,
          COALESCE(tp.display_name, tp.name) AS to_plan_name
        FROM subscription_changes sc
        JOIN subscriptions s ON s.id = sc.subscription_id
        JOIN businesses b ON b.id = s.business_id
        LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
        LEFT JOIN users cu ON cu.id = cp.user_id
        JOIN plans fp ON fp.id = sc.from_plan_id
        JOIN plans tp ON tp.id = sc.to_plan_id
        ${whereSql}
        ORDER BY sc.created_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    return {
      changes: rowsRes.rows.map(mapChangeRow),
      total: toNumber(countRes.rows[0]?.total ?? 0),
    };
  }

  async function findActiveCancellationForSubscription(
    subscriptionId: string,
    client: PoolClient,
  ): Promise<QueryResultRow | null> {
    const res = await client.query(
      `
      SELECT id FROM subscription_cancellations
      WHERE subscription_id = $1 AND status IN ('REQUESTED', 'SCHEDULED')
      LIMIT 1
      `,
      [subscriptionId],
    );
    return res.rows[0] ?? null;
  }

  async function insertCancellation(
    data: {
      id: string;
      subscriptionId: string;
      reason: string;
      cancellationType: CancellationType;
      status: CancellationStatus;
      effectiveDate: Date;
      processedAt: Date | null;
      requestedByUserId: string;
      requestedByEmail: string;
      notes: string | null;
    },
    client: PoolClient,
  ): Promise<void> {
    await client.query(
      `
      INSERT INTO subscription_cancellations (
        id, subscription_id, reason, cancellation_type, status,
        requested_date, effective_date, processed_at,
        requested_by_user_id, requested_by_email, notes,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        NOW(), $6, $7,
        $8, $9, $10,
        NOW(), NOW()
      )
      `,
      [
        data.id,
        data.subscriptionId,
        data.reason,
        data.cancellationType,
        data.status,
        data.effectiveDate,
        data.processedAt,
        data.requestedByUserId,
        data.requestedByEmail,
        data.notes,
      ],
    );
  }

  async function listCancellationsBySubscription(
    subscriptionId: string,
  ): Promise<SubscriptionCancellationItemDto[]> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT
        sca.*,
        s.subscription_number,
        s.business_id,
        b.name AS business_name,
        s.customer_id,
        cu.full_name AS customer_name,
        s.plan_id,
        COALESCE(p.display_name, p.name) AS plan_name,
        s.status AS subscription_status
      FROM subscription_cancellations sca
      JOIN subscriptions s ON s.id = sca.subscription_id
      JOIN businesses b ON b.id = s.business_id
      JOIN plans p ON p.id = s.plan_id
      LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
      LEFT JOIN users cu ON cu.id = cp.user_id
      WHERE sca.subscription_id = $1
      ORDER BY sca.requested_date DESC
      `,
      [subscriptionId],
    );
    return res.rows.map(mapCancellationRow);
  }

  async function listGlobalCancellations(
    query: ListCancellationsQuery,
  ): Promise<{ cancellations: SubscriptionCancellationItemDto[]; total: number }> {
    const pg = assertPool();
    const where: string[] = [];
    const params: unknown[] = [];

    if (query.status && query.status !== 'ALL') {
      params.push(query.status);
      where.push(`sca.status = $${params.length}`);
    }
    if (query.cancellationType && query.cancellationType !== 'ALL') {
      params.push(query.cancellationType);
      where.push(`sca.cancellation_type = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      where.push(`(
        COALESCE(s.subscription_number, '') ILIKE $${idx}
        OR b.name ILIKE $${idx}
        OR COALESCE(cu.full_name, '') ILIKE $${idx}
        OR sca.reason ILIKE $${idx}
      )`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM subscription_cancellations sca
        JOIN subscriptions s ON s.id = sca.subscription_id
        JOIN businesses b ON b.id = s.business_id
        LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
        LEFT JOIN users cu ON cu.id = cp.user_id
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          sca.*,
          s.subscription_number,
          s.business_id,
          b.name AS business_name,
          s.customer_id,
          cu.full_name AS customer_name,
          s.plan_id,
          COALESCE(p.display_name, p.name) AS plan_name,
          s.status AS subscription_status
        FROM subscription_cancellations sca
        JOIN subscriptions s ON s.id = sca.subscription_id
        JOIN businesses b ON b.id = s.business_id
        JOIN plans p ON p.id = s.plan_id
        LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
        LEFT JOIN users cu ON cu.id = cp.user_id
        ${whereSql}
        ORDER BY sca.requested_date DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    return {
      cancellations: rowsRes.rows.map(mapCancellationRow),
      total: toNumber(countRes.rows[0]?.total ?? 0),
    };
  }

  async function listRenewals(
    query: ListRenewalsQuery,
  ): Promise<{
    renewals: RenewalItemDto[];
    total: number;
    summary: {
      totalUpcoming: number;
      autoRenewEnabled: number;
      autoRenewDisabled: number;
      projectedRevenue: number;
    };
  }> {
    const pg = assertPool();
    const now = new Date();
    let windowStart = new Date(now);
    let windowEnd = new Date(now);

    if (query.range === '7d') {
      windowEnd.setUTCDate(windowEnd.getUTCDate() + 7);
    } else if (query.range === '15d') {
      windowEnd.setUTCDate(windowEnd.getUTCDate() + 15);
    } else if (query.range === '30d') {
      windowEnd.setUTCDate(windowEnd.getUTCDate() + 30);
    } else {
      windowStart = query.startDate ? new Date(query.startDate) : new Date(now);
      windowEnd = query.endDate ? new Date(query.endDate) : new Date(now.getTime() + 30 * 86400_000);
      windowEnd.setUTCHours(23, 59, 59, 999);
    }

    const where: string[] = [
      `s.status = 'ACTIVE'`,
      `COALESCE(s.next_billing_date, s.end_date) IS NOT NULL`,
      `COALESCE(s.next_billing_date, s.end_date) >= $1`,
      `COALESCE(s.next_billing_date, s.end_date) <= $2`,
    ];
    const params: unknown[] = [windowStart, windowEnd];

    if (query.autoRenew === 'true') {
      where.push(`COALESCE(s.auto_renew, TRUE) = TRUE`);
    } else if (query.autoRenew === 'false') {
      where.push(`COALESCE(s.auto_renew, TRUE) = FALSE`);
    }

    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      where.push(`(
        COALESCE(s.subscription_number, '') ILIKE $${idx}
        OR b.name ILIKE $${idx}
        OR COALESCE(cu.full_name, '') ILIKE $${idx}
        OR COALESCE(p.display_name, p.name) ILIKE $${idx}
      )`);
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const offset = (query.page - 1) * query.limit;

    const [summaryRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE COALESCE(s.auto_renew, TRUE) = TRUE)::int AS auto_renew_on,
          COUNT(*) FILTER (WHERE COALESCE(s.auto_renew, TRUE) = FALSE)::int AS auto_renew_off,
          COALESCE(SUM(s.amount), 0) AS projected_revenue
        FROM subscriptions s
        JOIN businesses b ON b.id = s.business_id
        JOIN plans p ON p.id = s.plan_id
        LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
        LEFT JOIN users cu ON cu.id = cp.user_id
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        ${SUBSCRIPTION_BASE_SELECT}
        ${whereSql}
        ORDER BY COALESCE(s.next_billing_date, s.end_date) ASC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    const sumRow = summaryRes.rows[0] ?? {};
    const total = toNumber(sumRow.total);

    return {
      renewals: rowsRes.rows.map((r) => mapRenewalRow(r, now)),
      total,
      summary: {
        totalUpcoming: total,
        autoRenewEnabled: toNumber(sumRow.auto_renew_on),
        autoRenewDisabled: toNumber(sumRow.auto_renew_off),
        projectedRevenue: toNumber(sumRow.projected_revenue),
      },
    };
  }

  async function getDashboardStats() {
    const pg = assertPool();
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 86400_000);

    const [countsRes, upcomingPreviewRes, recentActivitiesRes] = await Promise.all([
      pg.query(
        `
        SELECT
          COUNT(*)::int AS total_subscriptions,
          COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active_subscriptions,
          COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending_subscriptions,
          COUNT(*) FILTER (WHERE status = 'EXPIRED')::int AS expired_subscriptions,
          COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled_subscriptions,
          COUNT(*) FILTER (
            WHERE status = 'ACTIVE'
              AND COALESCE(next_billing_date, end_date) >= $1
              AND COALESCE(next_billing_date, end_date) <= $2
          )::int AS upcoming_renewals,
          COALESCE(
            SUM(
              CASE
                WHEN status = 'ACTIVE' AND billing_cycle = 'YEARLY' THEN amount / 12.0
                WHEN status = 'ACTIVE' THEN amount
                ELSE 0
              END
            ),
            0
          ) AS mrr
        FROM subscriptions
        `,
        [now, in30Days],
      ),
      pg.query(
        `
        ${SUBSCRIPTION_BASE_SELECT}
        WHERE s.status = 'ACTIVE'
          AND COALESCE(s.next_billing_date, s.end_date) >= $1
          AND COALESCE(s.next_billing_date, s.end_date) <= $2
        ORDER BY COALESCE(s.next_billing_date, s.end_date) ASC
        LIMIT 5
        `,
        [now, in30Days],
      ),
      pg.query(
        `
        SELECT h.*, s.subscription_number, b.name AS business_name
        FROM subscription_history h
        JOIN subscriptions s ON s.id = h.subscription_id
        JOIN businesses b ON b.id = s.business_id
        ORDER BY h.event_date DESC, h.created_at DESC
        LIMIT 8
        `,
      ),
    ]);

    return {
      counts: countsRes.rows[0] ?? {},
      upcomingRenewalsPreview: upcomingPreviewRes.rows.map((r) => mapRenewalRow(r, now)),
      recentActivities: recentActivitiesRes.rows.map(mapHistoryRow),
    };
  }

  async function listCustomerOptions(businessId?: string): Promise<CustomerOptionDto[]> {
    const pg = assertPool();
    const params: unknown[] = [];
    let whereSql = '';
    if (businessId) {
      params.push(businessId);
      whereSql = 'WHERE cp.business_id = $1 OR cp.business_id IS NULL';
    }
    const res = await pg.query(
      `
      SELECT cp.id, cp.user_id, cp.business_id, cp.status, u.full_name, u.email
      FROM customer_profiles cp
      JOIN users u ON u.id = cp.user_id
      ${whereSql}
      ORDER BY u.full_name ASC
      LIMIT 100
      `,
      params,
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      businessId: r.business_id ? String(r.business_id) : null,
      fullName: String(r.full_name),
      email: String(r.email),
      status: String(r.status),
    }));
  }

  return {
    withTransaction,
    findSubscriptionSummaryById,
    findSubscriptionForUpdate,
    listSubscriptions,
    findBusinessById,
    findCustomerById,
    findPlanRowById,
    mapPlanInfo,
    findVerifiedPayment,
    isPaymentAlreadyUsed,
    linkPaymentToSubscription,
    listPaymentsForSubscription,
    listInvoicesForSubscription,
    insertSubscription,
    insertHistory,
    insertAuditLog,
    listHistoryBySubscription,
    listGlobalHistory,
    findPendingChangeForSubscription,
    insertChange,
    listChangesBySubscription,
    listGlobalChanges,
    findActiveCancellationForSubscription,
    insertCancellation,
    listCancellationsBySubscription,
    listGlobalCancellations,
    listRenewals,
    getDashboardStats,
    listCustomerOptions,
  };
}

export type SubscriptionRepository = ReturnType<typeof createSubscriptionRepository>;
