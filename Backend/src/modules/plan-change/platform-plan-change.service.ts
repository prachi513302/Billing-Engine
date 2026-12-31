/** Business -> Admin: a business owner changes their own BillSphere plan. */
import crypto from 'crypto';
import type { Pool, PoolClient, QueryResultRow } from 'pg';
import { logger } from '../../config/logger';
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
} from '../../utils/app-error';
import {
  invalidatePaymentDashboardCache,
  invalidateSubscriptionDashboardCache,
} from '../admin-dashboard/admin-dashboard.cache';
import type { AuthenticatedContext } from '../auth/types/auth.types';
import type { CheckoutRepository } from '../checkout/checkout.repository';
import {
  callRazorpay,
  findOrderOutcome,
  normalizeContact,
  publicKeyId,
  toPaise,
} from '../checkout/razorpay-gateway';
import {
  notifyPaymentNeedsReview,
  notifyPaymentSuccess,
} from '../notifications/notification-events.service';
import { syncSubscriptionReminders } from '../notifications/reminder-scheduler';
import { applyDueSubscriptionChanges } from '../subscription/subscription.lifecycle';
import { createSubscriptionRepository } from '../subscription/subscription.repository';
import type { BillingCycle } from '../subscription/subscription.types';
import { resolvePlanPrice, toNullableIso, toNumber } from '../subscription/subscription.utils';
import {
  changeView,
  quoteView,
  rupees,
  type ApplyOutcome,
  type PlanOption,
  type PlanOverview,
  type StartResult,
} from './plan-change.types';
import { gatewayPaidAt } from './gateway-time';
import { advance, quoteChange, QUOTE_MINUTES } from './proration';

export interface PlatformTarget {
  planId: string;
  billingCycle: BillingCycle;
}

const monthsOf = (cycle: unknown) => (cycle === 'YEARLY' ? 12 : 1);
const label = (plan: QueryResultRow) => String(plan.display_name || plan.name);
const sameInstant = (a: unknown, b: unknown) =>
  new Date(a as string).getTime() === new Date(b as string).getTime();
const inFuture = (value: unknown) => Boolean(value) && new Date(value as string).getTime() > Date.now();

/** What the business's subscription is today. */
function stateOf(sub: QueryResultRow): string {
  if (sub.status !== 'ACTIVE') return String(sub.status);
  if (inFuture(sub.trial_end_date)) return 'TRIAL';
  return !sub.end_date || inFuture(sub.end_date) ? 'ACTIVE' : 'EXPIRED';
}

/** Plan features are stored as a list or as a { name: value } object. */
function featureList(plan: QueryResultRow): string[] {
  const raw = plan.features;
  const words = (key: string) =>
    key
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .replace(/^./, (c) => c.toUpperCase());
  const features = Array.isArray(raw)
    ? raw.map(String)
    : Object.entries((raw ?? {}) as Record<string, unknown>)
        .filter(([, value]) => value !== false && value !== null && value !== '')
        .map(([key, value]) => (value === true ? words(key) : `${words(key)}: ${String(value)}`));
  const limit = (value: unknown, noun: string) =>
    value === null || value === undefined ? `Unlimited ${noun}` : `Up to ${String(value)} ${noun}`;
  return [
    limit(plan.max_users, 'users'),
    limit(plan.max_clients, 'customers'),
    limit(plan.max_invoices, 'invoices'),
    ...features,
  ];
}

