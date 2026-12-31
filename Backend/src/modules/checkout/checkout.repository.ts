/**
 * SQL for both checkout flows. Platform payments live in `payments`
 * (Business -> Admin); storefront sales live in `customer_purchases`
 * (Customer -> Business). Nothing here mixes the two.
 * //Database Access Layer
 */
import crypto from 'crypto';
import { Pool, type QueryResultRow } from 'pg';
import { ConflictError, ServiceUnavailableError } from '../../utils/app-error';

export function createCheckoutRepository(pool: Pool | null) {
  // Lock holders use their own connections so the work they do can never
  // starve for one in the main pool.
  let lockPool: Pool | null = null;

  function db(): Pool {
    if (!pool) {
      throw new ServiceUnavailableError('Payments need a PostgreSQL database.', 'DATABASE_UNAVAILABLE');
    }
    return pool;
  }

  async function one(sql: string, params: unknown[]): Promise<QueryResultRow | null> {
    return (await db().query(sql, params)).rows[0] ?? null;
  }

  async function many(sql: string, params: unknown[]): Promise<QueryResultRow[]> {
    return (await db().query(sql, params)).rows;
  }

  /** Runs `fn` while holding a database-wide lock for `key`. */
  async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    lockPool ??= new Pool({ ...db().options, max: 5 });
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const client = await lockPool.connect();
      let locked = false;
      try {
        const res = await client.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok', [key]);
        locked = res.rows[0].ok === true;
        if (locked) return await fn();
      } finally {
        if (locked) await client.query('SELECT pg_advisory_unlock(hashtext($1))', [key]);
        client.release();
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new ConflictError('This payment is already being processed. Please try again.', 'PAYMENT_BUSY');
  }

  return {
    withLock,
    async close(): Promise<void> {
      await lockPool?.end();
      lockPool = null;
    },

    findUser: (id: string) =>
      one('SELECT id, full_name, email, phone_number FROM users WHERE id = $1', [id]),
    findBusiness: (id: string) => one('SELECT * FROM businesses WHERE id = $1', [id]),
    findBusinessBySlug: (slug: string) =>
      one('SELECT * FROM businesses WHERE LOWER(slug) = $1', [slug.trim().toLowerCase()]),

    // -----------------------------------------------------------------------
    // Business -> Admin
    // -----------------------------------------------------------------------
    findPlan: (id: string) => one('SELECT * FROM plans WHERE id = $1', [id]),

    /** The business's own platform subscription, not one of its customers'. */
    findPlatformSubscription: (businessId: string) =>
      one(
        `SELECT * FROM subscriptions
         WHERE business_id = $1 AND customer_id IS NULL
         ORDER BY CASE status WHEN 'ACTIVE' THEN 0 WHEN 'PENDING' THEN 1 WHEN 'EXPIRED' THEN 2 ELSE 3 END,
                  created_at DESC
         LIMIT 1`,
        [businessId],
      ),

    findPendingPlanPayment: (businessId: string, planId: string, billingCycle: string, amount: number) =>
      one(
        `SELECT * FROM payments
         WHERE business_id = $1 AND plan_id = $2 AND billing_cycle = $3 AND amount = $4
           AND status = 'PENDING' AND razorpay_order_id IS NOT NULL AND change_id IS NULL
         ORDER BY created_at DESC LIMIT 1`,
        [businessId, planId, billingCycle, amount],
      ),

    findPlanPaymentByOrder: (orderId: string) =>
      one('SELECT * FROM payments WHERE razorpay_order_id = $1', [orderId]),

    async insertPlanPayment(data: {
      businessId: string;
      userId: string;
      planId: string;
      planName: string;
      billingCycle: string;
      amount: number;
      currency: string;
      orderId: string;
    }): Promise<void> {
      await db().query(
        `INSERT INTO payments (
           id, transaction_id, business_id, plan_id, plan_name, billing_cycle, amount, currency,
           status, payment_method, razorpay_order_id, created_by_user_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING', 'RAZORPAY', $9, $10)`,
        [
          crypto.randomUUID(),
          `TXN-RZP-${crypto.randomBytes(8).toString('hex').toUpperCase()}`,
          data.businessId,
          data.planId,
          data.planName,
          data.billingCycle,
          data.amount,
          data.currency,
          data.orderId,
          data.userId,
        ],
      );
    },

    markPlanPaymentSuccess: (orderId: string, paymentId: string) =>
      one(
        `UPDATE payments
         SET status = 'SUCCESS', razorpay_payment_id = $2, gateway_reference = $2,
             failure_reason = NULL, paid_at = COALESCE(paid_at, NOW()), updated_at = NOW()
         WHERE razorpay_order_id = $1
         RETURNING *`,
        [orderId, paymentId],
      ),

    /** A successful payment is never downgraded. */
    markPlanPaymentFailed: (orderId: string, reason: string) =>
      one(
        `UPDATE payments SET status = 'FAILED', failure_reason = $2, updated_at = NOW()
         WHERE razorpay_order_id = $1 AND status <> 'SUCCESS'
         RETURNING *`,
        [orderId, reason],
      ),

    // -----------------------------------------------------------------------
    // Customer -> Business
    // -----------------------------------------------------------------------
    findPurchaseByOrder: (orderId: string) =>
      one('SELECT * FROM customer_purchases WHERE razorpay_order_id = $1', [orderId]),

    findPendingPurchase: (customerId: string, offeringId: string) =>
      one(
        `SELECT * FROM customer_purchases
         WHERE customer_id = $1 AND offering_id = $2 AND status = 'PENDING'`,
        [customerId, offeringId],
      ),

    /** A paid purchase that still gives access. Service deliveries can be bought again. */
    findActivePurchase: (customerId: string, offeringId: string) =>
      one(
        `SELECT * FROM customer_purchases
         WHERE customer_id = $1 AND offering_id = $2 AND status = 'SUCCESS'
           AND (billing_period = 'LIFETIME' OR access_ends_at > NOW())
         LIMIT 1`,
        [customerId, offeringId],
      ),

    /** A running subscription with this business in the same category, other than this plan. */
    findOtherSubscription: (customerId: string, offeringId: string) =>
      one(
        `SELECT p.offering_name
         FROM customer_purchases p
         JOIN business_offerings mine ON mine.id = p.offering_id
         JOIN business_offerings wanted ON wanted.id = $2
         WHERE p.customer_id = $1 AND p.status = 'SUCCESS' AND p.offering_type = 'SUBSCRIPTION'
           AND p.access_ends_at > NOW() AND p.offering_id <> wanted.id
           AND wanted.offering_type = 'SUBSCRIPTION' AND mine.business_id = wanted.business_id
           AND mine.category IS NOT DISTINCT FROM wanted.category
         LIMIT 1`,
        [customerId, offeringId],
      ),

    /** Buying from the website replaces a plan change that was never paid. */
    async cancelDueChanges(customerId: string, offeringId: string): Promise<void> {
      await db().query(
        `UPDATE customer_plan_changes c
         SET status = 'CANCELLED', updated_at = NOW()
         FROM business_offerings wanted, customer_purchases p, business_offerings mine
         WHERE c.customer_id = $1 AND c.status = 'AWAITING_PAYMENT' AND c.timing = 'RENEWAL'
           AND wanted.id = $2 AND p.id = c.from_purchase_id AND mine.id = p.offering_id
           AND mine.business_id = wanted.business_id
           AND mine.category IS NOT DISTINCT FROM wanted.category`,
        [customerId, offeringId],
      );
    },

    async insertPurchase(data: {
      businessId: string;
      customerId: string;
      offeringId: string;
      offeringName: string;
      offeringType: string;
      amount: number;
      currency: string;
      billingPeriod: string;
      linkedAccountId: string | null;
      orderId: string;
      transferId: string | null;
      keyId: string;
    }): Promise<void> {
      await db().query(
        `INSERT INTO customer_purchases (
           id, business_id, customer_id, offering_id, offering_name, offering_type, amount,
           currency, billing_period, linked_account_id, razorpay_order_id, razorpay_transfer_id,
           razorpay_key_id, plan_price_paise
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          crypto.randomUUID(),
          data.businessId,
          data.customerId,
          data.offeringId,
          data.offeringName,
          data.offeringType,
          data.amount,
          data.currency,
          data.billingPeriod,
          data.linkedAccountId,
          data.orderId,
          data.transferId,
          data.keyId,
          Math.round(data.amount * 100),
        ],
      );
    },

    /** Payment success only. Settlement is a separate state that starts as PENDING. */
    markPurchaseSuccess: (orderId: string, paymentId: string, accessEndsAt: Date | null) =>
      one(
        `UPDATE customer_purchases
         SET status = 'SUCCESS', razorpay_payment_id = $2, access_ends_at = $3,
             settlement_status = CASE WHEN settlement_status = 'NOT_STARTED' AND linked_account_id IS NOT NULL
                                      THEN 'PENDING' ELSE settlement_status END,
             failure_reason = NULL, paid_at = COALESCE(paid_at, NOW()),
             period_start_at = COALESCE(period_start_at, NOW()), updated_at = NOW()
         WHERE razorpay_order_id = $1
         RETURNING *`,
        [orderId, paymentId, accessEndsAt],
      ),

    markPurchaseFailed: (orderId: string, reason: string) =>
      one(
        `UPDATE customer_purchases SET status = 'FAILED', failure_reason = $2, updated_at = NOW()
         WHERE razorpay_order_id = $1 AND status <> 'SUCCESS'
         RETURNING *`,
        [orderId, reason],
      ),

    findPurchaseForTransfer: (transferId: string, source: string) =>
      one(
        `SELECT * FROM customer_purchases
         WHERE razorpay_transfer_id = $1 OR razorpay_order_id = $2 OR razorpay_payment_id = $2
         LIMIT 1`,
        [transferId, source],
      ),

    async setSettlement(
      id: string,
      settlement: 'PENDING' | 'TRANSFERRED' | 'FAILED',
      transferId: string,
      reason: string | null = null,
    ): Promise<void> {
      await db().query(
        `UPDATE customer_purchases
         SET settlement_status = $2, razorpay_transfer_id = COALESCE(razorpay_transfer_id, $3),
             failure_reason = $4, updated_at = NOW()
         WHERE id = $1`,
        [id, settlement, transferId, reason],
      );
    },

    listPurchasesForCustomer: (customerId: string, businessId: string) =>
      many(
        `SELECT * FROM customer_purchases
         WHERE customer_id = $1 AND business_id = $2
         ORDER BY created_at DESC LIMIT 100`,
        [customerId, businessId],
      ),

    listPurchasesForBusiness: (businessId: string, limit: number, offset: number) =>
      many(
        `SELECT p.*, u.full_name AS customer_name, u.email AS customer_email,
                u.phone_number AS customer_phone, COUNT(*) OVER() AS total_count
         FROM customer_purchases p
         JOIN users u ON u.id = p.customer_id
         WHERE p.business_id = $1
         ORDER BY p.created_at DESC
         LIMIT $2 OFFSET $3`,
        [businessId, limit, offset],
      ),

    // -----------------------------------------------------------------------
    // Admin: Route setup
    // -----------------------------------------------------------------------
    setLinkedAccount: (businessId: string, accountId: string | null, accountStatus: string | null) =>
      one(
        `UPDATE businesses
         SET razorpay_account_id = $2::text,
             razorpay_account_status = $3,
             razorpay_onboarding_status = CASE WHEN $2::text IS NULL THEN 'NOT_STARTED' ELSE 'PENDING' END,
             razorpay_route_enabled = FALSE,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [businessId, accountId, accountStatus],
      ),

    setRouteEnabled: (businessId: string, enabled: boolean) =>
      one(
        `UPDATE businesses SET razorpay_route_enabled = $2, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [businessId, enabled],
      ),

    // -----------------------------------------------------------------------
    // Webhook events
    // -----------------------------------------------------------------------
    /** Returns false when this event was already processed successfully. */
    async startWebhookEvent(eventId: string, eventType: string): Promise<boolean> {
      const res = await db().query(
        `INSERT INTO razorpay_webhook_events (event_id, event_type)
         VALUES ($1, $2)
         ON CONFLICT (event_id) DO UPDATE
           SET status = 'PROCESSING', attempts = razorpay_webhook_events.attempts + 1
           WHERE razorpay_webhook_events.status <> 'PROCESSED'
         RETURNING event_id`,
        [eventId, eventType],
      );
      return res.rows.length > 0;
    },

    async finishWebhookEvent(eventId: string, error: string | null): Promise<void> {
      await db().query(
        `UPDATE razorpay_webhook_events
         SET status = $2, last_error = $3,
             processed_at = CASE WHEN $3::text IS NULL THEN NOW() ELSE NULL END
         WHERE event_id = $1`,
        [eventId, error ? 'FAILED' : 'PROCESSED', error],
      );
    },
  };
}

export type CheckoutRepository = ReturnType<typeof createCheckoutRepository>;
