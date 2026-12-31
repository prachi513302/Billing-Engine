import type { Pool } from 'pg';
import { postgresPool } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { notifyAllSuperAdmins } from './notification-events.service';
import {
  formatISTDateKey,
  formatISTDateTime,
  formatMoney,
  renderBrandedEmail,
} from './notification-templates';
import {
  applyDueSubscriptionChanges,
  expireEndedSubscriptions,
} from '../subscription/subscription.lifecycle';
import { applyDueCustomerPlanChanges } from '../plan-change/customer-plan-change.service';
import {
  NotificationService,
  defaultNotificationService,
} from './notification.service';
import { reconcileReminders } from './reminder-scheduler';

export interface ScheduledScanResult {
  subscriptionsScanned: number;
  subscriptionsQueued: number;
  subscriptionsSkipped: number;
  subscriptionsExpiredNotified: number;
  invoicesScanned: number;
  invoicesQueued: number;
  invoicesSkipped: number;
  pendingPaymentsQueued: number;
  pendingPaymentsSkipped: number;
}

interface SubscriptionRow {
  id: string;
  subscription_number: string;
  status: string;
  amount: string | number;
  currency: string;
  auto_renew: boolean;
  expiry_at: Date | string;
  business_name: string;
  business_email: string;
  plan_name: string;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  balance_due: string | number;
  currency: string;
  due_date: Date | string;
  business_name: string;
  business_email: string;
}

interface PendingPaymentRow {
  id: string;
  transaction_id: string;
  plan_name: string;
  amount: string | number;
  currency: string;
  created_at: Date | string;
  business_name: string;
  business_email: string;
}

function getSafeTimezone(): string {
  const raw = env.NOTIFICATION_TIMEZONE.trim();
  return /^[A-Za-z0-9_\/+-]+$/.test(raw) ? raw : 'Asia/Kolkata';
}

function dateKey(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  return formatISTDateKey(d);
}

/**
 * Runs all due scheduled notifications:
 * - Subscriptions: 7d before, 3d before, 1d before, and expired on expiry date (+ admin alert)
 * - Invoices: 3d before due, due today, 1d overdue, 7d overdue, 15d overdue
 * - Payments: pending for >= 30 minutes
 * All rules enforce PostgreSQL unique `dedupe_key` and skip paid/renewed/cancelled records.
 */
