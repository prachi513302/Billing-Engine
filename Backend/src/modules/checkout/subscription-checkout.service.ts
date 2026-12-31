/** Business -> Admin: a business buys a BillSphere plan. */
import type { Pool, QueryResultRow } from 'pg';
import { logger } from '../../config/logger';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/app-error';
import {
  invalidatePaymentDashboardCache,
  invalidateSubscriptionDashboardCache,
} from '../admin-dashboard/admin-dashboard.cache';
import type { AuthenticatedContext } from '../auth/types/auth.types';
import {
  notifyPaymentFailed,
  notifyPaymentSuccess,
} from '../notifications/notification-events.service';
import { syncSubscriptionReminders } from '../notifications/reminder-scheduler';
import type { SubscriptionService } from '../subscription/subscription.service';
import type { BillingCycle } from '../subscription/subscription.types';
import { addBillingCycle, resolvePlanPrice, toNumber } from '../subscription/subscription.utils';
import type { PlatformPlanChangeService } from '../plan-change/platform-plan-change.service';
import { applyDueSubscriptionChanges } from '../subscription/subscription.lifecycle';
import { createSubscriptionRepository } from '../subscription/subscription.repository';
import type { CheckoutRepository } from './checkout.repository';
import type { SubscriptionOrderInput, VerifyPaymentInput } from './checkout.validation';
import {
  assertCheckoutSignature,
  assertPaymentCaptured,
  callRazorpay,
  findOrderOutcome,
  normalizeContact,
  publicKeyId,
  toPaise,
} from './razorpay-gateway';

