import crypto from 'crypto';
import type { Pool, PoolClient } from 'pg';
import type {
  RefundListQuery,
  RefundStatus,
} from '../validators/refund.validator';

export interface RefundStatsDto {
  totalRefundRequests: number;
  pendingRefunds: number;
  approvedRefunds: number;
  processingRefunds: number;
  completedRefunds: number;
  rejectedRefunds: number;
  failedRefunds: number;
  totalRefundedAmount: number;
  currency: string;
}

export interface RefundListItemDto {
  id: string;
  refundNumber: string;
  paymentId: string;
  transactionId: string;
  businessId: string;
  businessName: string;
  businessEmail: string;
  subscriptionId: string | null;
  planName: string;
  originalAmount: number;
  requestedAmount: number;
  currency: string;
  requestDate: string;
  status: RefundStatus;
}

export interface RefundDetailsDto extends RefundListItemDto {
  reason: string;
  adminRemarks: string | null;
  rejectionReason: string | null;
  gatewayName: string | null;
  gatewayPaymentId: string | null;
  gatewayRefundId: string | null;
  failureReason: string | null;
  paymentStatus: string;
  paymentMethod: string;
  paymentDate: string | null;
  alreadyRefundedAmount: number;
  remainingRefundableAmount: number;
  approvedByEmail: string | null;
  rejectedByEmail: string | null;
  processedByEmail: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  processingStartedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  updatedAt: string;
}

export interface RefundPlanOptionDto {
  name: string;
  displayName: string;
}

export interface RefundListResponseDto {
  refunds: RefundListItemDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface LockedRefundContext {
  refund: {
    id: string;
    refundNumber: string;
    paymentId: string;
    businessId: string;
    requestedAmount: number;
    currency: string;
    status: RefundStatus;
    reason: string;
    gatewayPaymentId: string | null;
    adminRemarks: string | null;
  };
  payment: {
    id: string;
    transactionId: string;
    amount: number;
    status: string;
    refundedAmount: number;
    gatewayReference: string | null;
  };
  completedRefundedTotal: number;
  inFlightProcessingTotal: number;
}

function roundMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function toNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? roundMoney(n) : 0;
}

