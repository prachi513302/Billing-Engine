/** Customer -> Business: a customer moves between a business's subscription plans. */
import crypto from 'crypto';
import type { Pool, PoolClient, QueryResultRow } from 'pg';
import { logger } from '../../config/logger';
import { deleteCacheByPattern } from '../../config/redis-cache';
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
} from '../../utils/app-error';
import type { AuthenticatedContext } from '../auth/types/auth.types';
import type { CheckoutRepository } from '../checkout/checkout.repository';
import {
  customerAccount,
  findOrderOutcome,
  normalizeContact,
  platformAccount,
  publicKeyId,
  toPaise,
} from '../checkout/razorpay-gateway';
import { notifyPaymentNeedsReview } from '../notifications/notification-events.service';
import { createSubscriptionRepository } from '../subscription/subscription.repository';
import { toNullableIso, toNumber } from '../subscription/subscription.utils';
import { gatewayPaidAt } from './gateway-time';
import {
  changeView,
  quoteView,
  rupees,
  type ApplyOutcome,
  type CompanyPlans,
  type PlanOption,
  type PlanOverview,
  type StartResult,
} from './plan-change.types';
import { advance, quoteChange, QUOTE_MINUTES, type ChangeQuote } from './proration';

/** Creates a Razorpay order for a customer payment. */
export interface OrderCreator {
  createGatewayOrder(
    business: QueryResultRow,
    paise: number,
  ): Promise<{
    orderId: string;
    account: string | null;
    transferId: string | null;
    keyId: string;
    publicKey: string;
  }>;
  /** Whether this business can take a payment now. */
  availability(slug: string): Promise<{ available: boolean; message: string | null }>;
}

/** "MONTH:3" or "YEAR:1", as stored on a subscription purchase. */
function periodMonths(billingPeriod: unknown): number {
  const [unit, count] = String(billingPeriod).split(':');
  return (unit === 'YEAR' ? 12 : 1) * Number(count);
}

const offeringPeriod = (o: QueryResultRow) => `${o.billing_interval_unit}:${o.billing_interval_count}`;
const pricePaise = (p: QueryResultRow) => Number(p.plan_price_paise ?? toPaise(toNumber(p.amount)));
const features = (o: QueryResultRow) =>
  Array.isArray(o.features)
    ? o.features.map((f: unknown) => String(f).replace(/^\s*[-•]\s*/, '')).filter(Boolean)
    : [];

/** Scheduled changes whose renewal date has arrived now wait for payment. */
export async function applyDueCustomerPlanChanges(pool: Pool): Promise<number> {
  const res = await pool.query(
    `UPDATE customer_plan_changes SET status = 'AWAITING_PAYMENT', updated_at = NOW()
     WHERE status = 'PENDING' AND effective_date <= NOW()`,
  );
  return res.rowCount ?? 0;
}