export function createSubscriptionCheckoutService(
  repo: CheckoutRepository,
  subscriptions: SubscriptionService,
  planChanges: PlatformPlanChangeService,
  pool: Pool | null,
) {
  const planLabel = (plan: QueryResultRow) => String(plan.display_name || plan.name);

  const isRunning = (sub: QueryResultRow) =>
    sub.status === 'ACTIVE' && (!sub.end_date || new Date(sub.end_date).getTime() > Date.now());

  const history = createSubscriptionRepository(pool);

  /** Whether the subscription was on a free trial at the given moment. */
  const onTrial = (sub: QueryResultRow, at: unknown = Date.now()) =>
    sub.status === 'ACTIVE' &&
    Boolean(sub.trial_end_date) &&
    new Date(sub.trial_end_date).getTime() > new Date(at as string).getTime();

  /**
   * Puts the bought plan on the trial subscription's own row, starting now, so
   * the business never has two subscriptions. False if it was already paid for.
   */
  async function replaceTrial(
    subscriptionId: string,
    plan: { id: string; label: string; cycle: BillingCycle; amount: number; paymentId: string | null },
    actor: AuthenticatedContext,
  ): Promise<boolean> {
    const replaced = await history.withTransaction(async (client) => {
      const sub = await history.findSubscriptionForUpdate(subscriptionId, client);
      if (!sub) return false;
      const paid = await client.query(
        `SELECT 1 FROM payments WHERE subscription_id = $1 AND status = 'SUCCESS' AND id::text <> $2`,
        [subscriptionId, plan.paymentId ?? ''],
      );
      if (paid.rows.length > 0) return false;

      const now = new Date();
      const end = addBillingCycle(now, plan.cycle);
      await client.query(
        `UPDATE subscriptions
         SET plan_id = $2, billing_cycle = $3, amount = $4, currency = 'INR', status = 'ACTIVE',
             current_period_start = $5, end_date = $6, next_billing_date = $6, trial_end_date = $5,
             updated_at = NOW()
         WHERE id = $1`,
        [subscriptionId, plan.id, plan.cycle, plan.amount, now, end],
      );
      await client.query(
        `UPDATE payments SET status = 'FAILED', failure_reason = 'A new plan was bought instead.', updated_at = NOW()
         WHERE status <> 'SUCCESS' AND change_id IN (
           SELECT id FROM subscription_changes
           WHERE subscription_id = $1 AND status IN ('PENDING', 'AWAITING_PAYMENT'))`,
        [subscriptionId],
      );
      await client.query(
        `UPDATE subscription_changes SET status = 'CANCELLED', updated_at = NOW()
         WHERE subscription_id = $1 AND status IN ('PENDING', 'AWAITING_PAYMENT')`,
        [subscriptionId],
      );
      if (plan.paymentId) await history.linkPaymentToSubscription(plan.paymentId, subscriptionId, client);
      await history.insertHistory(
        {
          subscriptionId,
          eventType: 'ACTIVATED',
          previousValues: {
            planId: String(sub.plan_id),
            billingCycle: String(sub.billing_cycle),
            amount: toNumber(sub.amount),
            trial: true,
          },
          newValues: {
            planId: plan.id,
            billingCycle: plan.cycle,
            amount: plan.amount,
            ...(plan.paymentId ? { verifiedPaymentId: plan.paymentId } : {}),
          },
          description: `Free trial replaced by "${plan.label}", bought by the business.`,
          performedByUserId: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );
      return true;
    });
    if (replaced) {
      await invalidateSubscriptionDashboardCache();
      void syncSubscriptionReminders(subscriptionId, { pool });
    }
    return replaced;
  }

  const samePlan = (sub: QueryResultRow, planId: string, cycle: string) =>
    sub.plan_id === planId && sub.billing_cycle === cycle && sub.status !== 'CANCELLED';

  async function createOrder(auth: AuthenticatedContext, input: SubscriptionOrderInput) {
    const businessId = auth.businessId!;

    return repo.withLock(`plan:${businessId}`, async () => {
      // A downgrade that has come due must be in place before anything is priced.
      if (pool) await applyDueSubscriptionChanges(pool);
      const [plan, current, business, user] = await Promise.all([
        repo.findPlan(input.planId),
        repo.findPlatformSubscription(businessId),
        repo.findBusiness(businessId),
        repo.findUser(auth.userId),
      ]);
      if (!plan) throw new NotFoundError('Selected plan not found.', 'PLAN_NOT_FOUND');
      if (!business || !user) throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');

      // A purchase during a trial is a new purchase: it replaces the trial at once.
      const trialing = Boolean(pool && current && onTrial(current));
      const renewing = current && !trialing && samePlan(current, input.planId, input.billingCycle);

      if (current && !renewing && !trialing && isRunning(current)) {
        throw new ConflictError(
          'You already have an active plan. Change it from Subscription Plan.',
          'PLAN_CHANGE_NOT_ALLOWED',
        );
      }

      if (!renewing) {
        const allowed =
          input.billingCycle === 'YEARLY' ? plan.allow_annual !== false : plan.allow_monthly !== false;
        if (plan.status !== 'ACTIVE' || !allowed) {
          throw new BadRequestError('This plan is not available.', 'PLAN_UNAVAILABLE');
        }
      }

      if (renewing && pool && isRunning(current)) {
        const scheduled = await pool.query(
          `SELECT 1 FROM subscription_changes WHERE subscription_id = $1 AND status = 'PENDING'`,
          [current.id],
        );
        if (scheduled.rows.length > 0) {
          throw new ConflictError(
            'A plan change is scheduled. Cancel it in Subscription Plan before renewing early.',
            'PENDING_CHANGE_EXISTS',
          );
        }
      }

      if (trialing) {
        const cancelling = await pool!.query(
          `SELECT 1 FROM subscription_cancellations WHERE subscription_id = $1 AND status = 'SCHEDULED'`,
          [current!.id],
        );
        if (cancelling.rows.length > 0) {
          throw new ConflictError(
            'This plan is scheduled to be cancelled. Please contact support.',
            'PLAN_CHANGE_NOT_ALLOWED',
          );
        }
      }

      // A renewal keeps the price the business originally agreed to.
      const amount = renewing ? toNumber(current.amount) : resolvePlanPrice(plan, input.billingCycle);
      if (amount <= 0) {
        if (renewing && isRunning(current)) {
          throw new ConflictError('This plan is already active.', 'PLAN_ALREADY_ACTIVE');
        }
        // Free plans need no payment.
        if (trialing) {
          const free = { id: input.planId, label: planLabel(plan), cycle: input.billingCycle as BillingCycle };
          await replaceTrial(String(current!.id), { ...free, amount: 0, paymentId: null }, auth);
          return { activated: true as const, reason: 'FREE' as const };
        }
        await subscriptions.createSubscription(
          {
            businessId,
            planId: input.planId,
            billingCycle: input.billingCycle as BillingCycle,
            status: 'ACTIVE',
            startTrial: false,
            autoRenew: false,
          },
          auth,
        );
        return { activated: true as const, reason: 'FREE' as const };
      }

      if (String(plan.currency || 'INR') !== 'INR') {
        throw new BadRequestError('Only INR plans can be paid online.', 'UNSUPPORTED_CURRENCY');
      }

      const pending = await repo.findPendingPlanPayment(businessId, input.planId, input.billingCycle, amount);
      let orderId = pending ? String(pending.razorpay_order_id) : null;

      // Paid already, but the confirmation never reached us: activate instead of charging again.
      if (orderId) {
        const outcome = await findOrderOutcome(orderId, amount);
        if (outcome.capturedPaymentId) {
          await fulfil(orderId, outcome.capturedPaymentId);
          return { activated: true as const, reason: 'PAID' as const };
        }
        // Every previous payment attempt on this order failed: close it and create a fresh one.
        if (outcome.failureReason) {
          await recordFailure(orderId, outcome.failureReason);
          orderId = null;
        }
      }

      if (!orderId) {
        const order = await callRazorpay('orders.create', (client) =>
          client.orders.create({
            amount: toPaise(amount),
            currency: 'INR',
            notes: { flow: 'BUSINESS_SUBSCRIPTION', businessId },
          }),
        );
        orderId = order.id;
        await repo.insertPlanPayment({
          businessId,
          userId: auth.userId,
          planId: input.planId,
          planName: planLabel(plan),
          billingCycle: input.billingCycle,
          amount,
          currency: 'INR',
          orderId,
        });
      }

      return {
        activated: false as const,
        keyId: publicKeyId(),
        orderId,
        amount: toPaise(amount),
        currency: 'INR',
        description: `${planLabel(plan)} (${input.billingCycle === 'YEARLY' ? 'yearly' : 'monthly'})`,
        prefill: {
          name: user.full_name,
          email: user.email,
          contact: normalizeContact(user.phone_number),
        },
      };
    });
  }

  /** Activates or renews the subscription for a successful payment. */
  async function activate(payment: QueryResultRow): Promise<void> {
    const user = await repo.findUser(String(payment.created_by_user_id));
    const actor: AuthenticatedContext = {
      userId: String(payment.created_by_user_id),
      email: String(user?.email ?? ''),
      accountType: 'BUSINESS',
      role: 'BUSINESS_OWNER',
      businessId: String(payment.business_id),
    };
    const current = await repo.findPlatformSubscription(String(payment.business_id));
    const cycle = String(payment.billing_cycle) as BillingCycle;

    // Judged when the order was made, so a trial ending during payment changes nothing.
    if (pool && current && onTrial(current, payment.created_at)) {
      const bought = {
        id: String(payment.plan_id),
        label: String(payment.plan_name),
        cycle,
        amount: toNumber(payment.amount),
        paymentId: String(payment.id),
      };
      if (await replaceTrial(String(current.id), bought, actor)) return;
    }

    if (current && samePlan(current, String(payment.plan_id), cycle)) {
      await subscriptions.updateSubscription(
        String(current.id),
        {
          status: 'ACTIVE',
          paymentId: String(payment.id),
          isRenewal: current.status !== 'PENDING',
        },
        actor,
      );
      return;
    }

    if (current && isRunning(current)) {
      throw new ConflictError(
        'Payment received, but another plan is already active. Please contact support.',
        'PLAN_CHANGE_NOT_ALLOWED',
      );
    }

    await subscriptions.createSubscription(
      {
        businessId: String(payment.business_id),
        planId: String(payment.plan_id),
        billingCycle: cycle,
        status: 'ACTIVE',
        paymentId: String(payment.id),
        startTrial: false,
        autoRenew: false,
      },
      actor,
    );
  }

  async function notify(payment: QueryResultRow, failureReason?: string): Promise<void> {
    try {
      const business = await repo.findBusiness(String(payment.business_id));
      if (!business) return;
      const details = {
        paymentId: String(payment.id),
        transactionId: String(payment.transaction_id),
        businessName: String(business.name),
        businessEmail: String(business.email),
        planName: String(payment.plan_name),
        amount: toNumber(payment.amount),
        currency: String(payment.currency),
      };
      await (failureReason
        ? notifyPaymentFailed({ ...details, businessId: String(business.id), reason: failureReason })
        : notifyPaymentSuccess(details));
    } catch (error) {
      // A notification problem must never undo a payment.
      logger.error({ err: error, paymentId: payment.id }, 'Payment notification failed.');
    }
  }

  /** The single path to activation: browser verify, webhook and status check all use it. */
  async function fulfil(orderId: string, razorpayPaymentId: string): Promise<void> {
    await repo.withLock(`order:${orderId}`, async () => {
      const existing = await repo.findPlanPaymentByOrder(orderId);
      if (!existing || (existing.status === 'SUCCESS' && existing.subscription_id)) return;
      // A plan change applies exactly what was quoted; it never renews.
      if (existing.change_id) {
        await planChanges.applyPaid(existing, razorpayPaymentId);
        return;
      }

      const payment = (await repo.markPlanPaymentSuccess(orderId, razorpayPaymentId))!;
      await invalidatePaymentDashboardCache();
      await activate(payment);
      void notify(payment);
    });
  }

  async function recordFailure(orderId: string, reason: string): Promise<void> {
    const failed = await repo.markPlanPaymentFailed(orderId, reason);
    if (!failed) return;
    await invalidatePaymentDashboardCache();
    void notify(failed, reason);
  }

  /** Another business's order is reported as missing. */
  async function ownPayment(auth: AuthenticatedContext, orderId: string) {
    const payment = await repo.findPlanPaymentByOrder(orderId);
    if (!payment || payment.business_id !== auth.businessId) {
      throw new NotFoundError('Payment not found.', 'PAYMENT_NOT_FOUND');
    }
    return payment;
  }

  async function view(orderId: string) {
    const payment = (await repo.findPlanPaymentByOrder(orderId))!;
    const change =
      payment.change_id && pool
        ? (await pool.query('SELECT status FROM subscription_changes WHERE id = $1', [payment.change_id]))
            .rows[0]
        : null;
    return {
      changeStatus: change ? String(change.status) : null,
      orderId,
      status: String(payment.status),
      subscriptionActive: Boolean(payment.subscription_id),
      amount: toNumber(payment.amount),
      planName: String(payment.plan_name),
    };
  }

  return {
    createOrder,
    fulfil,
    recordFailure,

    async verify(auth: AuthenticatedContext, input: VerifyPaymentInput) {
      const payment = await ownPayment(auth, input.razorpayOrderId);
      assertCheckoutSignature(input);
      await assertPaymentCaptured(input.razorpayPaymentId, input.razorpayOrderId, toNumber(payment.amount));
      await fulfil(input.razorpayOrderId, input.razorpayPaymentId);
      return view(input.razorpayOrderId);
    },

    async status(auth: AuthenticatedContext, orderId: string) {
      const payment = await ownPayment(auth, orderId);
      if (payment.status !== 'SUCCESS' || !payment.subscription_id) {
        const outcome = await findOrderOutcome(orderId, toNumber(payment.amount));
        if (outcome.capturedPaymentId) await fulfil(orderId, outcome.capturedPaymentId);
        else if (outcome.failureReason) await recordFailure(orderId, outcome.failureReason);
      }
      return view(orderId);
    },
  };
}

export type SubscriptionCheckoutService = ReturnType<typeof createSubscriptionCheckoutService>;