function toInt(val: unknown): number {
  const n = Math.trunc(Number(val));
  return Number.isFinite(n) ? n : 0;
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

/**
 * Strictly scopes refunds to BillSphere business subscription payments only.
 * Excludes any record linked to a customer-level subscription.
 */
const BUSINESS_SCOPE_SQL = `
  (s.id IS NULL OR s.customer_id IS NULL)
  AND NOT EXISTS (
    SELECT 1
    FROM invoice_payments ip_chk
    JOIN invoices inv_chk ON inv_chk.id = ip_chk.invoice_id
    JOIN subscriptions s_chk ON s_chk.id = inv_chk.subscription_id
    WHERE ip_chk.payment_id = r.payment_id
      AND s_chk.customer_id IS NOT NULL
  )
`;

const REFUND_JOINS_SQL = `
  JOIN payments p ON p.id = r.payment_id
  JOIN businesses b ON b.id = r.business_id
  LEFT JOIN subscriptions s ON s.id = COALESCE(r.subscription_id, p.subscription_id)
  LEFT JOIN plans pl ON pl.id = s.plan_id
`;

function buildWhere(query: Partial<RefundListQuery>) {
  const clauses: string[] = [BUSINESS_SCOPE_SQL];
  const params: unknown[] = [];

  if (query.status && query.status !== 'ALL') {
    params.push(query.status);
    clauses.push(`r.status = $${params.length}`);
  }
  if (query.plan && query.plan.trim() !== '' && query.plan.toUpperCase() !== 'ALL') {
    params.push(query.plan.trim());
    const idx = params.length;
    clauses.push(
      `(LOWER(r.plan_name) = LOWER($${idx}) OR LOWER(COALESCE(pl.name, '')) = LOWER($${idx}) OR LOWER(COALESCE(pl.display_name, '')) = LOWER($${idx}))`,
    );
  }
  if (query.startDate) {
    params.push(`${query.startDate}T00:00:00.000Z`);
    clauses.push(`r.requested_at >= $${params.length}::timestamptz`);
  }
  if (query.endDate) {
    params.push(`${query.endDate}T23:59:59.999Z`);
    clauses.push(`r.requested_at <= $${params.length}::timestamptz`);
  }
  if (query.search?.trim()) {
    params.push(`%${query.search.trim()}%`);
    const idx = params.length;
    clauses.push(
      `(r.refund_number ILIKE $${idx} OR p.transaction_id ILIKE $${idx} OR b.name ILIKE $${idx})`,
    );
  }

  return {
    whereSql: `WHERE ${clauses.join(' AND ')}`,
    params,
  };
}

function mapRefundListItem(row: Record<string, unknown>): RefundListItemDto {
  return {
    id: String(row.id),
    refundNumber: String(row.refund_number),
    paymentId: String(row.payment_id),
    transactionId: String(row.transaction_id),
    businessId: String(row.business_id),
    businessName: String(row.business_name),
    businessEmail: String(row.business_email),
    subscriptionId: row.subscription_id ? String(row.subscription_id) : null,
    planName: String(row.resolved_plan_name || row.plan_name || '—'),
    originalAmount: toNumber(row.original_amount),
    requestedAmount: toNumber(row.requested_amount),
    currency: String(row.currency || 'INR'),
    requestDate: toIso(row.requested_at),
    status: String(row.status).toUpperCase() as RefundStatus,
  };
}

export function createRefundRepository(pool: Pool | null) {
  function assertPool(): Pool {
    if (!pool) {
      throw new Error('PostgreSQL connection pool is required for Refund Management APIs.');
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

  async function listPlanOptions(): Promise<RefundPlanOptionDto[]> {
    const pg = assertPool();
    const res = await pg.query(`
      SELECT name, display_name
      FROM (
        SELECT DISTINCT
          r.plan_name AS name,
          COALESCE(NULLIF(TRIM(pl.display_name), ''), r.plan_name) AS display_name
        FROM refunds r
        ${REFUND_JOINS_SQL}
        WHERE ${BUSINESS_SCOPE_SQL}
      ) AS options
      ORDER BY LOWER(display_name) ASC
    `);
    return res.rows.map((row) => ({
      name: String(row.name),
      displayName: String(row.display_name),
    }));
  }

  async function getStats(query: Partial<RefundListQuery> = {}): Promise<RefundStatsDto> {
    const pg = assertPool();
    const { whereSql, params } = buildWhere(query);

    const res = await pg.query(
      `
      SELECT
        COUNT(*)::int AS total_requests,
        COUNT(*) FILTER (WHERE r.status = 'REQUESTED')::int AS pending_refunds,
        COUNT(*) FILTER (WHERE r.status = 'APPROVED')::int AS approved_refunds,
        COUNT(*) FILTER (WHERE r.status = 'PROCESSING')::int AS processing_refunds,
        COUNT(*) FILTER (WHERE r.status = 'COMPLETED')::int AS completed_refunds,
        COUNT(*) FILTER (WHERE r.status = 'REJECTED')::int AS rejected_refunds,
        COUNT(*) FILTER (WHERE r.status = 'FAILED')::int AS failed_refunds,
        COALESCE(SUM(r.requested_amount) FILTER (WHERE r.status = 'COMPLETED'), 0) AS total_refunded_amount
      FROM refunds r
      ${REFUND_JOINS_SQL}
      ${whereSql}
      `,
      params,
    );

    const row = res.rows[0] ?? {};
    return {
      totalRefundRequests: toInt(row.total_requests),
      pendingRefunds: toInt(row.pending_refunds),
      approvedRefunds: toInt(row.approved_refunds),
      processingRefunds: toInt(row.processing_refunds),
      completedRefunds: toInt(row.completed_refunds),
      rejectedRefunds: toInt(row.rejected_refunds),
      failedRefunds: toInt(row.failed_refunds),
      totalRefundedAmount: toNumber(row.total_refunded_amount),
      currency: 'INR',
    };
  }

  async function listRefunds(query: RefundListQuery): Promise<RefundListResponseDto> {
    const pg = assertPool();
    const { whereSql, params } = buildWhere(query);
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM refunds r
        ${REFUND_JOINS_SQL}
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          r.id,
          r.refund_number,
          r.payment_id,
          p.transaction_id,
          r.business_id,
          b.name AS business_name,
          b.email AS business_email,
          r.subscription_id,
          r.plan_name,
          COALESCE(NULLIF(TRIM(pl.display_name), ''), r.plan_name) AS resolved_plan_name,
          r.original_amount,
          r.requested_amount,
          r.currency,
          r.requested_at,
          r.status
        FROM refunds r
        ${REFUND_JOINS_SQL}
        ${whereSql}
        ORDER BY r.requested_at DESC, r.created_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    const total = toInt(countRes.rows[0]?.total);
    return {
      refunds: rowsRes.rows.map((r) => mapRefundListItem(r)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(Math.ceil(total / query.limit), 1),
      },
    };
  }

  async function getRefundById(id: string): Promise<RefundDetailsDto | null> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT
        r.*,
        p.transaction_id,
        p.amount AS payment_amount,
        p.status AS payment_status,
        p.payment_method,
        p.gateway_reference,
        COALESCE(p.paid_at, p.created_at) AS payment_date,
        b.name AS business_name,
        b.email AS business_email,
        COALESCE(NULLIF(TRIM(pl.display_name), ''), r.plan_name) AS resolved_plan_name,
        COALESCE((
          SELECT SUM(r2.requested_amount)
          FROM refunds r2
          WHERE r2.payment_id = r.payment_id AND r2.status = 'COMPLETED'
        ), 0) AS completed_refunded_total
      FROM refunds r
      ${REFUND_JOINS_SQL}
      WHERE r.id = $1
        AND ${BUSINESS_SCOPE_SQL}
      LIMIT 1
      `,
      [id],
    );

    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    const base = mapRefundListItem(row);
    const paymentAmount = toNumber(row.payment_amount);
    const completedTotal = toNumber(row.completed_refunded_total);

    return {
      ...base,
      reason: String(row.reason),
      adminRemarks: row.admin_remarks ? String(row.admin_remarks) : null,
      rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
      gatewayName: row.gateway_name ? String(row.gateway_name) : null,
      gatewayPaymentId: row.gateway_payment_id
        ? String(row.gateway_payment_id)
        : row.gateway_reference
          ? String(row.gateway_reference)
          : null,
      gatewayRefundId: row.gateway_refund_id ? String(row.gateway_refund_id) : null,
      failureReason: row.failure_reason ? String(row.failure_reason) : null,
      paymentStatus: String(row.payment_status),
      paymentMethod: row.payment_method ? String(row.payment_method) : 'Unspecified',
      paymentDate: toNullableIso(row.payment_date),
      alreadyRefundedAmount: completedTotal,
      remainingRefundableAmount: roundMoney(Math.max(paymentAmount - completedTotal, 0)),
      approvedByEmail: row.approved_by_email ? String(row.approved_by_email) : null,
      rejectedByEmail: row.rejected_by_email ? String(row.rejected_by_email) : null,
      processedByEmail: row.processed_by_email ? String(row.processed_by_email) : null,
      approvedAt: toNullableIso(row.approved_at),
      rejectedAt: toNullableIso(row.rejected_at),
      processingStartedAt: toNullableIso(row.processing_started_at),
      completedAt: toNullableIso(row.completed_at),
      failedAt: toNullableIso(row.failed_at),
      updatedAt: toIso(row.updated_at),
    };
  }

  /**
   * Acquires row-level FOR UPDATE locks on both refund and parent payment rows
   * to prevent duplicate processing and over-refunding races.
   */
  async function lockRefundForUpdate(
    client: PoolClient,
    refundId: string,
  ): Promise<LockedRefundContext | null> {
    const refRes = await client.query(
      `
      SELECT r.*
      FROM refunds r
      LEFT JOIN subscriptions s ON s.id = r.subscription_id
      WHERE r.id = $1
        AND ${BUSINESS_SCOPE_SQL}
      FOR UPDATE OF r
      `,
      [refundId],
    );

    if (refRes.rows.length === 0) return null;
    const r = refRes.rows[0];

    const payRes = await client.query(
      `SELECT id, transaction_id, amount, status, COALESCE(refunded_amount, 0) AS refunded_amount, gateway_reference FROM payments WHERE id = $1 FOR UPDATE`,
      [r.payment_id],
    );
    if (payRes.rows.length === 0) return null;
    const p = payRes.rows[0];

    const totalsRes = await client.query(
      `
      SELECT
        COALESCE(SUM(requested_amount) FILTER (WHERE status = 'COMPLETED'), 0) AS completed_total,
        COALESCE(SUM(requested_amount) FILTER (WHERE status = 'PROCESSING' AND id <> $2), 0) AS processing_total
      FROM refunds
      WHERE payment_id = $1
      `,
      [r.payment_id, refundId],
    );

    return {
      refund: {
        id: String(r.id),
        refundNumber: String(r.refund_number),
        paymentId: String(r.payment_id),
        businessId: String(r.business_id),
        requestedAmount: toNumber(r.requested_amount),
        currency: String(r.currency || 'INR'),
        status: String(r.status).toUpperCase() as RefundStatus,
        reason: String(r.reason),
        gatewayPaymentId: r.gateway_payment_id ? String(r.gateway_payment_id) : null,
        adminRemarks: r.admin_remarks ? String(r.admin_remarks) : null,
      },
      payment: {
        id: String(p.id),
        transactionId: String(p.transaction_id),
        amount: toNumber(p.amount),
        status: String(p.status).toUpperCase(),
        refundedAmount: toNumber(p.refunded_amount),
        gatewayReference: p.gateway_reference ? String(p.gateway_reference) : null,
      },
      completedRefundedTotal: toNumber(totalsRes.rows[0]?.completed_total),
      inFlightProcessingTotal: toNumber(totalsRes.rows[0]?.processing_total),
    };
  }

  async function writeAuditLog(
    client: PoolClient,
    params: {
      actorUserId: string;
      actorEmail: string;
      refundId: string;
      action: string;
      description: string;
      reason?: string | null;
      metadata?: Record<string, unknown>;
    },
  ): Promise<void> {
    await client.query(
      `
      INSERT INTO audit_logs (
        id, actor_user_id, actor_email, entity_type, entity_id,
        action, description, reason, metadata, created_at
      ) VALUES ($1, $2, $3, 'REFUND', $4, $5, $6, $7, $8::jsonb, NOW())
      `,
      [
        crypto.randomUUID(),
        params.actorUserId,
        params.actorEmail,
        params.refundId,
        params.action,
        params.description,
        params.reason ?? null,
        JSON.stringify(params.metadata ?? {}),
      ],
    );
  }

  async function markApproved(
    client: PoolClient,
    params: {
      refundId: string;
      adminRemarks?: string;
      actorUserId: string;
      actorEmail: string;
    },
  ): Promise<void> {
    await client.query(
      `
      UPDATE refunds
      SET
        status = 'APPROVED',
        admin_remarks = COALESCE($1, admin_remarks),
        approved_by = $2,
        approved_by_email = $3,
        approved_at = NOW(),
        updated_at = NOW()
      WHERE id = $4
      `,
      [params.adminRemarks ?? null, params.actorUserId, params.actorEmail, params.refundId],
    );
  }

  async function markRejected(
    client: PoolClient,
    params: {
      refundId: string;
      rejectionReason: string;
      adminRemarks?: string;
      actorUserId: string;
      actorEmail: string;
    },
  ): Promise<void> {
    await client.query(
      `
      UPDATE refunds
      SET
        status = 'REJECTED',
        rejection_reason = $1,
        admin_remarks = COALESCE($2, admin_remarks),
        rejected_by = $3,
        rejected_by_email = $4,
        rejected_at = NOW(),
        updated_at = NOW()
      WHERE id = $5
      `,
      [
        params.rejectionReason,
        params.adminRemarks ?? null,
        params.actorUserId,
        params.actorEmail,
        params.refundId,
      ],
    );
  }

  async function markProcessing(
    client: PoolClient,
    params: {
      refundId: string;
      adminRemarks?: string;
      actorUserId: string;
      actorEmail: string;
      gatewayName: string;
    },
  ): Promise<void> {
    await client.query(
      `
      UPDATE refunds
      SET
        status = 'PROCESSING',
        gateway_name = $1,
        admin_remarks = COALESCE($2, admin_remarks),
        processed_by = $3,
        processed_by_email = $4,
        processing_started_at = NOW(),
        failure_reason = NULL,
        updated_at = NOW()
      WHERE id = $5
      `,
      [
        params.gatewayName,
        params.adminRemarks ?? null,
        params.actorUserId,
        params.actorEmail,
        params.refundId,
      ],
    );
  }

  async function markCompleted(
    client: PoolClient,
    params: {
      refundId: string;
      paymentId: string;
      refundAmount: number;
      originalPaymentAmount: number;
      previousCompletedTotal: number;
      refundReason: string;
      gatewayRefundId: string;
      gatewayResponse: Record<string, string | number | boolean | null>;
    },
  ): Promise<void> {
    const newTotalRefunded = roundMoney(params.previousCompletedTotal + params.refundAmount);
    const isFullRefund = newTotalRefunded >= params.originalPaymentAmount;

    await client.query(
      `
      UPDATE refunds
      SET
        status = 'COMPLETED',
        gateway_refund_id = $1,
        gateway_response = $2::jsonb,
        completed_at = NOW(),
        updated_at = NOW()
      WHERE id = $3
      `,
      [params.gatewayRefundId, JSON.stringify(params.gatewayResponse), params.refundId],
    );

    await client.query(
      `
      UPDATE payments
      SET
        refunded_amount = $1,
        refund_reason = $2,
        refunded_at = NOW(),
        status = CASE WHEN $3::boolean THEN 'REFUNDED' ELSE status END,
        updated_at = NOW()
      WHERE id = $4
      `,
      [
        Math.min(newTotalRefunded, params.originalPaymentAmount),
        params.refundReason,
        isFullRefund,
        params.paymentId,
      ],
    );
  }

  async function markFailed(
    client: PoolClient,
    params: {
      refundId: string;
      failureReason: string;
      gatewayName: string;
      gatewayResponse?: Record<string, string | number | boolean | null>;
    },
  ): Promise<void> {
    await client.query(
      `
      UPDATE refunds
      SET
        status = 'FAILED',
        gateway_name = $1,
        failure_reason = $2,
        gateway_response = $3::jsonb,
        failed_at = NOW(),
        updated_at = NOW()
      WHERE id = $4
      `,
      [
        params.gatewayName,
        params.failureReason,
        params.gatewayResponse ? JSON.stringify(params.gatewayResponse) : null,
        params.refundId,
      ],
    );
  }

  return {
    withTransaction,
    listPlanOptions,
    getStats,
    listRefunds,
    getRefundById,
    lockRefundForUpdate,
    writeAuditLog,
    markApproved,
    markRejected,
    markProcessing,
    markCompleted,
    markFailed,
  };
}

export type RefundRepository = ReturnType<typeof createRefundRepository>;