export function createPlatformPlanChangeService(repo: CheckoutRepository, pool: Pool | null) {
  const subscriptions = createSubscriptionRepository(pool);

  function db(): Pool {
    if (!pool) {
      throw new ServiceUnavailableError('Plan changes need a PostgreSQL database.', 'DATABASE_UNAVAILABLE');
    }
    return pool;
  }

  const openChange = async (subscriptionId: string) =>
    (
      await db().query(
        `SELECT * FROM subscription_changes
         WHERE subscription_id = $1 AND status IN ('PENDING', 'AWAITING_PAYMENT')`,
        [subscriptionId],
      )
    ).rows[0] as QueryResultRow | undefined;

  const cancellationScheduled = async (subscriptionId: unknown) =>
    (
      await db().query(
        `SELECT 1 FROM subscription_cancellations WHERE subscription_id = $1 AND status = 'SCHEDULED'`,
        [subscriptionId],
      )
    ).rows.length > 0;
  const CANCELLING = 'This plan is scheduled to be cancelled. Please contact support.';

  /** The reason the running subscription cannot be changed, if any. */
  async function blockedReason(sub: QueryResultRow | null): Promise<string | null> {
    if (!sub) return 'You have no plan yet. Buy one first.';
    if (sub.status !== 'ACTIVE' || !sub.end_date || new Date(sub.end_date).getTime() <= Date.now()) {
      return 'Your plan is not active. Renew it first.';
    }
    if (sub.trial_end_date && new Date(sub.trial_end_date).getTime() > Date.now()) {
      return 'You can change your plan after the free trial.';
    }
    return (await cancellationScheduled(sub.id)) ? CANCELLING : null;
  }

  async function prepare(auth: AuthenticatedContext, target: PlatformTarget) {
    const sub = await repo.findPlatformSubscription(auth.businessId!);
    const blocked = await blockedReason(sub);
    if (blocked || !sub) throw new ConflictError(blocked!, 'PLAN_CHANGE_UNAVAILABLE');

    const plan = await repo.findPlan(target.planId);
    if (!plan) throw new NotFoundError('Selected plan not found.', 'PLAN_NOT_FOUND');
    const allowed =
      target.billingCycle === 'YEARLY' ? plan.allow_annual !== false : plan.allow_monthly !== false;
    const price = toPaise(resolvePlanPrice(plan, target.billingCycle));
    if (plan.status !== 'ACTIVE' || !allowed || price <= 0 || String(plan.currency || 'INR') !== 'INR') {
      throw new BadRequestError('This plan is not available.', 'PLAN_UNAVAILABLE');
    }
    if (sub.plan_id === plan.id && sub.billing_cycle === target.billingCycle) {
      throw new BadRequestError('This is already your plan.', 'SAME_PLAN_SELECTED');
    }

    const now = new Date();
    const currentPaise = toPaise(toNumber(sub.amount));
    const quote = quoteChange({
      fromPaise: currentPaise,
      fromMonths: monthsOf(sub.billing_cycle),
      toPaise: price,
      toMonths: monthsOf(target.billingCycle),
      periodStart: new Date(sub.current_period_start ?? sub.start_date),
      periodEnd: new Date(sub.end_date),
      now,
    });
    return { sub, plan, price, currentPaise, quote };
  }

  async function insertChange(
    client: PoolClient,
    auth: AuthenticatedContext,
    data: Awaited<ReturnType<typeof prepare>>,
    target: PlatformTarget,
    status: 'PENDING' | 'AWAITING_PAYMENT' | 'APPLIED',
    expiresAt: Date | null,
  ): Promise<string> {
    const { sub, price, currentPaise, quote } = data;
    const id = crypto.randomUUID();
    await client.query(
      `INSERT INTO subscription_changes (
         id, subscription_id, change_type, from_plan_id, to_plan_id, from_billing_cycle,
         to_billing_cycle, previous_amount, new_amount, price_difference, currency,
         effective_mode, effective_date, status, requested_by_user_id, requested_by_email,
         timing, source_period_end, quote_expires_at, charge_paise, credit_paise, applied_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'INR', $11, $12, $13, $14, $15,
                 $16, $17, $18, $19, $20, $21)`,
      [
        id,
        sub.id,
        quote.changeType,
        sub.plan_id,
        target.planId,
        sub.billing_cycle,
        target.billingCycle,
        rupees(currentPaise),
        rupees(price),
        rupees(price - currentPaise),
        quote.timing === 'NOW' ? 'IMMEDIATE' : 'NEXT_BILLING_CYCLE',
        quote.effectiveDate,
        status,
        auth.userId,
        auth.email,
        quote.timing,
        sub.end_date,
        expiresAt,
        quote.chargePaise,
        quote.creditPaise,
        status === 'APPLIED' ? new Date() : null,
      ],
    );
    return id;
  }

  /** Puts the new plan in force. The caller holds the subscription row lock. */
  async function applyNow(
    client: PoolClient,
    changeId: string,
    paymentId: string | null,
    actor: { userId: string | null; email: string | null },
  ): Promise<void> {
    const change = (await client.query('SELECT * FROM subscription_changes WHERE id = $1', [changeId]))
      .rows[0];
    const sub = (
      await client.query('SELECT * FROM subscriptions WHERE id = $1', [change.subscription_id])
    ).rows[0];
    const now = new Date();
    const newPeriod = monthsOf(change.from_billing_cycle) !== monthsOf(change.to_billing_cycle);
    const start = newPeriod ? now : (sub.current_period_start ?? sub.start_date);
    const end = newPeriod ? advance(now, monthsOf(change.to_billing_cycle)) : sub.end_date;

    await client.query(
      `UPDATE subscriptions
       SET plan_id = $2, billing_cycle = $3, amount = $4, current_period_start = $5,
           end_date = $6, next_billing_date = $6, updated_at = NOW()
       WHERE id = $1`,
      [sub.id, change.to_plan_id, change.to_billing_cycle, change.new_amount, start, end],
    );
    await client.query(
      `UPDATE subscription_changes
       SET status = 'APPLIED', applied_at = NOW(), payment_id = $2, updated_at = NOW()
       WHERE id = $1`,
      [changeId, paymentId],
    );
    await subscriptions.insertHistory(
      {
        subscriptionId: String(sub.id),
        eventType:
          change.change_type === 'UPGRADE'
            ? 'UPGRADED'
            : change.change_type === 'DOWNGRADE'
              ? 'DOWNGRADED'
              : 'UPDATED',
        previousValues: {
          planId: String(sub.plan_id),
          billingCycle: String(sub.billing_cycle),
          amount: toNumber(sub.amount),
        },
        newValues: {
          planId: String(change.to_plan_id),
          billingCycle: String(change.to_billing_cycle),
          amount: toNumber(change.new_amount),
          ...(paymentId ? { verifiedPaymentId: paymentId } : {}),
        },
        description: `Plan changed by the business (${String(change.change_type).toLowerCase()}).`,
        performedByUserId: actor.userId,
        performedByEmail: actor.email,
      },
      client,
    );
  }

  async function afterApply(subscriptionId: string): Promise<void> {
    await invalidateSubscriptionDashboardCache();
    void syncSubscriptionReminders(subscriptionId, { pool });
  }

  async function notify(payment: QueryResultRow, outcome: ApplyOutcome, reason: string): Promise<void> {
    try {
      const business = await repo.findBusiness(String(payment.business_id));
      if (!business) return;
      if (outcome === 'REVIEW') {
        await notifyPaymentNeedsReview({
          reference: String(payment.transaction_id),
          businessName: String(business.name),
          amount: toNumber(payment.amount),
          currency: String(payment.currency),
          reason,
          pool,
        });
      } else {
        await notifyPaymentSuccess({
          paymentId: String(payment.id),
          transactionId: String(payment.transaction_id),
          businessName: String(business.name),
          businessEmail: String(business.email),
          planName: String(payment.plan_name),
          amount: toNumber(payment.amount),
          currency: String(payment.currency),
        });
      }
    } catch (error) {
      // A notification problem must never undo a payment.
      logger.error({ err: error, paymentId: payment.id }, 'Plan change notification failed.');
    }
  }

  /**
   * Handles a captured payment for a plan change. It either applies exactly the
   * change that was quoted, or keeps the money visible for a person to sort out.
   */
  async function applyPaid(payment: QueryResultRow, razorpayPaymentId: string): Promise<ApplyOutcome> {
    const paidAt = await gatewayPaidAt(razorpayPaymentId);
    let reason = '';

    const result = await subscriptions.withTransaction(async (client) => {
      const changeRef = (
        await client.query('SELECT subscription_id FROM subscription_changes WHERE id = $1', [
          payment.change_id,
        ])
      ).rows[0];
      const sub = await subscriptions.findSubscriptionForUpdate(String(changeRef.subscription_id), client);
      const change = (
        await client.query('SELECT * FROM subscription_changes WHERE id = $1 FOR UPDATE', [payment.change_id])
      ).rows[0];
      const paid = (
        await client.query(
          `UPDATE payments
           SET status = 'SUCCESS', razorpay_payment_id = $2, gateway_reference = $2,
               failure_reason = NULL, paid_at = COALESCE(paid_at, $3), updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [payment.id, razorpayPaymentId, paidAt],
        )
      ).rows[0];
      if (['APPLIED', 'NEEDS_RECONCILIATION', 'RESOLVED'].includes(String(change.status))) {
        return { outcome: 'DUPLICATE' as const, paid, subscriptionId: String(change.subscription_id) };
      }

      if (change.status !== 'AWAITING_PAYMENT') {
        reason = 'The change was cancelled or replaced before the payment arrived.';
      } else if (paidAt.getTime() > new Date(change.quote_expires_at).getTime()) {
        reason = 'The quote had expired when the payment was made.';
      } else if (
        !sub ||
        sub.status !== 'ACTIVE' ||
        String(sub.plan_id) !== String(change.from_plan_id) ||
        String(sub.billing_cycle) !== String(change.from_billing_cycle) ||
        toPaise(toNumber(sub.amount)) !== toPaise(toNumber(change.previous_amount)) ||
        !sameInstant(sub.end_date, change.source_period_end) ||
        new Date(String(sub.end_date)).getTime() <= paidAt.getTime()
      ) {
        reason = 'The subscription changed after the quote.';
      } else if (toPaise(toNumber(paid.amount)) !== Number(change.charge_paise)) {
        reason = 'The paid amount does not match the quote.';
      }

      if (reason) {
        await client.query(
          `UPDATE subscription_changes
           SET status = 'NEEDS_RECONCILIATION', review_reason = $2, payment_id = $3, updated_at = NOW()
           WHERE id = $1`,
          [change.id, reason, paid.id],
        );
        return { outcome: 'REVIEW' as const, paid, subscriptionId: String(change.subscription_id) };
      }

      await applyNow(client, String(change.id), String(paid.id), {
        userId: (paid.created_by_user_id as string | null) ?? null,
        email: (change.requested_by_email as string | null) ?? null,
      });
      await client.query('UPDATE payments SET subscription_id = $2 WHERE id = $1', [
        paid.id,
        change.subscription_id,
      ]);
      return { outcome: 'APPLIED' as const, paid, subscriptionId: String(change.subscription_id) };
    });

    if (result.outcome !== 'DUPLICATE') {
      await invalidatePaymentDashboardCache();
      if (result.outcome === 'APPLIED') await afterApply(result.subscriptionId);
      void notify(result.paid, result.outcome, reason);
    }
    return result.outcome;
  }

  const cancelRow = async (client: PoolClient, changeId: unknown) => {
    await client.query(
      `UPDATE subscription_changes SET status = 'CANCELLED', updated_at = NOW()
       WHERE id = $1 AND status IN ('PENDING', 'AWAITING_PAYMENT')`,
      [changeId],
    );
    await client.query(
      `UPDATE payments SET status = 'FAILED', failure_reason = 'The plan change was cancelled or replaced.',
              updated_at = NOW()
       WHERE change_id = $1 AND status <> 'SUCCESS'`,
      [changeId],
    );
  };

  function checkout(
    orderId: string,
    paise: number,
    plan: QueryResultRow,
    user: QueryResultRow,
    expiresAt: Date,
  ): StartResult {
    return {
      state: 'PAYMENT',
      checkout: {
        keyId: publicKeyId(),
        orderId,
        amount: paise,
        currency: 'INR',
        description: `Change to ${label(plan)}`,
        prefill: {
          name: String(user.full_name),
          email: String(user.email),
          contact: normalizeContact(user.phone_number),
        },
        timeoutSeconds: Math.max(60, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
      },
    };
  }

  return {
    applyPaid,

    async overview(auth: AuthenticatedContext): Promise<PlanOverview> {
      await applyDueSubscriptionChanges(db());
      const businessId = auth.businessId!;
      const sub = await repo.findPlatformSubscription(businessId);
      const state = sub ? stateOf(sub) : null;
      // Without a paid running plan there is nothing to prorate: the business just buys.
      const buying = state !== 'ACTIVE';
      const [plans, business, changes, counts, lastPayment] = await Promise.all([
        db().query(`SELECT * FROM plans ORDER BY monthly_price, name`),
        repo.findBusiness(businessId),
        db().query(
          `SELECT c.*, COALESCE(p.display_name, p.name) AS plan_name
           FROM subscription_changes c JOIN plans p ON p.id = c.to_plan_id
           WHERE c.subscription_id = $1 ORDER BY c.created_at DESC LIMIT 20`,
          [sub?.id ?? null],
        ),
        db().query(
          `SELECT
             (SELECT COUNT(*)::int FROM business_members WHERE business_id = $1 AND is_active) AS users,
             (SELECT COUNT(*)::int FROM storefront_customers WHERE business_id = $1) AS customers`,
          [businessId],
        ),
        db().query(
          `SELECT MAX(paid_at) AS paid_at FROM payments WHERE subscription_id = $1 AND status = 'SUCCESS'`,
          [sub?.id ?? null],
        ),
      ]);
      const currentPlan = plans.rows.find((p) => p.id === sub?.plan_id);
      const blocked = buying
        ? state === 'TRIAL' && (await cancellationScheduled(sub!.id))
          ? CANCELLING
          : null
        : await blockedReason(sub);
      const open = changes.rows.find((c) => ['PENDING', 'AWAITING_PAYMENT'].includes(c.status));
      const category = [String(business?.business_type ?? ''), 'ALL'];

      const options: PlanOption[] = [];
      for (const plan of plans.rows) {
        if (String(plan.currency || 'INR') !== 'INR') continue;
        for (const cycle of ['MONTHLY', 'YEARLY'] as const) {
          const isCurrent = sub?.plan_id === plan.id && sub?.billing_cycle === cycle;
          // A retired plan can still be renewed by the business that has it.
          const renewal = isCurrent && (state === 'EXPIRED' || state === 'PENDING');
          if (!renewal) {
            if (plan.status !== 'ACTIVE') continue;
            if (!category.includes(String(plan.business_category ?? 'ALL'))) continue;
            if (cycle === 'YEARLY' ? plan.allow_annual === false : plan.allow_monthly === false) continue;
          }
          const price = renewal ? toNumber(sub!.amount) : resolvePlanPrice(plan, cycle);
          // Free plans can be taken up, but not changed to.
          if (price <= 0 && !buying) continue;
          const quote =
            !buying && !blocked && sub && !isCurrent
              ? quoteChange({
                  fromPaise: toPaise(toNumber(sub.amount)),
                  fromMonths: monthsOf(sub.billing_cycle),
                  toPaise: toPaise(price),
                  toMonths: monthsOf(cycle),
                  periodStart: new Date(sub.current_period_start ?? sub.start_date),
                  periodEnd: new Date(sub.end_date),
                  now: new Date(),
                })
              : null;
          options.push({
            id: String(plan.id),
            billingCycle: cycle,
            name: label(plan),
            description: String(plan.description ?? ''),
            price,
            periodMonths: monthsOf(cycle),
            features: featureList(plan),
            maxUsers: plan.max_users,
            maxClients: plan.max_clients,
            isCurrent,
            renewal,
            changeType: quote?.changeType ?? null,
            timing: quote?.timing ?? null,
          });
        }
      }

      const view = (row: QueryResultRow) =>
        changeView(row, {
          targetId: String(row.to_plan_id),
          billingCycle: String(row.to_billing_cycle),
          planName: String(row.plan_name),
          price: toNumber(row.new_amount),
        });

      return {
        purchaseMode: buying ? 'BUY' : 'CHANGE',
        current:
          sub && currentPlan
            ? {
                name: label(currentPlan),
                price: toNumber(sub.amount),
                periodMonths: monthsOf(sub.billing_cycle),
                periodEnd: toNullableIso(sub.end_date),
                status: state!,
                features: featureList(currentPlan),
                purchasedAt: toNullableIso(lastPayment.rows[0]?.paid_at ?? sub.created_at),
                startedAt: toNullableIso(sub.start_date),
                trialEndsAt: state === 'TRIAL' ? toNullableIso(sub.trial_end_date) : null,
                category: null,
              }
            : null,
        options,
        pending: open ? view(open) : null,
        history: changes.rows.filter((c) => c !== open).map(view),
        canChange: auth.role === 'BUSINESS_OWNER' && !blocked,
        blockedReason: blocked,
        usage: {
          users: counts.rows[0].users,
          maxUsers: currentPlan?.max_users ?? null,
          customers: counts.rows[0].customers,
          maxClients: currentPlan?.max_clients ?? null,
        },
      };
    },

    async quote(auth: AuthenticatedContext, target: PlatformTarget) {
      const { plan, price, currentPaise, quote } = await prepare(auth, target);
      return quoteView(label(plan), currentPaise, price, quote);
    },

    async start(auth: AuthenticatedContext, target: PlatformTarget): Promise<StartResult> {
      const businessId = auth.businessId!;
      return repo.withLock(`plan:${businessId}`, async () => {
        await applyDueSubscriptionChanges(db());
        const current = await repo.findPlatformSubscription(businessId);
        const open = current ? await openChange(String(current.id)) : undefined;

        if (open?.status === 'PENDING') {
          throw new ConflictError(
            'A plan change is already scheduled. Cancel it first.',
            'PENDING_CHANGE_EXISTS',
          );
        }
        if (open) {
          const old = (await db().query('SELECT * FROM payments WHERE change_id = $1', [open.id])).rows[0];
          if (old) {
            // Paid already, but the confirmation never reached us.
            const outcome = await findOrderOutcome(String(old.razorpay_order_id), toNumber(old.amount));
            if (outcome.capturedPaymentId) {
              await applyPaid(old, outcome.capturedPaymentId);
              throw new ConflictError(
                'Your earlier payment was just confirmed. Please check your plan.',
                'PAYMENT_ALREADY_MADE',
              );
            }
          }
        }

        const data = await prepare(auth, target);
        const user = await repo.findUser(auth.userId);
        if (!user) throw new NotFoundError('User not found.', 'USER_NOT_FOUND');

        // A repeated click gets the same order back.
        if (
          open &&
          String(open.to_plan_id) === target.planId &&
          open.to_billing_cycle === target.billingCycle &&
          new Date(open.quote_expires_at).getTime() > Date.now() + 60_000 &&
          sameInstant(open.source_period_end, data.sub.end_date)
        ) {
          const old = (
            await db().query(`SELECT * FROM payments WHERE change_id = $1 AND status <> 'SUCCESS'`, [open.id])
          ).rows[0];
          if (old) {
            return checkout(
              String(old.razorpay_order_id),
              Number(open.charge_paise),
              data.plan,
              user,
              new Date(open.quote_expires_at),
            );
          }
        }

        const { quote, sub, plan } = data;
        if (quote.timing === 'RENEWAL' || quote.chargePaise === 0) {
          const scheduled = quote.timing === 'RENEWAL';
          await subscriptions.withTransaction(async (client) => {
            await subscriptions.findSubscriptionForUpdate(String(sub.id), client);
            if (open) await cancelRow(client, open.id);
            const id = await insertChange(client, auth, data, target, 'PENDING', null);
            if (!scheduled) await applyNow(client, id, null, { userId: auth.userId, email: auth.email });
          });
          if (scheduled) return { state: 'SCHEDULED', effectiveDate: quote.effectiveDate.toISOString() };
          await afterApply(String(sub.id));
          return { state: 'APPLIED' };
        }

        const order = await callRazorpay('orders.create', (client) =>
          client.orders.create({
            amount: quote.chargePaise,
            currency: 'INR',
            notes: { flow: 'BUSINESS_PLAN_CHANGE', businessId },
          }),
        );
        const expiresAt = new Date(Date.now() + QUOTE_MINUTES * 60_000);
        await subscriptions.withTransaction(async (client) => {
          await subscriptions.findSubscriptionForUpdate(String(sub.id), client);
          if (open) await cancelRow(client, open.id);
          const changeId = await insertChange(client, auth, data, target, 'AWAITING_PAYMENT', expiresAt);
          await client.query(
            `INSERT INTO payments (
               id, transaction_id, business_id, plan_id, plan_name, billing_cycle, amount, currency,
               status, payment_method, razorpay_order_id, created_by_user_id, change_id
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'INR', 'PENDING', 'RAZORPAY', $8, $9, $10)`,
            [
              crypto.randomUUID(),
              `TXN-RZP-${crypto.randomBytes(8).toString('hex').toUpperCase()}`,
              businessId,
              target.planId,
              label(plan),
              target.billingCycle,
              rupees(quote.chargePaise),
              order.id,
              auth.userId,
              changeId,
            ],
          );
        });
        await invalidatePaymentDashboardCache();
        return checkout(order.id, quote.chargePaise, plan, user, expiresAt);
      });
    },

    async cancel(auth: AuthenticatedContext): Promise<void> {
      const businessId = auth.businessId!;
      await repo.withLock(`plan:${businessId}`, async () => {
        const sub = await repo.findPlatformSubscription(businessId);
        const open = sub ? await openChange(String(sub.id)) : undefined;
        if (!sub || !open) throw new AppError(404, 'There is no pending plan change.', 'NO_PENDING_CHANGE');
        await subscriptions.withTransaction(async (client) => {
          await subscriptions.findSubscriptionForUpdate(String(sub.id), client);
          await cancelRow(client, open.id);
          await subscriptions.insertHistory(
            {
              subscriptionId: String(sub.id),
              eventType: 'UPDATED',
              previousValues: { pendingPlanId: String(open.to_plan_id) },
              newValues: { pendingPlanId: null },
              description: 'Pending plan change cancelled by the business.',
              performedByUserId: auth.userId,
              performedByEmail: auth.email,
            },
            client,
          );
        });
      });
    },
  };
}

export type PlatformPlanChangeService = ReturnType<typeof createPlatformPlanChangeService>;
