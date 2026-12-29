/**
 * Keeps delayed BullMQ reminder jobs in step with the database.
 *
 * For one subscription or invoice it works out which reminders should exist,
 * cancels scheduled ones that no longer match (date, status or amount changed)
 * and schedules missing ones. Safe to run repeatedly: each reminder has a unique
 * dedupe key, shared with the periodic scanner.
 */
import type { Pool } from 'pg';
import { postgresPool } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { getNotificationQueue } from '../../config/queues/notification.queue';
import {
  formatISTDateKey,
  formatISTDateTime,
  formatMoney,
  renderBrandedEmail,
  type RenderedEmail,
} from './notification-templates';
import { NotificationService, defaultNotificationService } from './notification.service';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Local hour at which date-based invoice reminders are sent. */
const INVOICE_SEND_HOUR = 9;
const OPEN_INVOICE_STATUSES = ['ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE'];

export interface ReminderQueueLike {
  getJob(jobId: string): Promise<{ remove(): Promise<unknown> } | null | undefined>;
}

export interface ReminderDeps {
  pool?: Pool | null;
  notificationService?: NotificationService;
  getQueue?: () => ReminderQueueLike;
  nowMs?: number;
  enabled?: boolean;
}

interface DesiredReminder {
  key: string;
  type: string;
  jobName: string;
  to: string;
  toName: string;
  fireAtMs: number;
  /** Changes when the email content or timing would change. */
  fingerprint: string;
  email: () => RenderedEmail;
  metadata: Record<string, unknown>;
  guard: { subscriptionId?: string; expectedEndDate?: string; invoiceId?: string; expectedDueDate?: string };
}

interface ScheduledRow {
  id: string;
  dedupe_key: string;
  bullmq_job_id: string | null;
  scheduled_for: string;
  fingerprint: string | null;
}

/** Epoch ms of `hour`:00 in the notification timezone on the given YYYY-MM-DD day. */
export function zonedTimeMs(dayKey: string, hour: number, timeZone = env.NOTIFICATION_TIMEZONE): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, hour);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(new Date(guess))
      .map((p) => [p.type, Number(p.value)]),
  ) as Record<string, number>;
  const shown = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return guess - (shown - guess);
}

async function applyReminders(
  keyPatterns: string[],
  desired: DesiredReminder[],
  deps: ReminderDeps,
  pool: Pool,
): Promise<void> {
  const notificationService = deps.notificationService ?? defaultNotificationService;
  const queue = (deps.getQueue ?? (() => getNotificationQueue() as unknown as ReminderQueueLike))();
  const nowMs = deps.nowMs ?? Date.now();
  const wanted = new Map(desired.map((r) => [r.key, r]));

  const existing = await pool.query<ScheduledRow>(
    `
    SELECT id, dedupe_key, bullmq_job_id,
           payload->>'scheduledFor' AS scheduled_for,
           payload->>'fingerprint' AS fingerprint
    FROM notifications
    WHERE status = 'PENDING'
      AND channel = 'EMAIL'
      AND payload->>'scheduledFor' IS NOT NULL
      AND dedupe_key LIKE ANY($1::text[])
    `,
    [keyPatterns],
  );

  for (const row of existing.rows) {
    const match = wanted.get(row.dedupe_key);
    const unchanged = match !== undefined && match.fingerprint === row.fingerprint;
    const job = row.bullmq_job_id ? await queue.getJob(row.bullmq_job_id) : null;
    // A future reminder whose job vanished (e.g. Redis was flushed) is scheduled again.
    const lost = !job && new Date(row.scheduled_for).getTime() > nowMs;
    if (unchanged && !lost) continue;

    if (job) {
      try {
        await job.remove();
      } catch {
        continue; // Already being processed; the worker re-checks before sending.
      }
    }
    // Never sent, so delete it to free the dedupe key.
    await pool.query(`DELETE FROM notifications WHERE id = $1 AND status = 'PENDING'`, [row.id]);
    logger.info({ dedupeKey: row.dedupe_key }, 'Cancelled scheduled reminder');
  }

  for (const reminder of desired) {
    // Reminders already due are sent by the periodic scanner.
    if (reminder.fireAtMs <= nowMs) continue;
    await notificationService.enqueueEmailNotification({
      type: reminder.type,
      to: reminder.to,
      toName: reminder.toName,
      ...reminder.email(),
      dedupeKey: reminder.key,
      delayMs: reminder.fireAtMs - nowMs,
      jobName: reminder.jobName,
      ...reminder.guard,
      metadata: {
        ...reminder.metadata,
        scheduledFor: new Date(reminder.fireAtMs).toISOString(),
        fingerprint: reminder.fingerprint,
      },
    });
  }
}

