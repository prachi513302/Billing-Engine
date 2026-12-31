/** Super Admin: captured plan-change payments that could not be applied. */
import type { Pool } from 'pg';
import { NotFoundError, ServiceUnavailableError } from '../../utils/app-error';
import type { AuthenticatedContext } from '../auth/types/auth.types';
import { toNullableIso, toNumber } from '../subscription/subscription.utils';

export interface ResolveInput {
  type: 'BUSINESS' | 'CUSTOMER';
  note: string;
  refundReference?: string;
}

export function createReconciliationService(pool: Pool | null) {
  function db(): Pool {
    if (!pool) {
      throw new ServiceUnavailableError('This needs a PostgreSQL database.', 'DATABASE_UNAVAILABLE');
    }
    return pool;
  }

  return {
    async list() {
      const res = await db().query(
        `SELECT 'BUSINESS' AS type, c.id, c.status, c.review_reason, c.resolution_note,
                c.refund_reference, c.resolved_at, c.updated_at, b.name AS business_name,
                c.requested_by_email AS payer, COALESCE(pl.display_name, pl.name) AS plan_name,
                p.amount, p.razorpay_order_id, p.razorpay_payment_id
         FROM subscription_changes c
         JOIN subscriptions s ON s.id = c.subscription_id
         JOIN businesses b ON b.id = s.business_id
         JOIN plans pl ON pl.id = c.to_plan_id
         LEFT JOIN payments p ON p.id = c.payment_id
         WHERE c.status IN ('NEEDS_RECONCILIATION', 'RESOLVED')
         UNION ALL
         SELECT 'CUSTOMER', c.id, c.status, c.review_reason, c.resolution_note,
                c.refund_reference, c.resolved_at, c.updated_at, b.name,
                u.email, c.to_offering_name, p.amount, p.razorpay_order_id, p.razorpay_payment_id
         FROM customer_plan_changes c
         JOIN businesses b ON b.id = c.business_id
         JOIN users u ON u.id = c.customer_id
         LEFT JOIN customer_purchases p ON p.id = c.payment_purchase_id
         WHERE c.status IN ('NEEDS_RECONCILIATION', 'RESOLVED')
         ORDER BY updated_at DESC
         LIMIT 200`,
      );
      return res.rows.map((row) => ({
        id: String(row.id),
        type: row.type as 'BUSINESS' | 'CUSTOMER',
        status: String(row.status),
        businessName: String(row.business_name),
        payer: String(row.payer ?? ''),
        planName: String(row.plan_name),
        amount: toNumber(row.amount),
        orderId: String(row.razorpay_order_id ?? ''),
        paymentId: String(row.razorpay_payment_id ?? ''),
        reason: String(row.review_reason ?? ''),
        note: (row.resolution_note as string | null) ?? null,
        refundReference: (row.refund_reference as string | null) ?? null,
        resolvedAt: toNullableIso(row.resolved_at),
        updatedAt: toNullableIso(row.updated_at),
      }));
    },

    async resolve(auth: AuthenticatedContext, id: string, input: ResolveInput): Promise<void> {
      const table = input.type === 'BUSINESS' ? 'subscription_changes' : 'customer_plan_changes';
      const res = await db().query(
        `UPDATE ${table}
         SET status = 'RESOLVED', resolved_at = NOW(), resolved_by_user_id = $2, resolution_note = $3,
             refund_reference = $4, updated_at = NOW()
         WHERE id = $1 AND status = 'NEEDS_RECONCILIATION'`,
        [id, auth.userId, input.note, input.refundReference || null],
      );
      if (!res.rowCount) throw new NotFoundError('Nothing to resolve.', 'RECONCILIATION_NOT_FOUND');
    },
  };
}

export type ReconciliationService = ReturnType<typeof createReconciliationService>;
