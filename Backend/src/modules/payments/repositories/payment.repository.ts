import type { Pool } from 'pg';
import type { TransactionListQuery } from '../validators/payment.validator';

export type PaymentTransactionStatus = 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';
export type RefundType = 'NONE' | 'PARTIAL' | 'FULL';

export interface TransactionStatsDto {
  totalTransactions: number;
  successfulTransactions: number;
  pendingTransactions: number;
  failedTransactions: number;
  refundedTransactions: number;
  totalAmountCollected: number;
  grossCollectedAmount: number;
  totalRefundedAmount: number;
  currency: string;
}

export interface TransactionListItemDto {
  id: string;
  transactionId: string;
  businessId: string;
  businessName: string;
  businessEmail: string;
  subscriptionId: string | null;
  subscriptionNumber: string | null;
  planName: string;
  amount: number;
  refundedAmount: number;
  netAmount: number;
  refundType: RefundType;
  currency: string;
  paymentMethod: string;
  transactionDate: string;
  status: PaymentTransactionStatus;
}

export interface TransactionDetailsDto extends TransactionListItemDto {
  gatewayReference: string | null;
  failureReason: string | null;
  refundReason: string | null;
  refundedAt: string | null;
  billingCycle: string | null;
  subscriptionStatus: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlanFilterOptionDto {
  name: string;
  displayName: string;
}

export interface TransactionListResponseDto {
  transactions: TransactionListItemDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? roundMoney(num) : 0;
}

function toInt(val: unknown): number {
  const num = Math.trunc(Number(val));
  return Number.isFinite(num) ? num : 0;
}

function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.length > 0) {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

function toNullableIso(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  const d = val instanceof Date ? val : new Date(String(val));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function computeRefundFields(status: string, amount: number, rawRefunded: number): {
  refundedAmount: number;
  netAmount: number;
  refundType: RefundType;
} {
  const normalizedStatus = status.toUpperCase();
  if (normalizedStatus === 'REFUNDED') {
    const refunded = Math.max(amount, rawRefunded);
    return {
      refundedAmount: roundMoney(Math.min(refunded, amount)),
      netAmount: 0,
      refundType: 'FULL',
    };
  }

  if (normalizedStatus === 'SUCCESS') {
    const refunded = roundMoney(Math.min(Math.max(rawRefunded, 0), amount));
    if (refunded <= 0) {
      return { refundedAmount: 0, netAmount: roundMoney(amount), refundType: 'NONE' };
    }
    if (refunded >= amount) {
      return { refundedAmount: roundMoney(amount), netAmount: 0, refundType: 'FULL' };
    }
    return {
      refundedAmount: refunded,
      netAmount: roundMoney(amount - refunded),
      refundType: 'PARTIAL',
    };
  }

  // PENDING or FAILED transactions are never collected revenue
  return {
    refundedAmount: 0,
    netAmount: 0,
    refundType: 'NONE',
  };
}

/**
 * Strictly scopes queries to BillSphere business subscription payments only.
 * Excludes any payment linked to a customer-level subscription or customer invoice.
 */
const BUSINESS_SUBSCRIPTION_SCOPE_SQL = `
  (s.id IS NULL OR s.customer_id IS NULL)
  AND NOT EXISTS (
    SELECT 1
    FROM invoice_payments ip_chk
    JOIN invoices inv_chk ON inv_chk.id = ip_chk.invoice_id
    JOIN subscriptions s_chk ON s_chk.id = inv_chk.subscription_id
    WHERE ip_chk.payment_id = p.id
      AND s_chk.customer_id IS NOT NULL
  )
`;

const BASE_PAYMENT_JOINS = `
  JOIN businesses b ON b.id = p.business_id
  LEFT JOIN subscriptions s ON s.id = p.subscription_id
  LEFT JOIN plans pl ON pl.id = s.plan_id
  LEFT JOIN LATERAL (
    SELECT
      NULLIF(STRING_AGG(DISTINCT NULLIF(TRIM(ip.payment_method), ''), ', '), '') AS payment_methods,
      NULLIF(STRING_AGG(DISTINCT NULLIF(TRIM(ip.reference), ''), ', '), '') AS references
    FROM invoice_payments ip
    WHERE ip.payment_id = p.id
  ) ip_agg ON TRUE
`;

function buildFilterClause(query: Partial<TransactionListQuery>) {
  const clauses: string[] = [BUSINESS_SUBSCRIPTION_SCOPE_SQL];
  const params: unknown[] = [];

  if (query.status && query.status !== 'ALL') {
    params.push(query.status);
    clauses.push(`p.status = $${params.length}`);
  }

  if (query.paymentMethod && query.paymentMethod.trim() !== '' && query.paymentMethod.toUpperCase() !== 'ALL') {
    const method = query.paymentMethod.trim();
    if (method.toUpperCase() === 'UNSPECIFIED') {
      clauses.push(
        `(NULLIF(TRIM(COALESCE(p.payment_method, '')), '') IS NULL AND ip_agg.payment_methods IS NULL)`,
      );
    } else {
      params.push(`%${method}%`);
      clauses.push(
        `COALESCE(NULLIF(TRIM(p.payment_method), ''), ip_agg.payment_methods, '') ILIKE $${params.length}`,
      );
    }
  }

  if (query.plan && query.plan.trim() !== '' && query.plan.toUpperCase() !== 'ALL') {
    params.push(query.plan.trim());
    const idx = params.length;
    clauses.push(
      `(LOWER(p.plan_name) = LOWER($${idx}) OR LOWER(COALESCE(pl.name, '')) = LOWER($${idx}) OR LOWER(COALESCE(pl.display_name, '')) = LOWER($${idx}))`,
    );
  }

  if (query.startDate) {
    params.push(`${query.startDate}T00:00:00.000Z`);
    clauses.push(`COALESCE(p.paid_at, p.created_at) >= $${params.length}::timestamptz`);
  }

  if (query.endDate) {
    params.push(`${query.endDate}T23:59:59.999Z`);
    clauses.push(`COALESCE(p.paid_at, p.created_at) <= $${params.length}::timestamptz`);
  }

  if (query.search?.trim()) {
    params.push(`%${query.search.trim()}%`);
    const idx = params.length;
    clauses.push(`(p.transaction_id ILIKE $${idx} OR b.name ILIKE $${idx})`);
  }

  return {
    whereSql: `WHERE ${clauses.join(' AND ')}`,
    params,
  };
}

function mapTransactionItem(row: Record<string, unknown>): TransactionListItemDto {
  const amount = toNumber(row.amount);
  const status = String(row.status).toUpperCase() as PaymentTransactionStatus;
  const rawRefunded = toNumber(row.refunded_amount);
  const refundInfo = computeRefundFields(status, amount, rawRefunded);

  return {
    id: String(row.id),
    transactionId: String(row.transaction_id),
    businessId: String(row.business_id),
    businessName: String(row.business_name),
    businessEmail: String(row.business_email),
    subscriptionId: row.subscription_id ? String(row.subscription_id) : null,
    subscriptionNumber: row.subscription_number ? String(row.subscription_number) : null,
    planName: String(row.resolved_plan_name || row.plan_name || '—'),
    amount,
    refundedAmount: refundInfo.refundedAmount,
    netAmount: refundInfo.netAmount,
    refundType: refundInfo.refundType,
    currency: String(row.currency || 'INR'),
    paymentMethod: String(row.resolved_payment_method || 'Unspecified'),
    transactionDate: toIso(row.transaction_date),
    status,
  };
}

export function createPaymentRepository(pool: Pool | null) {
  function assertPool(): Pool {
    if (!pool) {
      throw new Error('PostgreSQL connection pool is required for Payment Management APIs.');
    }
    return pool;
  }

  async function listPlanOptions(): Promise<PlanFilterOptionDto[]> {
    const pg = assertPool();
    const res = await pg.query(`
      SELECT name, display_name
      FROM (
        SELECT DISTINCT
          p.plan_name AS name,
          COALESCE(NULLIF(TRIM(pl.display_name), ''), p.plan_name) AS display_name
        FROM payments p
        LEFT JOIN subscriptions s ON s.id = p.subscription_id
        LEFT JOIN plans pl ON pl.id = s.plan_id
        WHERE ${BUSINESS_SUBSCRIPTION_SCOPE_SQL}
      ) AS options
      ORDER BY LOWER(display_name) ASC
    `);
    return res.rows.map((r) => ({
      name: String(r.name),
      displayName: String(r.display_name),
    }));
  }

  async function getStats(query: Partial<TransactionListQuery> = {}): Promise<TransactionStatsDto> {
    const pg = assertPool();
    const { whereSql, params } = buildFilterClause(query);

    const res = await pg.query(
      `
      SELECT
        COUNT(*)::int AS total_transactions,
        COUNT(*) FILTER (WHERE p.status = 'SUCCESS')::int AS successful_transactions,
        COUNT(*) FILTER (WHERE p.status = 'PENDING')::int AS pending_transactions,
        COUNT(*) FILTER (WHERE p.status = 'FAILED')::int AS failed_transactions,
        COUNT(*) FILTER (WHERE p.status = 'REFUNDED')::int AS refunded_transactions,
        COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'SUCCESS'), 0) AS gross_collected,
        COALESCE(
          SUM(
            CASE
              WHEN p.status = 'REFUNDED' THEN p.amount
              WHEN p.status = 'SUCCESS' THEN LEAST(GREATEST(COALESCE(p.refunded_amount, 0), 0), p.amount)
              ELSE 0
            END
          ),
          0
        ) AS total_refunded,
        COALESCE(
          SUM(
            GREATEST(
              p.amount - LEAST(GREATEST(COALESCE(p.refunded_amount, 0), 0), p.amount),
              0
            )
          ) FILTER (WHERE p.status = 'SUCCESS'),
          0
        ) AS net_collected
      FROM payments p
      ${BASE_PAYMENT_JOINS}
      ${whereSql}
      `,
      params,
    );

    const row = res.rows[0] ?? {};
    return {
      totalTransactions: toInt(row.total_transactions),
      successfulTransactions: toInt(row.successful_transactions),
      pendingTransactions: toInt(row.pending_transactions),
      failedTransactions: toInt(row.failed_transactions),
      refundedTransactions: toInt(row.refunded_transactions),
      totalAmountCollected: toNumber(row.net_collected),
      grossCollectedAmount: toNumber(row.gross_collected),
      totalRefundedAmount: toNumber(row.total_refunded),
      currency: 'INR',
    };
  }

  async function listTransactions(
    query: TransactionListQuery,
    forExport = false,
  ): Promise<TransactionListResponseDto> {
    const pg = assertPool();
    const { whereSql, params } = buildFilterClause(query);

    const sortExpr =
      query.sortBy === 'amount' ? 'p.amount' : 'COALESCE(p.paid_at, p.created_at)';
    const sortDir = query.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const rowParams = forExport
      ? [...params, 5000]
      : [...params, query.limit, (query.page - 1) * query.limit];
    const limitSql = forExport
      ? `LIMIT $${rowParams.length}`
      : `LIMIT $${rowParams.length - 1} OFFSET $${rowParams.length}`;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM payments p
        ${BASE_PAYMENT_JOINS}
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          p.id,
          p.transaction_id,
          p.business_id,
          b.name AS business_name,
          b.email AS business_email,
          p.subscription_id,
          s.subscription_number,
          p.plan_name,
          COALESCE(NULLIF(TRIM(pl.display_name), ''), p.plan_name) AS resolved_plan_name,
          p.amount,
          COALESCE(p.refunded_amount, 0) AS refunded_amount,
          p.currency,
          COALESCE(NULLIF(TRIM(p.payment_method), ''), ip_agg.payment_methods, 'Unspecified') AS resolved_payment_method,
          COALESCE(p.paid_at, p.created_at) AS transaction_date,
          p.status
        FROM payments p
        ${BASE_PAYMENT_JOINS}
        ${whereSql}
        ORDER BY ${sortExpr} ${sortDir}, p.created_at DESC
        ${limitSql}
        `,
        rowParams,
      ),
    ]);

    const total = toInt(countRes.rows[0]?.total);
    return {
      transactions: rowsRes.rows.map((r) => mapTransactionItem(r)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(Math.ceil(total / query.limit), 1),
      },
    };
  }

  async function getTransactionById(id: string): Promise<TransactionDetailsDto | null> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT
        p.id,
        p.transaction_id,
        p.business_id,
        b.name AS business_name,
        b.email AS business_email,
        p.subscription_id,
        s.subscription_number,
        s.billing_cycle,
        s.status AS subscription_status,
        p.plan_name,
        COALESCE(NULLIF(TRIM(pl.display_name), ''), p.plan_name) AS resolved_plan_name,
        p.amount,
        COALESCE(p.refunded_amount, 0) AS refunded_amount,
        p.refund_reason,
        p.refunded_at,
        p.currency,
        COALESCE(NULLIF(TRIM(p.payment_method), ''), ip_agg.payment_methods, 'Unspecified') AS resolved_payment_method,
        COALESCE(NULLIF(TRIM(p.gateway_reference), ''), ip_agg.references) AS resolved_gateway_reference,
        p.failure_reason,
        COALESCE(p.paid_at, p.created_at) AS transaction_date,
        p.paid_at,
        p.created_at,
        p.updated_at,
        p.status
      FROM payments p
      ${BASE_PAYMENT_JOINS}
      WHERE p.id = $1
        AND ${BUSINESS_SUBSCRIPTION_SCOPE_SQL}
      LIMIT 1
      `,
      [id],
    );

    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    const base = mapTransactionItem(row);

    return {
      ...base,
      gatewayReference: row.resolved_gateway_reference
        ? String(row.resolved_gateway_reference)
        : null,
      failureReason: row.failure_reason ? String(row.failure_reason) : null,
      refundReason: row.refund_reason ? String(row.refund_reason) : null,
      refundedAt: toNullableIso(row.refunded_at),
      billingCycle: row.billing_cycle ? String(row.billing_cycle) : null,
      subscriptionStatus: row.subscription_status ? String(row.subscription_status) : null,
      paidAt: toNullableIso(row.paid_at),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    };
  }

  return {
    listPlanOptions,
    getStats,
    listTransactions,
    getTransactionById,
  };
}

export type PaymentRepository = ReturnType<typeof createPaymentRepository>;