export function createCustomerPlanChangeService(
  repo: CheckoutRepository,
  pool: Pool | null,
  purchases: OrderCreator,
) {
  const transactions = createSubscriptionRepository(pool);

  function db(): Pool {
    if (!pool) {
      throw new ServiceUnavailableError('Plan changes need a PostgreSQL database.', 'DATABASE_UNAVAILABLE');
    }
    return pool;
  }

  const one = async (sql: string, params: unknown[]) =>
    (await db().query(sql, params)).rows[0] as QueryResultRow | undefined;

  const accountFor = (purchase: QueryResultRow) =>
    purchase.linked_account_id ? platformAccount : customerAccount;

  /**
   * Another customer's purchase is reported as missing. A replaced purchase leads
   * to the one that replaced it, so an open page keeps showing the current plan.
   */
  async function ownSource(auth: AuthenticatedContext, purchaseId: string): Promise<QueryResultRow> {
    const source = await one(
      `SELECT p.*, o.category
       FROM customer_purchases p JOIN business_offerings o ON o.id = p.offering_id
       WHERE p.id = $1 AND p.customer_id = $2 AND p.status = 'SUCCESS' AND p.offering_type = 'SUBSCRIPTION'`,
      [purchaseId, auth.userId],
    );
    if (!source) throw new NotFoundError('Subscription not found.', 'PURCHASE_NOT_FOUND');
    return source.replaced_by_purchase_id
      ? ownSource(auth, String(source.replaced_by_purchase_id))
      : source;
  }

  const openChange = (purchaseId: unknown) =>
    one(
      `SELECT * FROM customer_plan_changes
       WHERE from_purchase_id = $1 AND status IN ('PENDING', 'AWAITING_PAYMENT')`,
      [purchaseId],
    );

  const isActive = (source: QueryResultRow) => new Date(source.access_ends_at).getTime() > Date.now();

  /** A scheduled change that has come due and is waiting for the customer to pay. */
  const isDue = (change: QueryResultRow | undefined) =>
    change?.status === 'AWAITING_PAYMENT' && change.timing === 'RENEWAL';

  /** Subscriptions of the same business and category as the one being changed. */
  const eligiblePlans = async (source: QueryResultRow) =>
    (
      await db().query(
        `SELECT * FROM business_offerings
         WHERE business_id = $1 AND offering_type = 'SUBSCRIPTION' AND status = 'ACTIVE'
           AND currency = 'INR' AND price >= 1 AND category IS NOT DISTINCT FROM $2
         ORDER BY price, name`,
        [source.business_id, source.category],
      )
    ).rows;

  async function blockedReason(source: QueryResultRow, open: QueryResultRow | undefined) {
    const business = await repo.findBusiness(String(source.business_id));
    if (!business || business.status !== 'ACTIVE' || business.is_public_website_enabled === false) {
      return 'This business is not available right now.';
    }
    if (!isActive(source) && !isDue(open)) {
      return 'This subscription has ended. Buy a plan from the business website.';
    }
    return null;
  }

  function quoteFor(source: QueryResultRow, target: QueryResultRow): ChangeQuote {
    const now = new Date();
    const toPrice = toPaise(toNumber(target.price));
    const months = periodMonths(offeringPeriod(target));
    const quote = quoteChange({
      fromPaise: pricePaise(source),
      fromMonths: periodMonths(source.billing_period),
      toPaise: toPrice,
      toMonths: months,
      periodStart: new Date(source.period_start_at ?? source.paid_at),
      periodEnd: new Date(source.access_ends_at),
      now,
    });
    if (isActive(source)) return quote;
    // The old period is over: the chosen plan starts a new one at full price.
    return {
      changeType: quote.changeType,
      timing: 'NOW',
      creditPaise: 0,
      chargePaise: toPrice,
      effectiveDate: now,
      newPeriodEnd: advance(now, months),
    };
  }

  async function prepare(auth: AuthenticatedContext, purchaseId: string, offeringId: string) {
    const source = await ownSource(auth, purchaseId);
    const open = await openChange(source.id);
    const blocked = await blockedReason(source, open);
    if (blocked) throw new ConflictError(blocked, 'PLAN_CHANGE_UNAVAILABLE');

    const target = (await eligiblePlans(source)).find((o) => o.id === offeringId);
    if (!target) throw new NotFoundError('This plan is not available for your subscription.', 'PLAN_NOT_FOUND');
    if (target.id === source.offering_id && isActive(source)) {
      throw new BadRequestError('This is already your plan.', 'SAME_PLAN_SELECTED');
    }
    const other = await repo.findActivePurchase(auth.userId, offeringId);
    if (other && other.id !== source.id) {
      throw new ConflictError('You already have this plan.', 'ALREADY_PURCHASED');
    }
    return { source, open, target, quote: quoteFor(source, target) };
  }

  async function insertChange(
    client: PoolClient,
    source: QueryResultRow,
    target: QueryResultRow,
    quote: ChangeQuote,
    data: { status: string; expiresAt?: Date; purchaseId?: string },
  ): Promise<string> {
    const id = crypto.randomUUID();
    await client.query(
      `INSERT INTO customer_plan_changes (
         id, business_id, customer_id, from_purchase_id, to_offering_id, to_offering_name,
         change_type, timing, from_price_paise, to_price_paise, to_billing_period, credit_paise,
         charge_paise, source_period_end, effective_date, quote_expires_at, payment_purchase_id, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
      [
        id,
        source.business_id,
        source.customer_id,
        source.id,
        target.id,
        target.name,
        quote.changeType,
        // Once the old period is over, the change no longer depends on it: it is a renewal.
        isActive(source) ? quote.timing : 'RENEWAL',
        pricePaise(source),
        toPaise(toNumber(target.price)),
        offeringPeriod(target),
        quote.creditPaise,
        quote.chargePaise,
        source.access_ends_at,
        quote.effectiveDate,
        data.expiresAt ?? null,
        data.purchaseId ?? null,
        data.status,
      ],
    );
    return id;
  }

  const cancelRow = async (client: PoolClient, changeId: unknown) => {
    const res = await client.query(
      `UPDATE customer_plan_changes SET status = 'CANCELLED', updated_at = NOW()
       WHERE id = $1 AND status IN ('PENDING', 'AWAITING_PAYMENT')
       RETURNING payment_purchase_id`,
      [changeId],
    );
    await client.query(
      `UPDATE customer_purchases
       SET status = 'FAILED', failure_reason = 'The plan change was cancelled or replaced.', updated_at = NOW()
       WHERE id = $1 AND status <> 'SUCCESS'`,
      [res.rows[0]?.payment_purchase_id ?? null],
    );
  };

  /** Ends the old plan and starts the new purchase. Both rows are already locked. */
  async function activate(
    client: PoolClient,
    change: QueryResultRow,
    source: QueryResultRow,
    purchaseId: string,
  ): Promise<void> {
    const now = new Date();
    const months = periodMonths(change.to_billing_period);
    // An unfinished period of the same length carries on; otherwise a new one starts.
    const carriesOn =
      new Date(source.access_ends_at).getTime() > now.getTime() &&
      months === periodMonths(source.billing_period);
    await client.query(
      `UPDATE customer_purchases
       SET period_start_at = $2, access_ends_at = $3, updated_at = NOW()
       WHERE id = $1`,
      [
        purchaseId,
        carriesOn ? (source.period_start_at ?? source.paid_at) : now,
        carriesOn ? source.access_ends_at : advance(now, months),
      ],
    );
    await client.query(
      `UPDATE customer_purchases
       SET replaced_by_purchase_id = $2, access_ends_at = LEAST(access_ends_at, NOW()), updated_at = NOW()
       WHERE id = $1`,
      [source.id, purchaseId],
    );
    await client.query(
      `UPDATE customer_plan_changes
       SET status = 'APPLIED', applied_at = NOW(), payment_purchase_id = $2, updated_at = NOW()
       WHERE id = $1`,
      [change.id, purchaseId],
    );
  }

  const refreshDashboard = (businessId: unknown) =>
    deleteCacheByPattern(`business:dashboard:${String(businessId)}:*`);

  /**
   * Handles a captured payment for a plan change. It either applies exactly the
   * change that was quoted, or keeps the money visible for a person to sort out.
   */
  async function applyPaid(purchase: QueryResultRow, razorpayPaymentId: string): Promise<ApplyOutcome> {
    const paidAt = await gatewayPaidAt(razorpayPaymentId, accountFor(purchase));
    let reason = '';

    const outcome = await transactions.withTransaction(async (client): Promise<ApplyOutcome> => {
      const ref = (
        await client.query('SELECT from_purchase_id FROM customer_plan_changes WHERE payment_purchase_id = $1', [
          purchase.id,
        ])
      ).rows[0];
      const source = (
        await client.query('SELECT * FROM customer_purchases WHERE id = $1 FOR UPDATE', [ref.from_purchase_id])
      ).rows[0];
      const change = (
        await client.query('SELECT * FROM customer_plan_changes WHERE payment_purchase_id = $1 FOR UPDATE', [
          purchase.id,
        ])
      ).rows[0];
      if (['APPLIED', 'NEEDS_RECONCILIATION', 'RESOLVED'].includes(String(change.status))) return 'DUPLICATE';

      // Paid, but access is only given by `activate`.
      await client.query(
        `UPDATE customer_purchases
         SET status = 'SUCCESS', razorpay_payment_id = $2, access_ends_at = $3, failure_reason = NULL,
             settlement_status = CASE WHEN settlement_status = 'NOT_STARTED' AND linked_account_id IS NOT NULL
                                      THEN 'PENDING' ELSE settlement_status END,
             paid_at = COALESCE(paid_at, $3), updated_at = NOW()
         WHERE id = $1`,
        [purchase.id, razorpayPaymentId, paidAt],
      );

      if (change.status !== 'AWAITING_PAYMENT') {
        reason = 'The change was cancelled or replaced before the payment arrived.';
      } else if (paidAt.getTime() > new Date(change.quote_expires_at).getTime()) {
        reason = 'The quote had expired when the payment was made.';
      } else if (
        source.replaced_by_purchase_id ||
        (change.timing === 'NOW' &&
          (new Date(source.access_ends_at).getTime() !== new Date(change.source_period_end).getTime() ||
            new Date(source.access_ends_at).getTime() <= paidAt.getTime()))
      ) {
        reason = 'The subscription changed after the quote.';
      } else if (toPaise(toNumber(purchase.amount)) !== Number(change.charge_paise)) {
        reason = 'The paid amount does not match the quote.';
      }

      if (reason) {
        await client.query(
          `UPDATE customer_plan_changes
           SET status = 'NEEDS_RECONCILIATION', review_reason = $2, updated_at = NOW()
           WHERE id = $1`,
          [change.id, reason],
        );
        return 'REVIEW';
      }
      await activate(client, change, source, String(purchase.id));
      return 'APPLIED';
    });

    if (outcome !== 'DUPLICATE') await refreshDashboard(purchase.business_id);
    if (outcome === 'REVIEW') {
      try {
        const business = await repo.findBusiness(String(purchase.business_id));
        await notifyPaymentNeedsReview({
          reference: razorpayPaymentId,
          businessName: String(business?.name ?? 'Business'),
          amount: toNumber(purchase.amount),
          currency: String(purchase.currency),
          reason,
          pool,
        });
      } catch (error) {
        logger.error({ err: error, purchaseId: purchase.id }, 'Payment review notification failed.');
      }
    }
    return outcome;
  }

  /** The purchase that pays for a plan change, if this one does. */
  const changeFor = (purchaseId: unknown) =>
    one('SELECT * FROM customer_plan_changes WHERE payment_purchase_id = $1', [purchaseId]);

  /** Every company the customer is associated with, and only those. */
  async function catalog(auth: AuthenticatedContext): Promise<CompanyPlans[]> {
    await applyDueCustomerPlanChanges(db());
    const [companies, held] = await Promise.all([
      db().query(
        `SELECT b.* FROM businesses b
         WHERE b.id IN (
           SELECT business_id FROM storefront_customers WHERE user_id = $1
           UNION SELECT business_id FROM customer_purchases WHERE customer_id = $1)
         ORDER BY b.name`,
        [auth.userId],
      ),
      // Running subscriptions, and ended ones whose next plan is waiting to be paid.
      db().query(
        `SELECT p.*, o.category
         FROM customer_purchases p JOIN business_offerings o ON o.id = p.offering_id
         WHERE p.customer_id = $1 AND p.status = 'SUCCESS' AND p.offering_type = 'SUBSCRIPTION'
           AND p.replaced_by_purchase_id IS NULL
           AND (p.access_ends_at > NOW() OR EXISTS (
             SELECT 1 FROM customer_plan_changes c
             WHERE c.from_purchase_id = p.id AND c.status = 'AWAITING_PAYMENT'))
           AND NOT EXISTS (
             SELECT 1 FROM customer_plan_changes r
             WHERE r.payment_purchase_id = p.id AND r.status IN ('NEEDS_RECONCILIATION', 'RESOLVED'))
         ORDER BY p.created_at`,
        [auth.userId],
      ),
    ]);

    return Promise.all(
      companies.rows.map(async (business): Promise<CompanyPlans> => {
        const own = held.rows.filter((p) => p.business_id === business.id);
        const open = business.status === 'ACTIVE' && business.is_public_website_enabled !== false;
        const slug = business.slug ? String(business.slug) : null;
        const payable =
          open && slug
            ? await purchases.availability(slug)
            : { available: false, message: 'This business is not available right now.' };
        const offered = open
          ? (
              await db().query(
                `SELECT * FROM business_offerings
                 WHERE business_id = $1 AND offering_type = 'SUBSCRIPTION' AND status = 'ACTIVE'
                   AND currency = 'INR' AND price >= 1
                 ORDER BY category NULLS LAST, price, name`,
                [business.id],
              )
            ).rows
          : [];
        const categories = new Set(own.map((p) => (p.category as string | null) ?? null));

        return {
          businessId: String(business.id),
          businessName: String(business.name),
          businessSlug: slug,
          available: payable.available,
          message: payable.message,
          currentPurchaseIds: own.map((p) => String(p.id)),
          subscriptions: own.map((p) => ({
            purchaseId: String(p.id),
            planName: String(p.offering_name),
            category: (p.category as string | null) ?? null,
            price: rupees(pricePaise(p)),
            periodMonths: periodMonths(p.billing_period),
            renewsAt: toNullableIso(p.access_ends_at),
          })),
          otherPlans: offered
            .filter((o) => !categories.has((o.category as string | null) ?? null))
            .map((o) => ({
              id: String(o.id),
              name: String(o.name),
              description: String(o.description ?? ''),
              category: (o.category as string | null) ?? null,
              price: toNumber(o.price),
              periodMonths: periodMonths(offeringPeriod(o)),
              features: features(o),
            })),
        };
      }),
    );
  }

  return {
    applyPaid,
    changeFor,
    catalog,

    async overview(auth: AuthenticatedContext, purchaseId: string): Promise<PlanOverview> {
      await applyDueCustomerPlanChanges(db());
      const source = await ownSource(auth, purchaseId);
      const [open, plans, changes] = await Promise.all([
        openChange(source.id),
        eligiblePlans(source),
        // Includes the changes made to the purchases this one replaced.
        db().query(
          `WITH RECURSIVE chain AS (
             SELECT $3::uuid AS id
             UNION SELECT p.id FROM customer_purchases p JOIN chain ON p.replaced_by_purchase_id = chain.id
           )
           SELECT * FROM customer_plan_changes
           WHERE customer_id = $1 AND business_id = $2
             AND (from_purchase_id IN (SELECT id FROM chain) OR payment_purchase_id IN (SELECT id FROM chain))
           ORDER BY created_at DESC LIMIT 20`,
          [auth.userId, source.business_id, source.id],
        ),
      ]);
      const blocked = await blockedReason(source, open);

      const options: PlanOption[] = plans.map((plan) => {
        const months = periodMonths(offeringPeriod(plan));
        const isCurrent = plan.id === source.offering_id && isActive(source);
        const quote = !blocked && !isCurrent ? quoteFor(source, plan) : null;
        return {
          id: String(plan.id),
          billingCycle: months % 12 === 0 ? 'YEARLY' : 'MONTHLY',
          name: String(plan.name),
          description: String(plan.description ?? ''),
          price: toNumber(plan.price),
          periodMonths: months,
          features: features(plan),
          isCurrent,
          changeType: quote?.changeType ?? null,
          timing: quote?.timing ?? null,
        };
      });

      const view = (row: QueryResultRow) =>
        changeView(row, {
          targetId: String(row.to_offering_id),
          planName: String(row.to_offering_name),
          price: rupees(row.to_price_paise),
        });
      const own = plans.find((p) => p.id === source.offering_id);

      return {
        purchaseMode: 'CHANGE',
        current: {
          name: String(source.offering_name),
          price: rupees(pricePaise(source)),
          periodMonths: periodMonths(source.billing_period),
          periodEnd: toNullableIso(source.access_ends_at),
          status: isActive(source) ? 'ACTIVE' : 'EXPIRED',
          features: own ? features(own) : [],
          purchasedAt: toNullableIso(source.paid_at),
          startedAt: toNullableIso(source.period_start_at ?? source.paid_at),
          trialEndsAt: null,
          category: (source.category as string | null) ?? null,
        },
        options,
        pending: open ? view(open) : null,
        history: changes.rows.filter((c) => c.id !== open?.id).map(view),
        canChange: !blocked,
        blockedReason: blocked,
        usage: null,
      };
    },

    async quote(auth: AuthenticatedContext, purchaseId: string, offeringId: string) {
      const { source, target, quote } = await prepare(auth, purchaseId, offeringId);
      return quoteView(String(target.name), pricePaise(source), toPaise(toNumber(target.price)), quote);
    },

    async start(auth: AuthenticatedContext, purchaseId: string, offeringId: string): Promise<StartResult> {
      await applyDueCustomerPlanChanges(db());
      const owned = await ownSource(auth, purchaseId);

      return repo.withLock(`change:${owned.id}`, async () => {
        const existing = await openChange(owned.id);
        if (existing?.status === 'PENDING') {
          throw new ConflictError('A plan change is already scheduled. Cancel it first.', 'PENDING_CHANGE_EXISTS');
        }
        const unpaid = existing?.payment_purchase_id
          ? await one('SELECT * FROM customer_purchases WHERE id = $1', [existing.payment_purchase_id])
          : undefined;
        if (unpaid) {
          // Paid already, but the confirmation never reached us.
          const outcome = await findOrderOutcome(
            String(unpaid.razorpay_order_id),
            toNumber(unpaid.amount),
            accountFor(unpaid),
          );
          if (outcome.capturedPaymentId) {
            await applyPaid(unpaid, outcome.capturedPaymentId);
            throw new ConflictError(
              'Your earlier payment was just confirmed. Please check your subscriptions.',
              'PAYMENT_ALREADY_MADE',
            );
          }
        }

        const { source, open, target, quote } = await prepare(auth, purchaseId, offeringId);
        const business = (await repo.findBusiness(String(source.business_id)))!;
        const user = (await repo.findUser(auth.userId))!;
        const prefill = {
          name: String(user.full_name),
          email: String(user.email),
          contact: normalizeContact(user.phone_number),
        };
        const checkout = (orderId: string, keyId: string, paise: number, expiresAt: Date): StartResult => ({
          state: 'PAYMENT',
          checkout: {
            keyId,
            orderId,
            amount: paise,
            currency: 'INR',
            description: `Change to ${String(target.name)}`,
            businessName: String(business.name),
            prefill,
            timeoutSeconds: Math.max(60, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
          },
        });

        // A repeated click gets the same order back.
        if (
          open &&
          unpaid &&
          unpaid.status === 'PENDING' &&
          open.to_offering_id === target.id &&
          new Date(open.quote_expires_at).getTime() > Date.now() + 60_000 &&
          new Date(open.source_period_end).getTime() === new Date(source.access_ends_at).getTime()
        ) {
          return checkout(
            String(unpaid.razorpay_order_id),
            publicKeyId(accountFor(unpaid)),
            Number(open.charge_paise),
            new Date(open.quote_expires_at),
          );
        }

        const lockSource = (client: PoolClient) =>
          client.query('SELECT id FROM customer_purchases WHERE id = $1 FOR UPDATE', [source.id]);

        if (quote.timing === 'RENEWAL') {
          await transactions.withTransaction(async (client) => {
            await lockSource(client);
            if (open) await cancelRow(client, open.id);
            await insertChange(client, source, target, quote, { status: 'PENDING' });
          });
          return { state: 'SCHEDULED', effectiveDate: quote.effectiveDate.toISOString() };
        }

        const newPurchase = async (
          client: PoolClient,
          order: { orderId: string; account: string | null; transferId: string | null; keyId: string | null },
          status: 'PENDING' | 'SUCCESS',
        ) => {
          const id = crypto.randomUUID();
          await client.query(
            `INSERT INTO customer_purchases (
               id, business_id, customer_id, offering_id, offering_name, offering_type, amount, currency,
               billing_period, plan_price_paise, linked_account_id, razorpay_order_id,
               razorpay_transfer_id, razorpay_key_id, status, paid_at
             ) VALUES ($1, $2, $3, $4, $5, 'SUBSCRIPTION', $6, 'INR', $7, $8, $9, $10, $11, $12, $13, $14)`,
            [
              id,
              source.business_id,
              auth.userId,
              target.id,
              target.name,
              rupees(quote.chargePaise),
              offeringPeriod(target),
              toPaise(toNumber(target.price)),
              order.account,
              order.orderId,
              order.transferId,
              order.keyId,
              status,
              status === 'SUCCESS' ? new Date() : null,
            ],
          );
          return id;
        };

        // A free switch between equally priced plans.
        if (quote.chargePaise === 0) {
          await transactions.withTransaction(async (client) => {
            await lockSource(client);
            if (open) await cancelRow(client, open.id);
            const purchaseId = await newPurchase(
              client,
              { orderId: `switch_${crypto.randomBytes(12).toString('hex')}`, account: null, transferId: null, keyId: null },
              'SUCCESS',
            );
            const changeId = await insertChange(client, source, target, quote, {
              status: 'AWAITING_PAYMENT',
              purchaseId,
            });
            const change = (await client.query('SELECT * FROM customer_plan_changes WHERE id = $1', [changeId]))
              .rows[0];
            await activate(client, change, source, purchaseId);
          });
          await refreshDashboard(source.business_id);
          return { state: 'APPLIED' };
        }

        const order = await purchases.createGatewayOrder(business, quote.chargePaise);
        const expiresAt = new Date(Date.now() + QUOTE_MINUTES * 60_000);
        await transactions.withTransaction(async (client) => {
          await lockSource(client);
          if (open) await cancelRow(client, open.id);
          // Only one unpaid order per plan can exist for a customer.
          await client.query(
            `UPDATE customer_purchases SET status = 'FAILED', failure_reason = 'Replaced by a plan change.',
                    updated_at = NOW()
             WHERE customer_id = $1 AND offering_id = $2 AND status = 'PENDING'`,
            [auth.userId, target.id],
          );
          const purchaseId = await newPurchase(client, order, 'PENDING');
          await insertChange(client, source, target, quote, {
            status: 'AWAITING_PAYMENT',
            expiresAt,
            purchaseId,
          });
        });
        await refreshDashboard(source.business_id);
        return checkout(order.orderId, order.publicKey, quote.chargePaise, expiresAt);
      });
    },

    async cancel(auth: AuthenticatedContext, purchaseId: string): Promise<void> {
      const source = await ownSource(auth, purchaseId);
      await repo.withLock(`change:${source.id}`, async () => {
        const open = await openChange(source.id);
        if (!open) throw new AppError(404, 'There is no pending plan change.', 'NO_PENDING_CHANGE');
        await transactions.withTransaction(async (client) => {
          await client.query('SELECT id FROM customer_purchases WHERE id = $1 FOR UPDATE', [source.id]);
          await cancelRow(client, open.id);
        });
      });
    },
  };
}

export type CustomerPlanChangeService = ReturnType<typeof createCustomerPlanChangeService>;