/** Never throws: scheduling problems must not fail the business operation. */
async function runSafely(
  label: string,
  id: string,
  deps: ReminderDeps,
  work: (pool: Pool) => Promise<void>,
): Promise<void> {
  const pool = deps.pool !== undefined ? deps.pool : postgresPool;
  if (!pool || !(deps.enabled ?? env.ENABLE_REDIS)) return;
  try {
    await work(pool);
  } catch (err) {
    logger.warn(
      { [label]: id, error: err instanceof Error ? err.message : String(err) },
      'Failed to sync scheduled reminders (the next periodic scan will retry)',
    );
  }
}

export function syncSubscriptionReminders(
  subscriptionId: string,
  deps: ReminderDeps = {},
): Promise<void> {
  return runSafely('subscriptionId', subscriptionId, deps, async (pool) => {
    const res = await pool.query(
      `
      SELECT s.id, s.subscription_number, s.status, s.amount, s.currency, s.auto_renew,
             CASE WHEN s.status = 'TRIAL' AND s.trial_end_date IS NOT NULL
                  THEN s.trial_end_date ELSE s.end_date END AS expiry_at,
             b.name AS business_name, b.email AS business_email,
             COALESCE(p.display_name, p.name) AS plan_name
      FROM subscriptions s
      JOIN businesses b ON b.id = s.business_id
      JOIN plans p ON p.id = s.plan_id
      WHERE s.id = $1
      `,
      [subscriptionId],
    );

    const row = res.rows[0];
    const desired: DesiredReminder[] = [];

    if (row && ['ACTIVE', 'TRIAL'].includes(row.status) && row.expiry_at && row.business_email) {
      const expiry = new Date(row.expiry_at);
      const label = row.status === 'TRIAL' ? 'trial' : 'subscription';

      for (const days of [7, 3, 1]) {
        const unit = days === 1 ? 'day' : 'days';
        desired.push({
          key: `sub-exp-${days}d:${row.id}:${formatISTDateKey(expiry)}`,
          type: `SUBSCRIPTION_EXPIRY_${days}D`,
          jobName: `sub-exp-${days}d`,
          to: row.business_email,
          toName: row.business_name,
          fireAtMs: expiry.getTime() - days * DAY_MS,
          fingerprint: [
            expiry.toISOString(),
            row.status,
            row.amount,
            row.plan_name,
            row.auto_renew,
            row.business_email,
          ].join('|'),
          email: () =>
            renderBrandedEmail({
              subject: `Reminder: Your ${row.plan_name} ${label} expires in ${days} ${unit} (${row.subscription_number})`,
              heading: `Your ${label} expires in ${days} ${unit}`,
              greeting: `Hello ${row.business_name},`,
              intro: `This is an automatic reminder that your ${row.plan_name} ${label} will expire in ${days} ${unit}.`,
              rows: [
                { label: 'Subscription ID', value: row.subscription_number },
                { label: 'Plan', value: row.plan_name },
                { label: 'Amount', value: formatMoney(row.amount, row.currency) },
                { label: 'Expires On', value: formatISTDateTime(expiry) },
              ],
              footer: row.auto_renew
                ? 'Auto-renew is enabled, so your subscription will renew automatically unless cancelled.'
                : 'Please renew before expiry to avoid service interruption.',
              tone: days === 1 ? 'danger' : 'warning',
            }),
          metadata: {
            subscriptionId: row.id,
            subscriptionNumber: row.subscription_number,
            daysRemaining: days,
          },
          guard: { subscriptionId: row.id, expectedEndDate: expiry.toISOString() },
        });
      }
    }

    await applyReminders([`sub-exp-%:${subscriptionId}:%`], desired, deps, pool);
  });
}