export async function runAllScheduledNotificationScans(
  deps: {
    pool?: Pool | null;
    notificationService?: NotificationService;
  } = {},
): Promise<ScheduledScanResult> {
  const pool = deps.pool !== undefined ? deps.pool : postgresPool;
  const notificationService = deps.notificationService ?? defaultNotificationService;
  const tz = getSafeTimezone();

  const result: ScheduledScanResult = {
    subscriptionsScanned: 0,
    subscriptionsQueued: 0,
    subscriptionsSkipped: 0,
    subscriptionsExpiredNotified: 0,
    invoicesScanned: 0,
    invoicesQueued: 0,
    invoicesSkipped: 0,
    pendingPaymentsQueued: 0,
    pendingPaymentsSkipped: 0,
  };

  if (!pool) {
    logger.warn('PostgreSQL pool unavailable; skipping scheduled notification scan');
    return result;
  }

  // Runs before the scans so they see current statuses, plans and amounts.
  await applyDueSubscriptionChanges(pool);
  await applyDueCustomerPlanChanges(pool);

  // Schedule future reminders and cancel outdated ones; the windows below send what is due now.
  await reconcileReminders({ pool, notificationService }).catch((err) => {
    logger.warn(
      { error: err instanceof Error ? err.message : String(err) },
      'Reminder reconciliation failed; continuing with the due scan',
    );
  });

  // -------------------------------------------------------------------------
  // 1. Subscription Expiry Reminders (7d, 3d, 1d) & Subscription Expired
  //    Strictly ACTIVE/TRIAL — skips cancelled or already-renewed future dates
  // -------------------------------------------------------------------------
  const subWindows: Array<{
    type: 'SUBSCRIPTION_EXPIRY_7D' | 'SUBSCRIPTION_EXPIRY_3D' | 'SUBSCRIPTION_EXPIRY_1D';
    days: 7 | 3 | 1;
    keyPrefix: string;
    sqlCondition: string;
  }> = [
    {
      type: 'SUBSCRIPTION_EXPIRY_7D',
      days: 7,
      keyPrefix: 'sub-exp-7d',
      sqlCondition: `expiry_at > NOW() + INTERVAL '6 days' AND expiry_at <= NOW() + INTERVAL '7 days'`,
    },
    {
      type: 'SUBSCRIPTION_EXPIRY_3D',
      days: 3,
      keyPrefix: 'sub-exp-3d',
      sqlCondition: `expiry_at > NOW() + INTERVAL '2 days' AND expiry_at <= NOW() + INTERVAL '3 days'`,
    },
    {
      type: 'SUBSCRIPTION_EXPIRY_1D',
      days: 1,
      keyPrefix: 'sub-exp-1d',
      sqlCondition: `expiry_at > NOW() AND expiry_at <= NOW() + INTERVAL '24 hours'`,
    },
  ];

  for (const win of subWindows) {
    const res = await pool.query<SubscriptionRow>(`
      SELECT * FROM (
        SELECT
          s.id,
          s.subscription_number,
          s.status,
          s.amount,
          s.currency,
          s.auto_renew,
          CASE
            WHEN s.status = 'TRIAL' AND s.trial_end_date IS NOT NULL THEN s.trial_end_date
            ELSE s.end_date
          END AS expiry_at,
          b.name AS business_name,
          b.email AS business_email,
          COALESCE(p.display_name, p.name) AS plan_name
        FROM subscriptions s
        JOIN businesses b ON b.id = s.business_id
        JOIN plans p ON p.id = s.plan_id
        WHERE s.status IN ('ACTIVE', 'TRIAL')
          AND b.email IS NOT NULL
          AND b.email <> ''
      ) sub
      WHERE expiry_at IS NOT NULL AND ${win.sqlCondition}
    `);

    result.subscriptionsScanned += res.rows.length;

    for (const row of res.rows) {
      const label = row.status === 'TRIAL' ? 'trial' : 'subscription';
      const email = renderBrandedEmail({
        subject: `Reminder: Your ${row.plan_name} ${label} expires in ${win.days} day${win.days === 1 ? '' : 's'} (${row.subscription_number})`,
        heading: `Your ${label} expires in ${win.days} day${win.days === 1 ? '' : 's'}`,
        greeting: `Hello ${row.business_name},`,
        intro: `This is an automatic reminder that your ${row.plan_name} ${label} will expire in ${win.days} day${win.days === 1 ? '' : 's'}.`,
        rows: [
          { label: 'Subscription ID', value: row.subscription_number },
          { label: 'Plan', value: row.plan_name },
          { label: 'Amount', value: formatMoney(row.amount, row.currency) },
          { label: 'Expires On', value: formatISTDateTime(row.expiry_at) },
        ],
        footer: row.auto_renew
          ? 'Auto-renew is enabled, so your subscription will renew automatically unless cancelled.'
          : 'Please renew before expiry to avoid service interruption.',
        tone: win.days === 1 ? 'danger' : 'warning',
      });

      const queued = await notificationService.enqueueEmailNotification({
        type: win.type,
        to: row.business_email,
        toName: row.business_name,
        ...email,
        dedupeKey: `${win.keyPrefix}:${row.id}:${dateKey(row.expiry_at)}`,
        metadata: {
          subscriptionId: row.id,
          subscriptionNumber: row.subscription_number,
          daysRemaining: win.days,
          expiryAt: new Date(row.expiry_at).toISOString(),
        },
        jobName: win.keyPrefix,
      });

      if (queued.skippedDuplicate) {
        result.subscriptionsSkipped += 1;
      } else {
        result.subscriptionsQueued += 1;
      }
    }
  }

  // Subscription Expired (on expiry date) → marks EXPIRED notice + alerts Super Admins
  const expiredRes = await pool.query<SubscriptionRow>(`
    SELECT * FROM (
      SELECT
        s.id,
        s.subscription_number,
        s.status,
        s.amount,
        s.currency,
        s.auto_renew,
        CASE
          WHEN s.status = 'TRIAL' AND s.trial_end_date IS NOT NULL THEN s.trial_end_date
          ELSE s.end_date
        END AS expiry_at,
        b.name AS business_name,
        b.email AS business_email,
        COALESCE(p.display_name, p.name) AS plan_name
      FROM subscriptions s
      JOIN businesses b ON b.id = s.business_id
      JOIN plans p ON p.id = s.plan_id
      WHERE s.status IN ('ACTIVE', 'TRIAL')
        AND b.email IS NOT NULL
        AND b.email <> ''
    ) sub
    WHERE expiry_at IS NOT NULL AND expiry_at <= NOW()
  `);

  for (const row of expiredRes.rows) {
    const dedupeKey = `sub-expired:${row.id}:${dateKey(row.expiry_at)}`;
    const email = renderBrandedEmail({
      subject: `Subscription Expired: ${row.plan_name} (${row.subscription_number})`,
      heading: 'Your Subscription Has Expired',
      greeting: `Hello ${row.business_name},`,
      intro: `Your ${row.plan_name} subscription expired on ${formatISTDateTime(row.expiry_at)}. Renew now to restore uninterrupted access.`,
      rows: [
        { label: 'Subscription ID', value: row.subscription_number },
        { label: 'Plan', value: row.plan_name },
        { label: 'Expired On', value: formatISTDateTime(row.expiry_at) },
      ],
      tone: 'danger',
    });

    const queued = await notificationService.enqueueEmailNotification({
      type: 'SUBSCRIPTION_EXPIRED',
      to: row.business_email,
      toName: row.business_name,
      ...email,
      dedupeKey,
      metadata: {
        subscriptionId: row.id,
        subscriptionNumber: row.subscription_number,
      },
      jobName: 'subscription-expired',
    });

    if (!queued.skippedDuplicate) {
      result.subscriptionsExpiredNotified += 1;
      await notifyAllSuperAdmins(
        {
          type: 'ADMIN_SUBSCRIPTION_EXPIRED',
          ...renderBrandedEmail({
            subject: `Business Subscription Expired: ${row.business_name} (${row.subscription_number})`,
            heading: 'Business Subscription Expired',
            intro: `${row.business_name}'s ${row.plan_name} subscription has expired.`,
            rows: [
              { label: 'Business', value: row.business_name },
              { label: 'Subscription ID', value: row.subscription_number },
              { label: 'Plan', value: row.plan_name },
              { label: 'Expired On', value: formatISTDateTime(row.expiry_at) },
            ],
            tone: 'warning',
          }),
          dedupeKeyPrefix: `admin-sub-expired:${row.id}:${dateKey(row.expiry_at)}`,
          metadata: { subscriptionId: row.id },
        },
        pool,
      );
    } else {
      result.subscriptionsSkipped += 1;
    }
  }

  // -------------------------------------------------------------------------
  // 2. Invoice Payment & Overdue Reminders
  //    Strictly unpaid/issued/partially paid/overdue with balance_due > 0
  // -------------------------------------------------------------------------
  const invWindows: Array<{
    type:
      | 'INVOICE_DUE_3D'
      | 'INVOICE_DUE_TODAY'
      | 'INVOICE_OVERDUE_1D'
      | 'INVOICE_OVERDUE_7D'
      | 'INVOICE_OVERDUE_15D';
    keyPrefix: string;
    subjectFn: (row: InvoiceRow, amount: string) => string;
    heading: string;
    introFn: (row: InvoiceRow) => string;
    tone: 'warning' | 'danger';
    sqlCondition: string;
  }> = [
    {
      type: 'INVOICE_DUE_3D',
      keyPrefix: 'inv-due-3d',
      subjectFn: (r, amt) => `Payment Reminder: Invoice ${r.invoice_number} due in 3 days (${amt})`,
      heading: 'Invoice Due in 3 Days',
      introFn: (r) => `This is a friendly reminder that invoice ${r.invoice_number} is due in 3 days.`,
      tone: 'warning',
      sqlCondition: `(i.due_date AT TIME ZONE '${tz}')::date = ((NOW() AT TIME ZONE '${tz}')::date + 3)`,
    },
    {
      type: 'INVOICE_DUE_TODAY',
      keyPrefix: 'inv-due-today',
      subjectFn: (r, amt) => `Payment Due Today: Invoice ${r.invoice_number} (${amt})`,
      heading: 'Invoice Due Today',
      introFn: (r) => `Your invoice ${r.invoice_number} is due today. Please complete payment to avoid overdue charges.`,
      tone: 'warning',
      sqlCondition: `(i.due_date AT TIME ZONE '${tz}')::date = (NOW() AT TIME ZONE '${tz}')::date`,
    },
    {
      type: 'INVOICE_OVERDUE_1D',
      keyPrefix: 'inv-overdue-1d',
      subjectFn: (r, amt) => `Overdue Notice (1 day): Invoice ${r.invoice_number} (${amt})`,
      heading: 'Invoice Is 1 Day Overdue',
      introFn: (r) => `Invoice ${r.invoice_number} is now 1 day past its due date.`,
      tone: 'danger',
      sqlCondition: `(NOW() AT TIME ZONE '${tz}')::date - (i.due_date AT TIME ZONE '${tz}')::date = 1`,
    },
    {
      type: 'INVOICE_OVERDUE_7D',
      keyPrefix: 'inv-overdue-7d',
      subjectFn: (r, amt) => `Overdue Notice (7 days): Invoice ${r.invoice_number} (${amt})`,
      heading: 'Invoice Is 7 Days Overdue',
      introFn: (r) => `Invoice ${r.invoice_number} is now 7 days overdue. Please settle your balance promptly.`,
      tone: 'danger',
      sqlCondition: `(NOW() AT TIME ZONE '${tz}')::date - (i.due_date AT TIME ZONE '${tz}')::date = 7`,
    },
    {
      type: 'INVOICE_OVERDUE_15D',
      keyPrefix: 'inv-overdue-15d',
      subjectFn: (r, amt) => `Final Overdue Notice (15 days): Invoice ${r.invoice_number} (${amt})`,
      heading: 'Invoice Is 15 Days Overdue',
      introFn: (r) => `Invoice ${r.invoice_number} is now 15 days overdue. Immediate payment is required to avoid service suspension.`,
      tone: 'danger',
      sqlCondition: `(NOW() AT TIME ZONE '${tz}')::date - (i.due_date AT TIME ZONE '${tz}')::date = 15`,
    },
  ];

  for (const win of invWindows) {
    const res = await pool.query<InvoiceRow>(`
      SELECT
        i.id,
        i.invoice_number,
        i.balance_due,
        i.currency,
        i.due_date,
        b.name AS business_name,
        b.email AS business_email
      FROM invoices i
      JOIN businesses b ON b.id = i.business_id
      WHERE i.status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE')
        AND i.balance_due > 0
        AND b.email IS NOT NULL
        AND b.email <> ''
        AND ${win.sqlCondition}
    `);

    result.invoicesScanned += res.rows.length;

    for (const row of res.rows) {
      const amountText = formatMoney(row.balance_due, row.currency);
      const email = renderBrandedEmail({
        subject: win.subjectFn(row, amountText),
        heading: win.heading,
        greeting: `Hello ${row.business_name},`,
        intro: win.introFn(row),
        rows: [
          { label: 'Invoice Number', value: row.invoice_number },
          { label: 'Balance Due', value: amountText },
          { label: 'Due Date', value: formatISTDateTime(row.due_date) },
        ],
        footer: 'If you have already completed payment, please disregard this reminder.',
        tone: win.tone,
      });

      const queued = await notificationService.enqueueEmailNotification({
        type: win.type,
        to: row.business_email,
        toName: row.business_name,
        ...email,
        dedupeKey: `${win.keyPrefix}:${row.id}:${dateKey(row.due_date)}`,
        metadata: {
          invoiceId: row.id,
          invoiceNumber: row.invoice_number,
          balanceDue: Number(row.balance_due),
          currency: row.currency,
        },
        jobName: win.keyPrefix,
      });

      if (queued.skippedDuplicate) {
        result.invoicesSkipped += 1;
      } else {
        result.invoicesQueued += 1;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. Payment Pending >= 30 Minutes
  // -------------------------------------------------------------------------
  const pendingPayRes = await pool.query<PendingPaymentRow>(`
    SELECT
      p.id,
      p.transaction_id,
      p.plan_name,
      p.amount,
      p.currency,
      p.created_at,
      b.name AS business_name,
      b.email AS business_email
    FROM payments p
    JOIN businesses b ON b.id = p.business_id
    WHERE p.status = 'PENDING'
      AND p.created_at <= NOW() - INTERVAL '30 minutes'
      AND b.email IS NOT NULL
      AND b.email <> ''
  `);

  for (const row of pendingPayRes.rows) {
    const email = renderBrandedEmail({
      subject: `Payment Still Pending: ${row.transaction_id}`,
      heading: 'Payment Pending Confirmation',
      greeting: `Hello ${row.business_name},`,
      intro: 'Your recent payment has been pending for over 30 minutes. Please complete the payment or contact support if the amount was debited.',
      rows: [
        { label: 'Transaction ID', value: row.transaction_id },
        { label: 'Plan', value: row.plan_name },
        { label: 'Amount', value: formatMoney(row.amount, row.currency) },
        { label: 'Initiated At', value: formatISTDateTime(row.created_at) },
      ],
      tone: 'warning',
    });

    const queued = await notificationService.enqueueEmailNotification({
      type: 'PAYMENT_PENDING_30M',
      to: row.business_email,
      toName: row.business_name,
      ...email,
      dedupeKey: `pay-pending-30m:${row.id}`,
      metadata: { paymentId: row.id, transactionId: row.transaction_id },
      jobName: 'payment-pending-30m',
    });

    if (queued.skippedDuplicate) {
      result.pendingPaymentsSkipped += 1;
    } else {
      result.pendingPaymentsQueued += 1;
    }
  }

  // Last, so the "expired" notices above are queued while the status is still ACTIVE.
  await expireEndedSubscriptions(pool);

  logger.info(result, 'Completed scheduled notification scan');
  return result;
}

/**
 * Daily Business Summary — scheduled every day at 9:00 AM Asia/Kolkata.
 */
export async function sendDailyBusinessSummary(
  pool: Pool | null = postgresPool,
): Promise<void> {
  if (!pool) return;
  const tz = getSafeTimezone();
  const todayKey = formatISTDateKey();

  const [bizRes, subRes, payRes, invRes] = await Promise.all([
    pool.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM businesses WHERE (created_at AT TIME ZONE '${tz}')::date = ((NOW() AT TIME ZONE '${tz}')::date - 1)`,
    ),
    pool.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM subscriptions WHERE (created_at AT TIME ZONE '${tz}')::date = ((NOW() AT TIME ZONE '${tz}')::date - 1)`,
    ),
    pool.query<{ success_cnt: number; failed_cnt: number; revenue: string }>(
      `
      SELECT
        COUNT(*) FILTER (WHERE status = 'SUCCESS')::int AS success_cnt,
        COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed_cnt,
        COALESCE(SUM(amount - COALESCE(refunded_amount, 0)) FILTER (WHERE status = 'SUCCESS'), 0)::text AS revenue
      FROM payments
      WHERE (created_at AT TIME ZONE '${tz}')::date = ((NOW() AT TIME ZONE '${tz}')::date - 1)
      `,
    ),
    pool.query<{ overdue_cnt: number }>(
      `SELECT COUNT(*)::int AS overdue_cnt FROM invoices WHERE status = 'OVERDUE' OR (status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID') AND due_date < NOW())`,
    ),
  ]);

  const email = renderBrandedEmail({
    subject: `Daily Business Summary (${todayKey} — IST)`,
    heading: 'Daily Business Summary',
    intro: `Here is your daily ${env.APP_NAME} summary for yesterday (${tz}).`,
    rows: [
      { label: 'New Businesses', value: String(bizRes.rows[0]?.cnt ?? 0) },
      { label: 'New Subscriptions', value: String(subRes.rows[0]?.cnt ?? 0) },
      { label: 'Successful Payments', value: String(payRes.rows[0]?.success_cnt ?? 0) },
      { label: 'Failed Payments', value: String(payRes.rows[0]?.failed_cnt ?? 0) },
      { label: 'Daily Revenue', value: formatMoney(payRes.rows[0]?.revenue ?? 0, 'INR') },
      { label: 'Currently Overdue Invoices', value: String(invRes.rows[0]?.overdue_cnt ?? 0) },
    ],
    tone: 'brand',
  });

  await notifyAllSuperAdmins(
    {
      type: 'ADMIN_DAILY_SUMMARY',
      ...email,
      dedupeKeyPrefix: `admin-daily-summary:${todayKey}`,
      metadata: { dateKey: todayKey, timezone: tz },
    },
    pool,
  );
}

/**
 * Weekly Revenue Summary — scheduled every Monday at 9:00 AM Asia/Kolkata.
 */
export async function sendWeeklyRevenueSummary(
  pool: Pool | null = postgresPool,
): Promise<void> {
  if (!pool) return;
  const tz = getSafeTimezone();
  const todayKey = formatISTDateKey();

  const [bizRes, subRes, payRes, refRes] = await Promise.all([
    pool.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM businesses WHERE created_at >= NOW() - INTERVAL '7 days'`,
    ),
    pool.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM subscriptions WHERE created_at >= NOW() - INTERVAL '7 days'`,
    ),
    pool.query<{ success_cnt: number; failed_cnt: number; revenue: string }>(
      `
      SELECT
        COUNT(*) FILTER (WHERE status = 'SUCCESS')::int AS success_cnt,
        COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed_cnt,
        COALESCE(SUM(amount) FILTER (WHERE status IN ('SUCCESS', 'REFUNDED')), 0)::text AS revenue
      FROM payments
      WHERE created_at >= NOW() - INTERVAL '7 days'
      `,
    ),
    pool.query<{ refunded: string }>(
      `
      SELECT COALESCE(SUM(requested_amount), 0)::text AS refunded
      FROM refunds
      WHERE status = 'COMPLETED'
        AND completed_at >= NOW() - INTERVAL '7 days'
      `,
    ),
  ]);

  const gross = Number(payRes.rows[0]?.revenue ?? 0);
  const refunded = Number(refRes.rows[0]?.refunded ?? 0);
  const net = Math.max(0, gross - refunded);

  const email = renderBrandedEmail({
    subject: `Weekly Revenue Summary (${todayKey} — IST)`,
    heading: 'Weekly Revenue Summary',
    intro: `Here is your 7-day ${env.APP_NAME} revenue and growth summary (${tz}).`,
    rows: [
      { label: 'Gross Revenue (7d)', value: formatMoney(gross, 'INR') },
      { label: 'Refunds Completed (7d)', value: formatMoney(refunded, 'INR') },
      { label: 'Net Revenue (7d)', value: formatMoney(net, 'INR') },
      { label: 'New Businesses (7d)', value: String(bizRes.rows[0]?.cnt ?? 0) },
      { label: 'New Subscriptions (7d)', value: String(subRes.rows[0]?.cnt ?? 0) },
      { label: 'Successful / Failed Payments', value: `${payRes.rows[0]?.success_cnt ?? 0} / ${payRes.rows[0]?.failed_cnt ?? 0}` },
    ],
    tone: 'success',
  });

  await notifyAllSuperAdmins(
    {
      type: 'ADMIN_WEEKLY_REVENUE_SUMMARY',
      ...email,
      dedupeKeyPrefix: `admin-weekly-revenue:${todayKey}`,
      metadata: { weekKey: todayKey, timezone: tz, gross, refunded, net },
    },
    pool,
  );
}

/**
 * Verifies a delayed subscription expiry reminder is still relevant right
 * before the worker sends it (never sends after renewal, cancellation, or expiry).
 */
export async function isSubscriptionReminderStillValid(
  subscriptionId: string,
  expectedEndDate: string,
  pool: Pool | null = postgresPool,
): Promise<boolean> {
  if (!pool) return true;
  const res = await pool.query<{ status: string; end_date: Date | string | null }>(
    `SELECT status,
            CASE WHEN status = 'TRIAL' AND trial_end_date IS NOT NULL
                 THEN trial_end_date ELSE end_date END AS end_date
     FROM subscriptions WHERE id = $1 LIMIT 1`,
    [subscriptionId],
  );
  if (res.rows.length === 0) return false;

  const row = res.rows[0];
  if (row.status !== 'ACTIVE' && row.status !== 'TRIAL') {
    return false;
  }
  if (!row.end_date) return false;

  const actualKey = dateKey(row.end_date);
  const expectedKey = dateKey(expectedEndDate);
  return actualKey === expectedKey;
}

/** Same last-moment check for delayed invoice reminders. */
export async function isInvoiceReminderStillValid(
  invoiceId: string,
  expectedDueDate: string,
  pool: Pool | null = postgresPool,
): Promise<boolean> {
  if (!pool) return true;
  const res = await pool.query<{ status: string; balance_due: string; due_date: Date | string }>(
    `SELECT status, balance_due, due_date FROM invoices WHERE id = $1 LIMIT 1`,
    [invoiceId],
  );
  const row = res.rows[0];
  return Boolean(
    row &&
      ['ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE'].includes(row.status) &&
      Number(row.balance_due) > 0 &&
      dateKey(row.due_date) === expectedDueDate,
  );
}
