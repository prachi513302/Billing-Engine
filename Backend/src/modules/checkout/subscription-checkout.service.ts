/** Business -> Admin: a business buys a BillSphere plan. */
import type { QueryResultRow } from 'pg';
import { logger } from '../../config/logger';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/app-error';
import { invalidatePaymentDashboardCache } from '../admin-dashboard/admin-dashboard.cache';
import type { AuthenticatedContext } from '../auth/types/auth.types';
import {
  notifyPaymentFailed,
  notifyPaymentSuccess,
} from '../notifications/notification-events.service';
import type { SubscriptionService } from '../subscription/subscription.service';
import type { BillingCycle } from '../subscription/subscription.types';
import { resolvePlanPrice, toNumber } from '../subscription/subscription.utils';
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
) {
  const planLabel = (plan: QueryResultRow) => String(plan.display_name || plan.name);

  const isRunning = (sub: QueryResultRow) =>
    sub.status === 'ACTIVE' && (!sub.end_date || new Date(sub.end_date).getTime() > Date.now());

  const samePlan = (sub: QueryResultRow, planId: string, cycle: string) =>
    sub.plan_id === planId && sub.billing_cycle === cycle && sub.status !== 'CANCELLED';

  async function createOrder(auth: AuthenticatedContext, input: SubscriptionOrderInput) {
    const businessId = auth.businessId!;

    return repo.withLock(`plan:${businessId}`, async () => {
      const [plan, current, business, user] = await Promise.all([
        repo.findPlan(input.planId),
        repo.findPlatformSubscription(businessId),
        repo.findBusiness(businessId),
        repo.findUser(auth.userId),
      ]);
      if (!plan) throw new NotFoundError('Selected plan not found.', 'PLAN_NOT_FOUND');
      if (!business || !user) throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');

      const renewing = current && samePlan(current, input.planId, input.billingCycle);

      if (current && !renewing && isRunning(current)) {
        throw new ConflictError(
          'You already have an active plan. Please contact support to change it.',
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

      // A renewal keeps the price the business originally agreed to.
      const amount = renewing ? toNumber(current.amount) : resolvePlanPrice(plan, input.billingCycle);
      if (amount <= 0) {
        if (renewing && isRunning(current)) {
          throw new ConflictError('This plan is already active.', 'PLAN_ALREADY_ACTIVE');
        }
        // Free plans need no payment.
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
    return {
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