const INVOICE_REMINDERS = [
  { offset: -3, type: 'INVOICE_DUE_3D', prefix: 'inv-due-3d', heading: 'Invoice Due in 3 Days', phrase: 'is due in 3 days' },
  { offset: 0, type: 'INVOICE_DUE_TODAY', prefix: 'inv-due-today', heading: 'Invoice Due Today', phrase: 'is due today' },
  { offset: 1, type: 'INVOICE_OVERDUE_1D', prefix: 'inv-overdue-1d', heading: 'Invoice Is 1 Day Overdue', phrase: 'is now 1 day past its due date' },
  { offset: 7, type: 'INVOICE_OVERDUE_7D', prefix: 'inv-overdue-7d', heading: 'Invoice Is 7 Days Overdue', phrase: 'is now 7 days overdue' },
  { offset: 15, type: 'INVOICE_OVERDUE_15D', prefix: 'inv-overdue-15d', heading: 'Invoice Is 15 Days Overdue', phrase: 'is now 15 days overdue' },
];

export function syncInvoiceReminders(invoiceId: string, deps: ReminderDeps = {}): Promise<void> {
  return runSafely('invoiceId', invoiceId, deps, async (pool) => {
    const res = await pool.query(
      `
      SELECT i.id, i.invoice_number, i.status, i.balance_due, i.currency, i.due_date,
             b.name AS business_name, b.email AS business_email
      FROM invoices i
      JOIN businesses b ON b.id = i.business_id
      WHERE i.id = $1
      `,
      [invoiceId],
    );

    const row = res.rows[0];
    const desired: DesiredReminder[] = [];

    if (
      row &&
      OPEN_INVOICE_STATUSES.includes(row.status) &&
      Number(row.balance_due) > 0 &&
      row.due_date &&
      row.business_email
    ) {
      const due = new Date(row.due_date);
      const dueKey = formatISTDateKey(due);
      const amount = formatMoney(row.balance_due, row.currency);

      for (const rule of INVOICE_REMINDERS) {
        desired.push({
          key: `${rule.prefix}:${row.id}:${dueKey}`,
          type: rule.type,
          jobName: rule.prefix,
          to: row.business_email,
          toName: row.business_name,
          fireAtMs: zonedTimeMs(dueKey, INVOICE_SEND_HOUR) + rule.offset * DAY_MS,
          fingerprint: [dueKey, row.balance_due, row.business_email].join('|'),
          email: () =>
            renderBrandedEmail({
              subject: `${rule.heading}: ${row.invoice_number} (${amount})`,
              heading: rule.heading,
              greeting: `Hello ${row.business_name},`,
              intro: `Invoice ${row.invoice_number} ${rule.phrase}.`,
              rows: [
                { label: 'Invoice Number', value: row.invoice_number },
                { label: 'Balance Due', value: amount },
                { label: 'Due Date', value: formatISTDateTime(due) },
              ],
              footer: 'If you have already completed payment, please disregard this reminder.',
              tone: rule.offset > 0 ? 'danger' : 'warning',
            }),
          metadata: { invoiceId: row.id, invoiceNumber: row.invoice_number },
          guard: { invoiceId: row.id, expectedDueDate: dueKey },
        });
      }
    }

    await applyReminders([`inv-due-%:${invoiceId}:%`, `inv-overdue-%:${invoiceId}:%`], desired, deps, pool);
  });
}

/**
 * Safety net run by the periodic scan: covers changes made by any code path,
 * existing records, and jobs lost from Redis.
 */
export async function reconcileReminders(deps: ReminderDeps = {}): Promise<void> {
  const pool = deps.pool !== undefined ? deps.pool : postgresPool;
  if (!pool || !(deps.enabled ?? env.ENABLE_REDIS)) return;

  // Records with a live date, plus any record that still has a scheduled reminder.
  const scheduledIds = (pattern: string) => `
    SELECT split_part(dedupe_key, ':', 2) FROM notifications
    WHERE status = 'PENDING' AND payload->>'scheduledFor' IS NOT NULL AND dedupe_key LIKE '${pattern}'
  `;

  const subs = await pool.query<{ id: string }>(`
    SELECT id::text AS id FROM subscriptions
    WHERE status IN ('ACTIVE', 'TRIAL')
      AND GREATEST(end_date, trial_end_date) > NOW()
    UNION ${scheduledIds('sub-exp-%')}
  `);
  const invoices = await pool.query<{ id: string }>(`
    SELECT id::text AS id FROM invoices
    WHERE status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE')
      AND balance_due > 0
      AND due_date > NOW() - INTERVAL '16 days'
    UNION ${scheduledIds('inv-%')}
  `);

  for (const { id } of subs.rows) await syncSubscriptionReminders(id, deps);
  for (const { id } of invoices.rows) await syncInvoiceReminders(id, deps);
}
