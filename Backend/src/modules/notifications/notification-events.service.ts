import type { Pool } from 'pg';
import { postgresPool } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { trySendEmail } from '../../services/email.service';
import {
  formatISTDateKey,
  formatISTDateTime,
  formatMoney,
  renderBrandedEmail,
} from './notification-templates';
import { defaultNotificationRepository } from './notification.repository';
import { defaultNotificationService } from './notification.service';
import type { EmailNotificationType } from './notification.types';

export interface AdminRecipient {
  email: string;
  name: string;
}

export async function getSuperAdminRecipients(pool: Pool | null = postgresPool): Promise<AdminRecipient[]> {
  const recipients = new Map<string, AdminRecipient>();

  if (pool) {
    try {
      const res = await pool.query<{ email: string; full_name: string }>(
        `
        SELECT email, full_name
        FROM users
        WHERE account_type = 'SUPER_ADMIN'
          AND status = 'ACTIVE'
          AND email IS NOT NULL
          AND email <> ''
        `,
      );
      for (const row of res.rows) {
        const email = String(row.email).trim().toLowerCase();
        recipients.set(email, { email, name: String(row.full_name || 'Super Admin') });
      }
    } catch (err) {
      logger.warn(
        { error: err instanceof Error ? err.message : String(err) },
        'Failed to query SUPER_ADMIN recipients for notification',
      );
    }
  }

  if (recipients.size === 0 && env.SEED_ADMIN_EMAIL) {
    const email = env.SEED_ADMIN_EMAIL.trim().toLowerCase();
    recipients.set(email, { email, name: env.SEED_ADMIN_NAME });
  }

  return [...recipients.values()];
}

