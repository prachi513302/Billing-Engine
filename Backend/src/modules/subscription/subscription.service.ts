import crypto from 'crypto';
import type { Pool } from 'pg';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/app-error';
import type { AuthenticatedContext } from '../auth/types/auth.types';
import { invalidateSubscriptionDashboardCache } from '../admin-dashboard/admin-dashboard.cache';
import {
  notifySubscriptionActivated,
  notifySubscriptionCancelled,
  notifySubscriptionReactivated,
  notifySubscriptionRenewed,
} from '../notifications/notification-events.service';
import { syncSubscriptionReminders } from '../notifications/reminder-scheduler';
import { createSubscriptionRepository } from './subscription.repository';
import type {
  BillingCycle,
  CustomerOptionDto,
  ListCancellationsResponseDto,
  ListChangesResponseDto,
  ListHistoryResponseDto,
  ListRenewalsResponseDto,
  ListSubscriptionsResponseDto,
  SubscriptionCancellationItemDto,
  SubscriptionChangeItemDto,
  SubscriptionChangeType,
  SubscriptionDashboardStatsDto,
  SubscriptionDetailsDto,
  SubscriptionHistoryItemDto,
  SubscriptionStatus,
  SubscriptionSummaryDto,
} from './subscription.types';
import {
  addBillingCycle,
  addDays,
  canTransitionStatus,
  generateSubscriptionNumber,
  isPgUniqueViolation,
  normalizeMonthlyEquivalent,
  resolvePlanPrice,
  toNumber,
} from './subscription.utils';
import type {
  CancelSubscriptionInput,
  CreateSubscriptionInput,
  ListCancellationsQuery,
  ListChangesQuery,
  ListHistoryQuery,
  ListRenewalsQuery,
  ListSubscriptionsQuery,
  PlanChangeInput,
  UpdateAutoRenewInput,
  UpdateSubscriptionInput,
} from './subscription.validation';

const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  ACTIVE: 'Active',
  PENDING: 'Pending',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
};

function buildPagination(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1),
  };
}