export interface DispatchNotificationParams {
  type: EmailNotificationType;
  to: string;
  toName?: string | null;
  subject: string;
  html: string;
  text: string;
  dedupeKey?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Safely queues a notification via BullMQ + PostgreSQL tracking (or sends
 * directly with PostgreSQL tracking when Redis is disabled). Never throws so
 * email outages do not roll back core billing transactions.
 */
export async function dispatchTrackedNotification(
  params: DispatchNotificationParams,
): Promise<{ queued: boolean; skippedDuplicate?: boolean }> {
  if (!params.to?.trim()) {
    return { queued: false };
  }

  try {
    if (env.ENABLE_REDIS) {
      const res = await defaultNotificationService.enqueueEmailNotification({
        type: params.type,
        to: params.to,
        toName: params.toName ?? null,
        subject: params.subject,
        html: params.html,
        text: params.text,
        dedupeKey: params.dedupeKey,
        metadata: params.metadata,
      });
      return { queued: !res.skippedDuplicate, skippedDuplicate: res.skippedDuplicate };
    }

    const createInput = {
      type: params.type,
      channel: 'EMAIL' as const,
      recipientEmail: params.to,
      recipientName: params.toName ?? null,
      subject: params.subject,
      payload: { ...(params.metadata ?? {}), deliveryMode: 'direct' },
      status: 'PENDING' as const,
      dedupeKey: params.dedupeKey ?? null,
    };

    const record =
      params.dedupeKey && defaultNotificationRepository.createIfNotExists
        ? await defaultNotificationRepository.createIfNotExists(createInput)
        : await defaultNotificationRepository.create(createInput);

    if (!record) {
      return { queued: false, skippedDuplicate: true };
    }

    const result = await trySendEmail({
      to: params.to,
      toName: params.toName ?? null,
      subject: params.subject,
      html: params.html,
      text: params.text,
    });

    if (result.success) {
      await defaultNotificationRepository.markSent(record.id, {
        provider: result.provider ?? 'brevo-smtp',
        messageId: result.messageId,
        attempts: 1,
      });
      return { queued: true };
    }

    await defaultNotificationRepository.markFailed(record.id, {
      error: result.error ?? 'Email delivery failed',
      attempts: 1,
    });
    return { queued: false };
  } catch (err) {
    logger.warn(
      {
        type: params.type,
        recipientDomain: params.to.split('@')[1] ?? 'unknown',
        error: err instanceof Error ? err.message : String(err),
      },
      'Failed to dispatch tracked notification event',
    );
    return { queued: false };
  }
}

async function notifyAllSuperAdmins(
  params: Omit<DispatchNotificationParams, 'to' | 'toName' | 'dedupeKey'> & {
    dedupeKeyPrefix?: string;
  },
  pool: Pool | null = postgresPool,
): Promise<void> {
  const admins = await getSuperAdminRecipients(pool);
  await Promise.all(
    admins.map((admin) =>
      dispatchTrackedNotification({
        ...params,
        to: admin.email,
        toName: admin.name,
        dedupeKey: params.dedupeKeyPrefix
          ? `${params.dedupeKeyPrefix}:${admin.email}`
          : undefined,
      }),
    ),
  );
}

// ---------------------------------------------------------------------------
// 1. Business Account Notifications + Admin New Business Alert
// ---------------------------------------------------------------------------
export async function notifyBusinessRegistered(params: {
  businessId: string;
  businessName: string;
  businessEmail: string;
  ownerName: string;
  pool?: Pool | null;
}): Promise<void> {
  const welcome = renderBrandedEmail({
    subject: `Welcome to ${env.APP_NAME}, ${params.businessName}!`,
    heading: `Welcome to ${env.APP_NAME}`,
    greeting: `Hi ${params.ownerName},`,
    intro: `Your business account "${params.businessName}" has been created successfully. You can now manage subscriptions, invoices, and payments in one place.`,
    rows: [
      { label: 'Business Name', value: params.businessName },
      { label: 'Registered Email', value: params.businessEmail },
    ],
    tone: 'success',
  });

  await dispatchTrackedNotification({
    type: 'BUSINESS_WELCOME',
    to: params.businessEmail,
    toName: params.ownerName,
    ...welcome,
    dedupeKey: `biz-welcome:${params.businessId}`,
    metadata: { businessId: params.businessId, businessName: params.businessName },
  });

  const adminAlert = renderBrandedEmail({
    subject: `New Business Registered: ${params.businessName}`,
    heading: 'New Business Registration',
    intro: `A new business has registered on ${env.APP_NAME}.`,
    rows: [
      { label: 'Business Name', value: params.businessName },
      { label: 'Business Email', value: params.businessEmail },
      { label: 'Owner', value: params.ownerName },
      { label: 'Registered At', value: formatISTDateTime(new Date()) },
    ],
    tone: 'brand',
  });

  await notifyAllSuperAdmins(
    {
      type: 'ADMIN_NEW_BUSINESS',
      ...adminAlert,
      dedupeKeyPrefix: `admin-new-biz:${params.businessId}`,
      metadata: { businessId: params.businessId, businessName: params.businessName },
    },
    params.pool,
  );
}

export async function notifyBusinessStatusChanged(params: {
  businessId: string;
  businessName: string;
  businessEmail: string;
  previousStatus: string;
  nextStatus: string;
  reason?: string | null;
}): Promise<void> {
  if (!params.businessEmail || params.previousStatus === params.nextStatus) return;

  let type: EmailNotificationType;
  let subject: string;
  let heading: string;
  let intro: string;
  let tone: 'success' | 'danger' | 'warning';

  if (params.nextStatus === 'SUSPENDED') {
    type = 'BUSINESS_SUSPENDED';
    subject = `Account Suspended: ${params.businessName}`;
    heading = 'Business Account Suspended';
    intro = `Your business account "${params.businessName}" has been suspended by the administrator.`;
    tone = 'danger';
  } else if (params.nextStatus === 'ACTIVE' && params.previousStatus === 'SUSPENDED') {
    type = 'BUSINESS_REACTIVATED';
    subject = `Account Reactivated: ${params.businessName}`;
    heading = 'Business Account Reactivated';
    intro = `Good news! Your business account "${params.businessName}" has been reactivated and full access is restored.`;
    tone = 'success';
  } else if (params.nextStatus === 'ACTIVE') {
    type = 'BUSINESS_ACTIVATED';
    subject = `Account Activated: ${params.businessName}`;
    heading = 'Business Account Activated';
    intro = `Your business account "${params.businessName}" is now active.`;
    tone = 'success';
  } else {
    return;
  }

  const email = renderBrandedEmail({
    subject,
    heading,
    greeting: `Hello ${params.businessName},`,
    intro,
    rows: [
      { label: 'Previous Status', value: params.previousStatus },
      { label: 'Current Status', value: params.nextStatus },
      ...(params.reason ? [{ label: 'Reason', value: params.reason }] : []),
    ],
    tone,
  });

  await dispatchTrackedNotification({
    type,
    to: params.businessEmail,
    toName: params.businessName,
    ...email,
    metadata: {
      businessId: params.businessId,
      previousStatus: params.previousStatus,
      nextStatus: params.nextStatus,
    },
  });
}

export async function notifyBusinessProfileUpdated(params: {
  businessId: string;
  businessName: string;
  businessEmail: string;
  changedFields: string[];
}): Promise<void> {
  if (!params.businessEmail || params.changedFields.length === 0) return;

  const email = renderBrandedEmail({
    subject: `Business Profile Updated: ${params.businessName}`,
    heading: 'Business Profile Updated',
    greeting: `Hello ${params.businessName},`,
    intro: 'Important details on your business profile were recently updated.',
    rows: [
      { label: 'Updated Fields', value: params.changedFields.join(', ') },
      { label: 'Updated At', value: formatISTDateTime(new Date()) },
    ],
    tone: 'neutral',
  });

  await dispatchTrackedNotification({
    type: 'BUSINESS_PROFILE_UPDATED',
    to: params.businessEmail,
    toName: params.businessName,
    ...email,
    metadata: { businessId: params.businessId, changedFields: params.changedFields },
  });
}

// ---------------------------------------------------------------------------
// 2. Subscription Notifications + Admin New Subscription Alert
// ---------------------------------------------------------------------------
export interface SubscriptionEventInfo {
  id: string;
  subscriptionNumber: string;
  businessName: string;
  businessEmail: string;
  planName: string;
  amount: number;
  currency: string;
  endDate?: string | null;
}

export async function notifySubscriptionActivated(params: {
  subscription: SubscriptionEventInfo;
  isNewPurchase: boolean;
  pool?: Pool | null;
}): Promise<void> {
  const { subscription } = params;
  const email = renderBrandedEmail({
    subject: `Subscription Activated: ${subscription.planName} (${subscription.subscriptionNumber})`,
    heading: 'Subscription Activated',
    greeting: `Hello ${subscription.businessName},`,
    intro: `Your ${subscription.planName} subscription is now active.`,
    rows: [
      { label: 'Subscription ID', value: subscription.subscriptionNumber },
      { label: 'Plan', value: subscription.planName },
      { label: 'Amount', value: formatMoney(subscription.amount, subscription.currency) },
      ...(subscription.endDate
        ? [{ label: 'Valid Until', value: formatISTDateTime(subscription.endDate) }]
        : []),
    ],
    tone: 'success',
  });

  await dispatchTrackedNotification({
    type: 'SUBSCRIPTION_ACTIVATED',
    to: subscription.businessEmail,
    toName: subscription.businessName,
    ...email,
    dedupeKey: `sub-activated:${subscription.id}`,
    metadata: {
      subscriptionId: subscription.id,
      subscriptionNumber: subscription.subscriptionNumber,
      planName: subscription.planName,
    },
  });

  if (params.isNewPurchase) {
    const adminAlert = renderBrandedEmail({
      subject: `New Subscription Purchase: ${subscription.businessName} (${subscription.planName})`,
      heading: 'New Subscription Purchase',
      intro: `${subscription.businessName} has purchased a ${subscription.planName} subscription.`,
      rows: [
        { label: 'Business', value: subscription.businessName },
        { label: 'Subscription ID', value: subscription.subscriptionNumber },
        { label: 'Plan', value: subscription.planName },
        { label: 'Amount', value: formatMoney(subscription.amount, subscription.currency) },
      ],
      tone: 'success',
    });

    await notifyAllSuperAdmins(
      {
        type: 'ADMIN_NEW_SUBSCRIPTION',
        ...adminAlert,
        dedupeKeyPrefix: `admin-new-sub:${subscription.id}`,
        metadata: { subscriptionId: subscription.id, planName: subscription.planName },
      },
      params.pool,
    );
  }
}

export async function notifySubscriptionRenewed(
  subscription: SubscriptionEventInfo,
): Promise<void> {
  const email = renderBrandedEmail({
    subject: `Subscription Renewed: ${subscription.planName} (${subscription.subscriptionNumber})`,
    heading: 'Subscription Renewal Successful',
    greeting: `Hello ${subscription.businessName},`,
    intro: `Your ${subscription.planName} subscription has been renewed successfully.`,
    rows: [
      { label: 'Subscription ID', value: subscription.subscriptionNumber },
      { label: 'Plan', value: subscription.planName },
      { label: 'Amount', value: formatMoney(subscription.amount, subscription.currency) },
      ...(subscription.endDate
        ? [{ label: 'New Expiry Date', value: formatISTDateTime(subscription.endDate) }]
        : []),
    ],
    tone: 'success',
  });

  await dispatchTrackedNotification({
    type: 'SUBSCRIPTION_RENEWAL_SUCCESS',
    to: subscription.businessEmail,
    toName: subscription.businessName,
    ...email,
    metadata: { subscriptionId: subscription.id, subscriptionNumber: subscription.subscriptionNumber },
  });
}

export async function notifySubscriptionRenewalFailed(
  subscription: SubscriptionEventInfo,
  reason?: string | null,
  pool: Pool | null = postgresPool,
): Promise<void> {
  const email = renderBrandedEmail({
    subject: `Action Required: Renewal Failed for ${subscription.subscriptionNumber}`,
    heading: 'Subscription Renewal Failed',
    greeting: `Hello ${subscription.businessName},`,
    intro: `We could not renew your ${subscription.planName} subscription. Please update your payment method to avoid service interruption.`,
    rows: [
      { label: 'Subscription ID', value: subscription.subscriptionNumber },
      { label: 'Plan', value: subscription.planName },
      { label: 'Amount', value: formatMoney(subscription.amount, subscription.currency) },
      ...(reason ? [{ label: 'Reason', value: reason }] : []),
    ],
    tone: 'danger',
  });

  await dispatchTrackedNotification({
    type: 'SUBSCRIPTION_RENEWAL_FAILED',
    to: subscription.businessEmail,
    toName: subscription.businessName,
    ...email,
    metadata: { subscriptionId: subscription.id, reason: reason ?? null },
  });

  await notifyAllSuperAdmins(
    {
      type: 'ADMIN_PAYMENT_FAILURE',
      ...renderBrandedEmail({
        subject: `Renewal Failure: ${subscription.businessName} (${subscription.subscriptionNumber})`,
        heading: 'Subscription Renewal Payment Failure',
        intro: `Renewal failed for ${subscription.businessName}.`,
        rows: [
          { label: 'Business', value: subscription.businessName },
          { label: 'Subscription ID', value: subscription.subscriptionNumber },
          { label: 'Amount', value: formatMoney(subscription.amount, subscription.currency) },
          ...(reason ? [{ label: 'Reason', value: reason }] : []),
        ],
        tone: 'danger',
      }),
      metadata: { subscriptionId: subscription.id },
    },
    pool,
  );
}

export async function notifySubscriptionCancelled(
  subscription: SubscriptionEventInfo,
  options: { immediate: boolean; reason?: string | null; effectiveDate?: string | null },
): Promise<void> {
  const email = renderBrandedEmail({
    subject: `Subscription Cancelled: ${subscription.subscriptionNumber}`,
    heading: options.immediate ? 'Subscription Cancelled' : 'Cancellation Scheduled',
    greeting: `Hello ${subscription.businessName},`,
    intro: options.immediate
      ? `Your ${subscription.planName} subscription has been cancelled immediately.`
      : `Your ${subscription.planName} subscription is scheduled to cancel at the end of your current billing period.`,
    rows: [
      { label: 'Subscription ID', value: subscription.subscriptionNumber },
      { label: 'Plan', value: subscription.planName },
      ...(options.effectiveDate
        ? [{ label: 'Effective Date', value: formatISTDateTime(options.effectiveDate) }]
        : []),
      ...(options.reason ? [{ label: 'Reason', value: options.reason }] : []),
    ],
    tone: 'warning',
  });

  await dispatchTrackedNotification({
    type: 'SUBSCRIPTION_CANCELLED',
    to: subscription.businessEmail,
    toName: subscription.businessName,
    ...email,
    metadata: {
      subscriptionId: subscription.id,
      immediate: options.immediate,
    },
  });
}

export async function notifySubscriptionReactivated(
  subscription: SubscriptionEventInfo,
): Promise<void> {
  const email = renderBrandedEmail({
    subject: `Subscription Reactivated: ${subscription.planName} (${subscription.subscriptionNumber})`,
    heading: 'Subscription Reactivated',
    greeting: `Hello ${subscription.businessName},`,
    intro: `Your ${subscription.planName} subscription has been reactivated.`,
    rows: [
      { label: 'Subscription ID', value: subscription.subscriptionNumber },
      { label: 'Plan', value: subscription.planName },
      ...(subscription.endDate
        ? [{ label: 'Valid Until', value: formatISTDateTime(subscription.endDate) }]
        : []),
    ],
    tone: 'success',
  });

  await dispatchTrackedNotification({
    type: 'SUBSCRIPTION_REACTIVATED',
    to: subscription.businessEmail,
    toName: subscription.businessName,
    ...email,
    metadata: { subscriptionId: subscription.id },
  });
}

// ---------------------------------------------------------------------------
// 3. Payment & Refund Notifications + Repeated Failure Alert
// ---------------------------------------------------------------------------
export async function notifyPaymentSuccess(params: {
  paymentId: string;
  transactionId: string;
  businessName: string;
  businessEmail: string;
  planName: string;
  amount: number;
  currency: string;
}): Promise<void> {
  const email = renderBrandedEmail({
    subject: `Payment Received: ${formatMoney(params.amount, params.currency)} (${params.transactionId})`,
    heading: 'Payment Successful',
    greeting: `Hello ${params.businessName},`,
    intro: 'We have successfully received your payment. Thank you for your business!',
    rows: [
      { label: 'Transaction ID', value: params.transactionId },
      { label: 'Plan', value: params.planName },
      { label: 'Amount Paid', value: formatMoney(params.amount, params.currency) },
      { label: 'Date', value: formatISTDateTime(new Date()) },
    ],
    tone: 'success',
  });

  await dispatchTrackedNotification({
    type: 'PAYMENT_SUCCESS',
    to: params.businessEmail,
    toName: params.businessName,
    ...email,
    dedupeKey: `pay-success:${params.paymentId}`,
    metadata: { paymentId: params.paymentId, transactionId: params.transactionId },
  });
}

export async function notifyPaymentFailed(params: {
  paymentId: string;
  transactionId: string;
  businessId: string;
  businessName: string;
  businessEmail: string;
  planName: string;
  amount: number;
  currency: string;
  reason?: string | null;
  pool?: Pool | null;
}): Promise<void> {
  const email = renderBrandedEmail({
    subject: `Payment Failed: ${params.transactionId}`,
    heading: 'Payment Failed',
    greeting: `Hello ${params.businessName},`,
    intro: 'Unfortunately, your recent payment attempt could not be completed. Please retry your payment.',
    rows: [
      { label: 'Transaction ID', value: params.transactionId },
      { label: 'Plan', value: params.planName },
      { label: 'Amount', value: formatMoney(params.amount, params.currency) },
      ...(params.reason ? [{ label: 'Reason', value: params.reason }] : []),
    ],
    tone: 'danger',
  });

  await dispatchTrackedNotification({
    type: 'PAYMENT_FAILED',
    to: params.businessEmail,
    toName: params.businessName,
    ...email,
    dedupeKey: `pay-failed:${params.paymentId}`,
    metadata: { paymentId: params.paymentId, transactionId: params.transactionId },
  });

  const pool = params.pool !== undefined ? params.pool : postgresPool;
  await notifyAllSuperAdmins(
    {
      type: 'ADMIN_PAYMENT_FAILURE',
      ...renderBrandedEmail({
        subject: `Payment Failure Alert: ${params.businessName} (${params.transactionId})`,
        heading: 'Payment Failure Alert',
        intro: `A payment failed for ${params.businessName}.`,
        rows: [
          { label: 'Business', value: params.businessName },
          { label: 'Transaction ID', value: params.transactionId },
          { label: 'Amount', value: formatMoney(params.amount, params.currency) },
          ...(params.reason ? [{ label: 'Reason', value: params.reason }] : []),
        ],
        tone: 'danger',
      }),
      dedupeKeyPrefix: `admin-pay-fail:${params.paymentId}`,
      metadata: { paymentId: params.paymentId, businessId: params.businessId },
    },
    pool,
  );

  // Check repeated payment failure threshold in the last 24 hours
  if (pool) {
    try {
      const failRes = await pool.query<{ cnt: number }>(
        `
        SELECT COUNT(*)::int AS cnt
        FROM payments
        WHERE business_id = $1
          AND status = 'FAILED'
          AND created_at >= NOW() - INTERVAL '24 hours'
        `,
        [params.businessId],
      );
      const count = Number(failRes.rows[0]?.cnt ?? 0);
      if (count >= env.PAYMENT_FAILURE_ALERT_THRESHOLD) {
        const dayKey = formatISTDateKey();
        await notifyAllSuperAdmins(
          {
            type: 'ADMIN_REPEATED_PAYMENT_FAILURES',
            ...renderBrandedEmail({
              subject: `Repeated Payment Failures: ${params.businessName} (${count} in 24h)`,
              heading: 'Repeated Payment Failures Detected',
              intro: `${params.businessName} has reached ${count} failed payment attempts within the last 24 hours.`,
              rows: [
                { label: 'Business', value: params.businessName },
                { label: 'Failed Attempts (24h)', value: String(count) },
                { label: 'Threshold', value: String(env.PAYMENT_FAILURE_ALERT_THRESHOLD) },
              ],
              tone: 'danger',
            }),
            dedupeKeyPrefix: `admin-repeat-fail:${params.businessId}:${dayKey}`,
            metadata: { businessId: params.businessId, failedCount: count },
          },
          pool,
        );
      }
    } catch (err) {
      logger.warn(
        { error: err instanceof Error ? err.message : String(err) },
        'Failed to evaluate repeated payment failure threshold',
      );
    }
  }
}

/** A captured payment that could not be applied: someone has to look at it. */
export async function notifyPaymentNeedsReview(params: {
  reference: string;
  businessName: string;
  amount: number;
  currency: string;
  reason: string;
  pool?: Pool | null;
}): Promise<void> {
  const pool = params.pool !== undefined ? params.pool : postgresPool;
  await notifyAllSuperAdmins(
    {
      type: 'ADMIN_PAYMENT_REVIEW',
      ...renderBrandedEmail({
        subject: `Payment needs review: ${params.businessName} (${params.reference})`,
        heading: 'Payment Needs Review',
        intro: 'A plan change was paid but could not be applied. Refund it or resolve it by hand.',
        rows: [
          { label: 'Business', value: params.businessName },
          { label: 'Reference', value: params.reference },
          { label: 'Amount', value: formatMoney(params.amount, params.currency) },
          { label: 'Reason', value: params.reason },
        ],
        tone: 'danger',
      }),
      dedupeKeyPrefix: `admin-pay-review:${params.reference}`,
      metadata: { reference: params.reference },
    },
    pool,
  );
}

export async function notifyRefundEvent(params: {
  stage: 'INITIATED' | 'SUCCESS' | 'FAILED';
  refundId: string;
  refundNumber: string;
  businessName: string;
  businessEmail: string;
  amount: number;
  currency: string;
  reason?: string | null;
}): Promise<void> {
  const map = {
    INITIATED: {
      type: 'REFUND_INITIATED' as const,
      subject: `Refund Initiated: ${params.refundNumber}`,
      heading: 'Refund Initiated',
      intro: 'Your refund request has been submitted to the payment gateway for processing.',
      tone: 'brand' as const,
    },
    SUCCESS: {
      type: 'REFUND_SUCCESS' as const,
      subject: `Refund Successful: ${params.refundNumber}`,
      heading: 'Refund Successful',
      intro: 'Your refund has been completed successfully. It may take 5–7 business days to reflect in your account.',
      tone: 'success' as const,
    },
    FAILED: {
      type: 'REFUND_FAILED' as const,
      subject: `Refund Failed: ${params.refundNumber}`,
      heading: 'Refund Processing Failed',
      intro: 'We were unable to complete your refund request. Our team has been notified to review it.',
      tone: 'danger' as const,
    },
  }[params.stage];

  const email = renderBrandedEmail({
    subject: map.subject,
    heading: map.heading,
    greeting: `Hello ${params.businessName},`,
    intro: map.intro,
    rows: [
      { label: 'Refund Number', value: params.refundNumber },
      { label: 'Amount', value: formatMoney(params.amount, params.currency) },
      ...(params.reason ? [{ label: 'Details', value: params.reason }] : []),
    ],
    tone: map.tone,
  });

  await dispatchTrackedNotification({
    type: map.type,
    to: params.businessEmail,
    toName: params.businessName,
    ...email,
    dedupeKey: `refund-${params.stage.toLowerCase()}:${params.refundId}`,
    metadata: { refundId: params.refundId, refundNumber: params.refundNumber },
  });
}

// ---------------------------------------------------------------------------
// 4. Invoice Event Notifications (Generated + Sent from Worker)
// ---------------------------------------------------------------------------
export async function notifyInvoiceGenerated(params: {
  invoiceId: string;
  invoiceNumber: string;
  businessName: string;
  businessEmail: string;
  totalAmount: number;
  currency: string;
  dueDate: string;
}): Promise<void> {
  const email = renderBrandedEmail({
    subject: `Invoice Generated: ${params.invoiceNumber} (${formatMoney(params.totalAmount, params.currency)})`,
    heading: `Invoice ${params.invoiceNumber} Generated`,
    greeting: `Hello ${params.businessName},`,
    intro: 'A new invoice has been generated and issued for your account.',
    rows: [
      { label: 'Invoice Number', value: params.invoiceNumber },
      { label: 'Total Amount', value: formatMoney(params.totalAmount, params.currency) },
      { label: 'Due Date', value: formatISTDateTime(params.dueDate) },
    ],
    tone: 'brand',
  });

  await dispatchTrackedNotification({
    type: 'INVOICE_GENERATED',
    to: params.businessEmail,
    toName: params.businessName,
    ...email,
    dedupeKey: `inv-generated:${params.invoiceId}`,
    metadata: { invoiceId: params.invoiceId, invoiceNumber: params.invoiceNumber },
  });
}

export async function notifyInvoiceSentConfirmation(params: {
  invoiceId: string;
  invoiceNumber: string;
  recipientEmail: string;
  recipientName?: string | null;
}): Promise<void> {
  // Record an INVOICE_SENT tracking entry after the worker delivers INVOICE_EMAIL
  await defaultNotificationRepository.createIfNotExists?.({
    type: 'INVOICE_SENT',
    channel: 'EMAIL',
    recipientEmail: params.recipientEmail,
    recipientName: params.recipientName ?? null,
    subject: `Invoice ${params.invoiceNumber} delivered`,
    payload: { invoiceId: params.invoiceId, invoiceNumber: params.invoiceNumber },
    status: 'SENT',
    dedupeKey: `inv-sent:${params.invoiceId}:${Date.now()}`,
  });
}

// ---------------------------------------------------------------------------
// 5. Super Admin Worker Failure Alert
// ---------------------------------------------------------------------------
export async function notifyAdminDeliveryFailure(params: {
  notificationId: string;
  type: string;
  recipientEmail: string;
  subject: string;
  error: string;
  pool?: Pool | null;
}): Promise<void> {
  // Guard against infinite recursion when alerting about failed notifications
  if (params.type === 'ADMIN_NOTIFICATION_DELIVERY_FAILURE') {
    return;
  }

  await notifyAllSuperAdmins(
    {
      type: 'ADMIN_NOTIFICATION_DELIVERY_FAILURE',
      ...renderBrandedEmail({
        subject: `Notification Delivery Failed: ${params.type}`,
        heading: 'Notification Delivery Failure',
        intro: 'A notification email failed permanently after exhausting all BullMQ retry attempts.',
        rows: [
          { label: 'Notification ID', value: params.notificationId },
          { label: 'Type', value: params.type },
          { label: 'Recipient', value: params.recipientEmail },
          { label: 'Subject', value: params.subject },
          { label: 'Error', value: params.error },
        ],
        tone: 'danger',
      }),
      dedupeKeyPrefix: `admin-notif-fail:${params.notificationId}`,
      metadata: {
        failedNotificationId: params.notificationId,
        failedType: params.type,
      },
    },
    params.pool,
  );
}

export { notifyAllSuperAdmins };