export function createSubscriptionService(pool: Pool | null) {
  const repo = createSubscriptionRepository(pool);

  async function getDashboardStats(): Promise<SubscriptionDashboardStatsDto> {
    const { counts, upcomingRenewalsPreview, recentActivities } = await repo.getDashboardStats();

    const totalSubscriptions = toNumber(counts.total_subscriptions);
    const activeSubscriptions = toNumber(counts.active_subscriptions);
    const pendingSubscriptions = toNumber(counts.pending_subscriptions);
    const expiredSubscriptions = toNumber(counts.expired_subscriptions);
    const cancelledSubscriptions = toNumber(counts.cancelled_subscriptions);
    const upcomingRenewals = toNumber(counts.upcoming_renewals);

    const statusCounts: Array<{ status: SubscriptionStatus; count: number }> = [
      { status: 'ACTIVE', count: activeSubscriptions },
      { status: 'PENDING', count: pendingSubscriptions },
      { status: 'EXPIRED', count: expiredSubscriptions },
      { status: 'CANCELLED', count: cancelledSubscriptions },
    ];

    return {
      totalSubscriptions,
      activeSubscriptions,
      pendingSubscriptions,
      expiredSubscriptions,
      cancelledSubscriptions,
      upcomingRenewals,
      monthlyRecurringRevenue: toNumber(counts.mrr),
      currency: 'INR',
      statusDistribution: statusCounts.map((item) => ({
        status: item.status,
        label: STATUS_LABELS[item.status],
        count: item.count,
        percentage:
          totalSubscriptions > 0
            ? Math.round((item.count / totalSubscriptions) * 1000) / 10
            : 0,
      })),
      upcomingRenewalsPreview,
      recentActivities,
    };
  }

  async function listSubscriptions(
    query: ListSubscriptionsQuery,
    forcedStatus?: SubscriptionStatus,
  ): Promise<ListSubscriptionsResponseDto> {
    const { subscriptions, total } = await repo.listSubscriptions(query, forcedStatus);
    return {
      subscriptions,
      pagination: buildPagination(query.page, query.limit, total),
    };
  }

  async function getSubscriptionDetails(id: string): Promise<SubscriptionDetailsDto> {
    const subscription = await repo.findSubscriptionSummaryById(id);
    if (!subscription) {
      throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    }

    const [
      business,
      customer,
      planRow,
      history,
      payments,
      invoices,
      changes,
      cancellations,
    ] = await Promise.all([
      repo.findBusinessById(subscription.businessId),
      subscription.customerId ? repo.findCustomerById(subscription.customerId) : Promise.resolve(null),
      repo.findPlanRowById(subscription.planId),
      repo.listHistoryBySubscription(id),
      repo.listPaymentsForSubscription(id, subscription.businessId),
      repo.listInvoicesForSubscription(id),
      repo.listChangesBySubscription(id),
      repo.listCancellationsBySubscription(id),
    ]);

    if (!business) {
      throw new NotFoundError('Associated business not found.', 'BUSINESS_NOT_FOUND');
    }
    if (!planRow) {
      throw new NotFoundError('Associated plan not found.', 'PLAN_NOT_FOUND');
    }

    return {
      subscription,
      business,
      customer: customer
        ? {
            id: customer.id,
            userId: customer.userId,
            fullName: customer.fullName,
            email: customer.email,
            phoneNumber: customer.phoneNumber,
            country: customer.country,
            pincode: customer.pincode,
            status: customer.status,
          }
        : null,
      plan: repo.mapPlanInfo(planRow),
      history,
      payments,
      invoices,
      changes,
      cancellations,
    };
  }

  async function createSubscription(
    input: CreateSubscriptionInput,
    actor: AuthenticatedContext,
  ): Promise<SubscriptionSummaryDto> {
    const subscriptionId = crypto.randomUUID();
    const subscriptionNumber = generateSubscriptionNumber();

    try {
      await repo.withTransaction(async (client) => {
        const business = await repo.findBusinessById(input.businessId, client);
        if (!business) {
          throw new NotFoundError('Selected business not found.', 'BUSINESS_NOT_FOUND');
        }

        if (input.customerId) {
          const customer = await repo.findCustomerById(input.customerId, client);
          if (!customer) {
            throw new NotFoundError('Selected customer not found.', 'CUSTOMER_NOT_FOUND');
          }
          if (customer.businessId && customer.businessId !== input.businessId) {
            throw new BadRequestError(
              'Selected customer does not belong to the chosen business.',
              'CUSTOMER_BUSINESS_MISMATCH',
            );
          }
        }

        const planRow = await repo.findPlanRowById(input.planId, client);
        if (!planRow) {
          throw new NotFoundError('Selected plan not found.', 'PLAN_NOT_FOUND');
        }
        if (String(planRow.status) !== 'ACTIVE') {
          throw new BadRequestError(
            'Cannot create a subscription using an inactive plan.',
            'PLAN_INACTIVE',
          );
        }

        const allowMonthly = planRow.allow_monthly !== false;
        const allowAnnual = planRow.allow_annual !== false;
        if (input.billingCycle === 'MONTHLY' && !allowMonthly) {
          throw new BadRequestError(
            'The selected plan does not allow monthly billing.',
            'BILLING_CYCLE_NOT_ALLOWED',
          );
        }
        if (input.billingCycle === 'YEARLY' && !allowAnnual) {
          throw new BadRequestError(
            'The selected plan does not allow yearly billing.',
            'BILLING_CYCLE_NOT_ALLOWED',
          );
        }

        // Business Rule: Activation requires verified payment unless plan is free or trial starts.
        const amount = resolvePlanPrice(planRow, input.billingCycle);
        const currency = planRow.currency ? String(planRow.currency) : 'INR';
        const trialDays = Math.max(0, Math.trunc(Number(planRow.trial_days ?? 0) || 0));
        const startDate = input.startDate ? new Date(input.startDate) : new Date();
        const trialStartDate = input.startTrial && trialDays > 0 ? startDate : null;
        const trialEndDate =
          trialStartDate && trialDays > 0 ? addDays(trialStartDate, trialDays) : null;
        const billingAnchor = trialEndDate ?? startDate;
        const endDate = addBillingCycle(billingAnchor, input.billingCycle);
        const nextBillingDate = endDate;

        let verifiedPaymentId: string | null = null;
        if (input.status === 'ACTIVE') {
          if (amount > 0 && !trialStartDate) {
            if (!input.paymentId) {
              throw new BadRequestError(
                'A verified successful payment ID is required to activate a paid subscription. Create it as PENDING until payment is confirmed.',
                'PAYMENT_VERIFICATION_REQUIRED',
              );
            }
            const payment = await repo.findVerifiedPayment(
              { paymentId: input.paymentId, businessId: input.businessId },
              client,
            );
            if (!payment) {
              throw new NotFoundError(
                'Payment record not found for this business.',
                'PAYMENT_NOT_FOUND',
              );
            }
            if (String(payment.status) !== 'SUCCESS') {
              throw new BadRequestError(
                `Payment status is ${String(payment.status)}. Only SUCCESS payments can activate a subscription.`,
                'PAYMENT_NOT_VERIFIED',
              );
            }
            if (await repo.isPaymentAlreadyUsed(payment, subscriptionId, client)) {
              throw new ConflictError(
                'This payment has already been used for a subscription.',
                'PAYMENT_ALREADY_USED',
              );
            }
            verifiedPaymentId = String(payment.id);
          } else if (input.paymentId) {
            const payment = await repo.findVerifiedPayment(
              { paymentId: input.paymentId, businessId: input.businessId },
              client,
            );
            if (
              payment &&
              String(payment.status) === 'SUCCESS' &&
              !(await repo.isPaymentAlreadyUsed(payment, subscriptionId, client))
            ) {
              verifiedPaymentId = String(payment.id);
            }
          }
        }

        await repo.insertSubscription(
          {
            id: subscriptionId,
            subscriptionNumber,
            businessId: input.businessId,
            customerId: input.customerId ?? null,
            planId: input.planId,
            status: input.status,
            billingCycle: input.billingCycle,
            amount,
            currency,
            startDate,
            endDate,
            nextBillingDate,
            trialStartDate,
            trialEndDate,
            autoRenew: input.autoRenew,
          },
          client,
        );

        if (verifiedPaymentId) {
          await repo.linkPaymentToSubscription(verifiedPaymentId, subscriptionId, client);
        }

        const planLabel = planRow.display_name ? String(planRow.display_name) : String(planRow.name);

        await repo.insertHistory(
          {
            subscriptionId,
            eventType: 'CREATED',
            previousValues: null,
            newValues: {
              subscriptionNumber,
              planId: input.planId,
              planName: planLabel,
              status: input.status,
              billingCycle: input.billingCycle,
              amount,
              currency,
              autoRenew: input.autoRenew,
              startDate: startDate.toISOString(),
              endDate: endDate.toISOString(),
              nextBillingDate: nextBillingDate.toISOString(),
              ...(verifiedPaymentId ? { verifiedPaymentId } : {}),
            },
            description: `Created subscription ${subscriptionNumber} for "${business.name}" on "${planLabel}" (${input.billingCycle}) with status ${input.status}.${input.notes ? ` Note: ${input.notes}` : ''}`,
            performedByUserId: actor.userId,
            performedByEmail: actor.email,
          },
          client,
        );

        if (input.status === 'ACTIVE') {
          await repo.insertHistory(
            {
              subscriptionId,
              eventType: 'ACTIVATED',
              previousValues: { status: 'PENDING' },
              newValues: {
                status: 'ACTIVE',
                ...(verifiedPaymentId ? { verifiedPaymentId } : {}),
                ...(trialEndDate ? { trialEndDate: trialEndDate.toISOString() } : {}),
              },
              description: trialEndDate
                ? `Activated subscription ${subscriptionNumber} on ${trialDays}-day trial.`
                : `Activated subscription ${subscriptionNumber}${verifiedPaymentId ? ' after verifying payment' : ''}.`,
              performedByUserId: actor.userId,
              performedByEmail: actor.email,
            },
            client,
          );
        }

        await repo.insertAuditLog(
          {
            actorUserId: actor.userId,
            actorEmail: actor.email,
            entityId: subscriptionId,
            action: 'SUBSCRIPTION_CREATED',
            description: `Created subscription ${subscriptionNumber} for ${business.name} on ${planLabel}.`,
            reason: input.notes ?? null,
            metadata: {
              subscriptionNumber,
              businessId: input.businessId,
              planId: input.planId,
              status: input.status,
              amount,
            },
          },
          client,
        );
      });
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new ConflictError(
          'A subscription conflict occurred. Please retry.',
          'SUBSCRIPTION_CONFLICT',
        );
      }
      throw err;
    }

    // Invalidate dashboard cache only after creation transaction commits
    await invalidateSubscriptionDashboardCache();

    const created = await repo.findSubscriptionSummaryById(subscriptionId);
    if (!created) {
      throw new NotFoundError('Created subscription could not be loaded.', 'SUBSCRIPTION_NOT_FOUND');
    }

    if (created.status === 'ACTIVE') {
      const subInfo = {
        id: created.id,
        subscriptionNumber: created.subscriptionNumber,
        businessName: created.businessName,
        businessEmail: created.businessEmail,
        planName: created.planName,
        amount: created.amount,
        currency: created.currency,
        endDate: created.endDate,
        autoRenew: created.autoRenew,
      };
      void notifySubscriptionActivated({
        subscription: subInfo,
        isNewPurchase: true,
        pool,
      });
      void syncSubscriptionReminders(created.id, { pool });
    }

    return created;
  }

  async function updateSubscription(
    id: string,
    input: UpdateSubscriptionInput,
    actor: AuthenticatedContext,
  ): Promise<SubscriptionSummaryDto> {
    let updateEventKind: 'RENEWED' | 'ACTIVATED' | 'REACTIVATED' | null = null;
    await repo.withTransaction(async (client) => {
      const existing = await repo.findSubscriptionForUpdate(id, client);
      if (!existing) {
        throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
      }

      const prevStatus = String(existing.status) as SubscriptionStatus;
      const nextStatus = input.status ?? prevStatus;
      const prevAutoRenew = existing.auto_renew !== false;
      const nextAutoRenew = input.autoRenew ?? prevAutoRenew;
      const prevEndDate = existing.end_date ? new Date(String(existing.end_date)) : null;
      const prevNextBilling = existing.next_billing_date
        ? new Date(String(existing.next_billing_date))
        : null;
      const billingCycle = (String(existing.billing_cycle) === 'YEARLY' ? 'YEARLY' : 'MONTHLY') as BillingCycle;
      const amount = toNumber(existing.amount);
      const businessId = String(existing.business_id);
      const subNumber = String(existing.subscription_number);

      if (prevStatus === 'CANCELLED' && nextStatus !== 'CANCELLED') {
        throw new ConflictError(
          'Cancelled subscriptions are terminal and cannot be modified to another status.',
          'SUBSCRIPTION_CANCELLED_TERMINAL',
        );
      }

      if (!canTransitionStatus(prevStatus, nextStatus)) {
        throw new BadRequestError(
          `Invalid lifecycle transition from ${prevStatus} to ${nextStatus}.`,
          'INVALID_STATUS_TRANSITION',
        );
      }

      let nextEndDate =
        input.endDate !== undefined
          ? input.endDate === null
            ? null
            : new Date(input.endDate)
          : prevEndDate;
      let nextBillingDate =
        input.nextBillingDate !== undefined
          ? input.nextBillingDate === null
            ? null
            : new Date(input.nextBillingDate)
          : prevNextBilling;

      let verifiedPaymentId: string | null = null;
      const isActivating = nextStatus === 'ACTIVE' && prevStatus !== 'ACTIVE';
      const isRenewing = Boolean(input.isRenewal) && nextStatus === 'ACTIVE';

      if ((isActivating || isRenewing) && amount > 0) {
        const payment = await repo.findVerifiedPayment(
          {
            paymentId: input.paymentId ?? undefined,
            businessId,
            subscriptionId: input.paymentId ? undefined : id,
          },
          client,
        );
        if (!payment) {
          throw new BadRequestError(
            'A verified successful payment is required before activating or renewing this subscription.',
            'PAYMENT_VERIFICATION_REQUIRED',
          );
        }
        if (String(payment.status) !== 'SUCCESS') {
          throw new BadRequestError(
            `Payment status is ${String(payment.status)}. Only SUCCESS payments are accepted.`,
            'PAYMENT_NOT_VERIFIED',
          );
        }
        if (await repo.isPaymentAlreadyUsed(payment, id, client)) {
          throw new ConflictError(
            'This payment has already been used for a subscription.',
            'PAYMENT_ALREADY_USED',
          );
        }
        verifiedPaymentId = String(payment.id);
      }

      // Reactivating an ended subscription starts a fresh period.
      if (
        isActivating &&
        !isRenewing &&
        input.endDate === undefined &&
        prevEndDate &&
        prevEndDate.getTime() <= Date.now()
      ) {
        nextEndDate = addBillingCycle(new Date(), billingCycle);
        nextBillingDate = nextEndDate;
      }

      // Guard against duplicate renewal for the same billing period.
      if (isRenewing) {
        const base = prevEndDate && prevEndDate.getTime() > Date.now() ? prevEndDate : new Date();
        if (prevNextBilling && nextEndDate && prevNextBilling.getTime() === nextEndDate.getTime() && prevStatus === 'ACTIVE') {
          // Advance period cleanly
          nextEndDate = addBillingCycle(base, billingCycle);
          nextBillingDate = nextEndDate;
        } else if (!input.endDate) {
          nextEndDate = addBillingCycle(base, billingCycle);
          nextBillingDate = nextEndDate;
        }
      }

      if (nextStatus === 'EXPIRED' && prevEndDate && prevEndDate.getTime() > Date.now() && !input.reason) {
        throw new BadRequestError(
          'This subscription has not reached its end date. Provide a reason to expire it early.',
          'EARLY_EXPIRY_REASON_REQUIRED',
        );
      }

      await client.query(
        `
        UPDATE subscriptions SET
          status = $1,
          auto_renew = $2,
          end_date = $3,
          next_billing_date = $4,
          -- A period that had already ended starts again now.
          current_period_start = CASE
            WHEN end_date IS DISTINCT FROM $3 AND (end_date IS NULL OR end_date <= NOW()) THEN NOW()
            ELSE current_period_start
          END,
          updated_at = NOW()
        WHERE id = $5
        `,
        [nextStatus, nextAutoRenew, nextEndDate, nextBillingDate, id],
      );

      if (verifiedPaymentId) {
        await repo.linkPaymentToSubscription(verifiedPaymentId, id, client);
      }

      const eventType = isRenewing
        ? 'RENEWED'
        : isActivating
          ? 'ACTIVATED'
          : nextStatus === 'EXPIRED' && prevStatus !== 'EXPIRED'
            ? 'EXPIRED'
            : prevAutoRenew !== nextAutoRenew && prevStatus === nextStatus
              ? 'AUTO_RENEW_UPDATED'
              : 'UPDATED';

      if (isRenewing) {
        updateEventKind = 'RENEWED';
      } else if (isActivating && (prevStatus === 'CANCELLED' || prevStatus === 'EXPIRED')) {
        updateEventKind = 'REACTIVATED';
      } else if (isActivating) {
        updateEventKind = 'ACTIVATED';
      }

      await repo.insertHistory(
        {
          subscriptionId: id,
          eventType,
          previousValues: {
            status: prevStatus,
            autoRenew: prevAutoRenew,
            endDate: prevEndDate ? prevEndDate.toISOString() : null,
            nextBillingDate: prevNextBilling ? prevNextBilling.toISOString() : null,
          },
          newValues: {
            status: nextStatus,
            autoRenew: nextAutoRenew,
            endDate: nextEndDate ? nextEndDate.toISOString() : null,
            nextBillingDate: nextBillingDate ? nextBillingDate.toISOString() : null,
            ...(verifiedPaymentId ? { verifiedPaymentId } : {}),
          },
          description:
            input.reason ??
            `Subscription ${subNumber} updated (${eventType.replace(/_/g, ' ').toLowerCase()}).`,
          performedByUserId: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );

      await repo.insertAuditLog(
        {
          actorUserId: actor.userId,
          actorEmail: actor.email,
          entityId: id,
          action: `SUBSCRIPTION_${eventType}`,
          description: `Updated subscription ${subNumber}: ${prevStatus} -> ${nextStatus}.`,
          reason: input.reason ?? null,
        },
        client,
      );
    });

    // Invalidate dashboard cache only after update transaction commits
    await invalidateSubscriptionDashboardCache();

    const updated = await repo.findSubscriptionSummaryById(id);
    if (!updated) {
      throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    }

    if (updateEventKind) {
      const info = {
        id: updated.id,
        subscriptionNumber: updated.subscriptionNumber,
        businessName: updated.businessName,
        businessEmail: updated.businessEmail,
        planName: updated.planName,
        amount: updated.amount,
        currency: updated.currency,
        endDate: updated.endDate,
      };
      if (updateEventKind === 'RENEWED') {
        void notifySubscriptionRenewed(info);
      } else if (updateEventKind === 'REACTIVATED') {
        void notifySubscriptionReactivated(info);
      } else {
        void notifySubscriptionActivated({ subscription: info, isNewPurchase: false, pool });
      }
    }

    void syncSubscriptionReminders(updated.id, { pool });
    return updated;
  }

  async function updateAutoRenew(
    id: string,
    input: UpdateAutoRenewInput,
    actor: AuthenticatedContext,
  ): Promise<SubscriptionSummaryDto> {
    await repo.withTransaction(async (client) => {
      const existing = await repo.findSubscriptionForUpdate(id, client);
      if (!existing) {
        throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
      }

      const status = String(existing.status) as SubscriptionStatus;
      if (status === 'CANCELLED' || status === 'EXPIRED') {
        throw new BadRequestError(
          `Cannot modify auto-renewal for a ${status.toLowerCase()} subscription.`,
          'AUTO_RENEW_NOT_ALLOWED',
        );
      }

      const prevAutoRenew = existing.auto_renew !== false;
      const subNumber = String(existing.subscription_number);

      await client.query(
        'UPDATE subscriptions SET auto_renew = $1, updated_at = NOW() WHERE id = $2',
        [input.autoRenew, id],
      );

      await repo.insertHistory(
        {
          subscriptionId: id,
          eventType: 'AUTO_RENEW_UPDATED',
          previousValues: { autoRenew: prevAutoRenew },
          newValues: { autoRenew: input.autoRenew },
          description: `Auto-renewal turned ${input.autoRenew ? 'ON' : 'OFF'} for ${subNumber}.${input.reason ? ` Reason: ${input.reason}` : ''}`,
          performedByUserId: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );

      await repo.insertAuditLog(
        {
          actorUserId: actor.userId,
          actorEmail: actor.email,
          entityId: id,
          action: 'SUBSCRIPTION_AUTO_RENEW_UPDATED',
          description: `Set auto-renewal to ${input.autoRenew ? 'ON' : 'OFF'} for ${subNumber}.`,
          reason: input.reason ?? null,
        },
        client,
      );
    });

    // Invalidate dashboard cache only after auto-renew transaction commits
    await invalidateSubscriptionDashboardCache();

    const updated = await repo.findSubscriptionSummaryById(id);
    if (!updated) {
      throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    }
    return updated;
  }

  async function processPlanChange(
    id: string,
    changeType: SubscriptionChangeType,
    input: PlanChangeInput,
    actor: AuthenticatedContext,
  ): Promise<{ subscription: SubscriptionSummaryDto; change: SubscriptionChangeItemDto }> {
    const changeId = crypto.randomUUID();

    await repo.withTransaction(async (client) => {
      const existing = await repo.findSubscriptionForUpdate(id, client);
      if (!existing) {
        throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
      }

      const currentStatus = String(existing.status) as SubscriptionStatus;
      if (currentStatus !== 'ACTIVE') {
        throw new BadRequestError(
          `Only ACTIVE subscriptions can be ${changeType === 'UPGRADE' ? 'upgraded' : 'downgraded'}. Current status is ${currentStatus}.`,
          'PLAN_CHANGE_REQUIRES_ACTIVE',
        );
      }

      const pendingChange = await repo.findPendingChangeForSubscription(id, client);
      if (pendingChange) {
        throw new ConflictError(
          'This subscription already has a pending scheduled plan change.',
          'PENDING_CHANGE_EXISTS',
        );
      }

      const targetPlan = await repo.findPlanRowById(input.newPlanId, client);
      if (!targetPlan) {
        throw new NotFoundError('Target plan not found.', 'PLAN_NOT_FOUND');
      }
      if (String(targetPlan.status) !== 'ACTIVE') {
        throw new BadRequestError('Target plan is inactive and cannot be selected.', 'PLAN_INACTIVE');
      }

      const fromPlanId = String(existing.plan_id);
      const fromPlanName = String(existing.plan_display_name);
      const toPlanName = targetPlan.display_name ? String(targetPlan.display_name) : String(targetPlan.name);
      const fromCycle = (String(existing.billing_cycle) === 'YEARLY' ? 'YEARLY' : 'MONTHLY') as BillingCycle;
      const toCycle = input.billingCycle ?? fromCycle;

      if (toCycle === 'MONTHLY' && targetPlan.allow_monthly === false) {
        throw new BadRequestError('Target plan does not support monthly billing.', 'BILLING_CYCLE_NOT_ALLOWED');
      }
      if (toCycle === 'YEARLY' && targetPlan.allow_annual === false) {
        throw new BadRequestError('Target plan does not support yearly billing.', 'BILLING_CYCLE_NOT_ALLOWED');
      }

      if (fromPlanId === input.newPlanId && fromCycle === toCycle) {
        throw new BadRequestError(
          'Subscription is already assigned to this plan and billing cycle.',
          'SAME_PLAN_SELECTED',
        );
      }

      const previousAmount = toNumber(existing.amount);
      const newAmount = resolvePlanPrice(targetPlan, toCycle);
      const currentMonthlyEq = normalizeMonthlyEquivalent(previousAmount, fromCycle);
      const newMonthlyEq = normalizeMonthlyEquivalent(newAmount, toCycle);

      if (changeType === 'UPGRADE' && newAmount <= previousAmount && newMonthlyEq <= currentMonthlyEq) {
        throw new BadRequestError(
          'Selected plan must have a higher price tier than the current plan for an upgrade.',
          'INVALID_UPGRADE_PLAN',
        );
      }

      if (changeType === 'DOWNGRADE' && newAmount >= previousAmount && newMonthlyEq >= currentMonthlyEq) {
        throw new BadRequestError(
          'Selected plan must have a lower price tier than the current plan for a downgrade.',
          'INVALID_DOWNGRADE_PLAN',
        );
      }

      const priceDifference = Math.round((newAmount - previousAmount) * 100) / 100;
      const currency = targetPlan.currency ? String(targetPlan.currency) : String(existing.currency ?? 'INR');
      const now = new Date();
      const nextBillingAnchor = existing.next_billing_date
        ? new Date(String(existing.next_billing_date))
        : existing.end_date
          ? new Date(String(existing.end_date))
          : addBillingCycle(now, fromCycle);

      const effectiveDate =
        input.effectiveMode === 'IMMEDIATE'
          ? now
          : input.effectiveDate
            ? new Date(input.effectiveDate)
            : nextBillingAnchor;

      // The admin's change replaces an upgrade the business has not paid for.
      await client.query(
        `UPDATE subscription_changes SET status = 'CANCELLED', updated_at = NOW()
         WHERE subscription_id = $1 AND status = 'AWAITING_PAYMENT'`,
        [id],
      );

      const changeStatus = input.effectiveMode === 'IMMEDIATE' ? 'APPLIED' : 'PENDING';
      const appliedAt = input.effectiveMode === 'IMMEDIATE' ? now : null;
      const subNumber = String(existing.subscription_number);

      await repo.insertChange(
        {
          id: changeId,
          subscriptionId: id,
          changeType,
          fromPlanId,
          toPlanId: input.newPlanId,
          fromBillingCycle: fromCycle,
          toBillingCycle: toCycle,
          previousAmount,
          newAmount,
          priceDifference,
          currency,
          effectiveMode: input.effectiveMode,
          effectiveDate,
          status: changeStatus,
          reason: input.reason ?? null,
          requestedByUserId: actor.userId,
          requestedByEmail: actor.email,
          appliedAt,
        },
        client,
      );

      if (input.effectiveMode === 'IMMEDIATE') {
        const nextEndDate =
          fromCycle !== toCycle
            ? addBillingCycle(now, toCycle)
            : existing.end_date
              ? new Date(String(existing.end_date))
              : addBillingCycle(now, toCycle);

        await client.query(
          `
          UPDATE subscriptions SET
            plan_id = $1,
            billing_cycle = $2,
            amount = $3,
            currency = $4,
            end_date = $5,
            next_billing_date = $5,
            current_period_start = CASE WHEN billing_cycle <> $2 THEN NOW() ELSE current_period_start END,
            updated_at = NOW()
          WHERE id = $6
          `,
          [input.newPlanId, toCycle, newAmount, currency, nextEndDate, id],
        );
      }

      const eventType = changeType === 'UPGRADE' ? 'UPGRADED' : 'DOWNGRADED';
      await repo.insertHistory(
        {
          subscriptionId: id,
          eventType,
          previousValues: {
            planId: fromPlanId,
            planName: fromPlanName,
            billingCycle: fromCycle,
            amount: previousAmount,
          },
          newValues: {
            planId: input.newPlanId,
            planName: toPlanName,
            billingCycle: toCycle,
            amount: newAmount,
            priceDifference,
            effectiveMode: input.effectiveMode,
            effectiveDate: effectiveDate.toISOString(),
            changeStatus,
          },
          description:
            input.effectiveMode === 'IMMEDIATE'
              ? `${changeType === 'UPGRADE' ? 'Upgraded' : 'Downgraded'} ${subNumber} immediately from "${fromPlanName}" to "${toPlanName}".`
              : `Scheduled ${changeType.toLowerCase()} for ${subNumber} from "${fromPlanName}" to "${toPlanName}" effective ${effectiveDate.toISOString().slice(0, 10)}.`,
          performedByUserId: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );

      await repo.insertAuditLog(
        {
          actorUserId: actor.userId,
          actorEmail: actor.email,
          entityId: id,
          action: `SUBSCRIPTION_${eventType}`,
          description: `${changeType} ${subNumber}: ${fromPlanName} -> ${toPlanName} (${input.effectiveMode}).`,
          reason: input.reason ?? null,
          metadata: { changeId, priceDifference, effectiveMode: input.effectiveMode },
        },
        client,
      );
    });

    // Immediate plan changes mutate subscriptions.amount/plan_id (affecting MRR/overview)
    if (input.effectiveMode === 'IMMEDIATE') {
      await invalidateSubscriptionDashboardCache();
    }

    const [subscription, changes] = await Promise.all([
      repo.findSubscriptionSummaryById(id),
      repo.listChangesBySubscription(id),
    ]);

    if (!subscription) {
      throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    }

    const change = changes.find((c) => c.id === changeId) ?? changes[0];
    void syncSubscriptionReminders(subscription.id, { pool });
    return { subscription, change };
  }

  async function cancelSubscription(
    id: string,
    input: CancelSubscriptionInput,
    actor: AuthenticatedContext,
  ): Promise<{
    subscription: SubscriptionSummaryDto;
    cancellation: SubscriptionCancellationItemDto;
  }> {
    const cancellationId = crypto.randomUUID();

    await repo.withTransaction(async (client) => {
      const existing = await repo.findSubscriptionForUpdate(id, client);
      if (!existing) {
        throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
      }

      const prevStatus = String(existing.status) as SubscriptionStatus;
      if (prevStatus === 'CANCELLED') {
        throw new ConflictError(
          'This subscription has already been cancelled.',
          'SUBSCRIPTION_ALREADY_CANCELLED',
        );
      }

      const existingCancellation = await repo.findActiveCancellationForSubscription(id, client);
      if (existingCancellation) {
        throw new ConflictError(
          'An active cancellation request already exists for this subscription.',
          'DUPLICATE_CANCELLATION_REQUEST',
        );
      }

      const now = new Date();
      const subNumber = String(existing.subscription_number);
      const isImmediate = input.cancellationType === 'IMMEDIATE' || prevStatus === 'PENDING' || prevStatus === 'EXPIRED';

      const effectiveDate = isImmediate
        ? now
        : existing.end_date
          ? new Date(String(existing.end_date))
          : existing.next_billing_date
            ? new Date(String(existing.next_billing_date))
            : now;

      const cancellationStatus = isImmediate ? 'COMPLETED' : 'SCHEDULED';
      const processedAt = isImmediate ? now : null;

      await repo.insertCancellation(
        {
          id: cancellationId,
          subscriptionId: id,
          reason: input.reason,
          cancellationType: isImmediate ? 'IMMEDIATE' : 'END_OF_PERIOD',
          status: cancellationStatus,
          effectiveDate,
          processedAt,
          requestedByUserId: actor.userId,
          requestedByEmail: actor.email,
          notes: input.notes ?? null,
        },
        client,
      );

      if (isImmediate) {
        await client.query(
          `
          UPDATE subscriptions SET
            status = 'CANCELLED',
            auto_renew = FALSE,
            cancelled_at = NOW(),
            cancellation_reason = $1,
            updated_at = NOW()
          WHERE id = $2
          `,
          [input.reason, id],
        );
        await client.query(
          `UPDATE subscription_changes SET status = 'CANCELLED', updated_at = NOW()
           WHERE subscription_id = $1 AND status IN ('PENDING', 'AWAITING_PAYMENT')`,
          [id],
        );
      } else {
        await client.query(
          `
          UPDATE subscriptions SET
            auto_renew = FALSE,
            cancellation_reason = $1,
            updated_at = NOW()
          WHERE id = $2
          `,
          [input.reason, id],
        );
      }

      await repo.insertHistory(
        {
          subscriptionId: id,
          eventType: isImmediate ? 'CANCELLED' : 'CANCELLATION_REQUESTED',
          previousValues: {
            status: prevStatus,
            autoRenew: existing.auto_renew !== false,
          },
          newValues: {
            status: isImmediate ? 'CANCELLED' : prevStatus,
            autoRenew: false,
            cancellationType: isImmediate ? 'IMMEDIATE' : 'END_OF_PERIOD',
            cancellationStatus,
            effectiveDate: effectiveDate.toISOString(),
            reason: input.reason,
          },
          description: isImmediate
            ? `Cancelled subscription ${subNumber} immediately. Reason: ${input.reason}`
            : `Scheduled end-of-period cancellation for ${subNumber} effective ${effectiveDate.toISOString().slice(0, 10)}. Reason: ${input.reason}`,
          performedByUserId: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );

      await repo.insertAuditLog(
        {
          actorUserId: actor.userId,
          actorEmail: actor.email,
          entityId: id,
          action: isImmediate ? 'SUBSCRIPTION_CANCELLED' : 'SUBSCRIPTION_CANCELLATION_SCHEDULED',
          description: `${isImmediate ? 'Cancelled' : 'Scheduled cancellation for'} ${subNumber}.`,
          reason: input.reason,
          metadata: {
            cancellationId,
            cancellationType: isImmediate ? 'IMMEDIATE' : 'END_OF_PERIOD',
            effectiveDate: effectiveDate.toISOString(),
          },
        },
        client,
      );
    });

    // Invalidate dashboard cache only after cancellation transaction commits
    await invalidateSubscriptionDashboardCache();

    const [subscription, cancellations] = await Promise.all([
      repo.findSubscriptionSummaryById(id),
      repo.listCancellationsBySubscription(id),
    ]);

    if (!subscription) {
      throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    }

    const cancellation = cancellations.find((c) => c.id === cancellationId) ?? cancellations[0];

    void notifySubscriptionCancelled(
      {
        id: subscription.id,
        subscriptionNumber: subscription.subscriptionNumber,
        businessName: subscription.businessName,
        businessEmail: subscription.businessEmail,
        planName: subscription.planName,
        amount: subscription.amount,
        currency: subscription.currency,
        endDate: subscription.endDate,
      },
      {
        immediate: cancellation?.cancellationType === 'IMMEDIATE',
        reason: input.reason,
        effectiveDate: cancellation?.effectiveDate ?? null,
      },
    );

    void syncSubscriptionReminders(subscription.id, { pool });
    return { subscription, cancellation };
  }

  async function listRenewals(query: ListRenewalsQuery): Promise<ListRenewalsResponseDto> {
    const { renewals, total, summary } = await repo.listRenewals(query);
    return {
      renewals,
      pagination: buildPagination(query.page, query.limit, total),
      summary: {
        ...summary,
        currency: 'INR',
      },
    };
  }

  async function getRenewalHistory(id: string): Promise<SubscriptionHistoryItemDto[]> {
    const exists = await repo.findSubscriptionSummaryById(id);
    if (!exists) {
      throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    }
    return repo.listHistoryBySubscription(id, ['CREATED', 'ACTIVATED', 'RENEWED', 'AUTO_RENEW_UPDATED', 'EXPIRED']);
  }

  async function getHistory(id: string): Promise<SubscriptionHistoryItemDto[]> {
    const exists = await repo.findSubscriptionSummaryById(id);
    if (!exists) {
      throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    }
    return repo.listHistoryBySubscription(id);
  }

  async function listGlobalHistory(query: ListHistoryQuery): Promise<ListHistoryResponseDto> {
    const { history, total } = await repo.listGlobalHistory(query);
    return {
      history,
      pagination: buildPagination(query.page, query.limit, total),
    };
  }

  async function getChanges(id: string, onlyPending = false): Promise<SubscriptionChangeItemDto[]> {
    const exists = await repo.findSubscriptionSummaryById(id);
    if (!exists) {
      throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    }
    return repo.listChangesBySubscription(id, onlyPending);
  }

  async function listGlobalChanges(query: ListChangesQuery): Promise<ListChangesResponseDto> {
    const { changes, total } = await repo.listGlobalChanges(query);
    return {
      changes,
      pagination: buildPagination(query.page, query.limit, total),
    };
  }

  async function getCancellationBySubscription(id: string): Promise<SubscriptionCancellationItemDto[]> {
    const exists = await repo.findSubscriptionSummaryById(id);
    if (!exists) {
      throw new NotFoundError('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    }
    return repo.listCancellationsBySubscription(id);
  }

  async function listGlobalCancellations(
    query: ListCancellationsQuery,
  ): Promise<ListCancellationsResponseDto> {
    const { cancellations, total } = await repo.listGlobalCancellations(query);
    return {
      cancellations,
      pagination: buildPagination(query.page, query.limit, total),
    };
  }

  async function listCustomerOptions(businessId?: string): Promise<CustomerOptionDto[]> {
    return repo.listCustomerOptions(businessId);
  }

  return {
    getDashboardStats,
    listSubscriptions,
    getSubscriptionDetails,
    createSubscription,
    updateSubscription,
    updateAutoRenew,
    upgradeSubscription: (id: string, input: PlanChangeInput, actor: AuthenticatedContext) =>
      processPlanChange(id, 'UPGRADE', input, actor),
    downgradeSubscription: (id: string, input: PlanChangeInput, actor: AuthenticatedContext) =>
      processPlanChange(id, 'DOWNGRADE', input, actor),
    cancelSubscription,
    listRenewals,
    getRenewalHistory,
    getHistory,
    listGlobalHistory,
    getChanges,
    listGlobalChanges,
    getCancellationBySubscription,
    listGlobalCancellations,
    listCustomerOptions,
  };
}

export type SubscriptionService = ReturnType<typeof createSubscriptionService>;
