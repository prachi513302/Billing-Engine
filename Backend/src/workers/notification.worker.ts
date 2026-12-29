import { Job, Worker } from 'bullmq';
import { createBullMQConnection } from '../config/bullmq-redis';
import { disconnectDatabase, initializeDatabase, postgresPool } from '../config/database';
import { env } from '../config/env';
import { logger } from '../config/logger';
import {
  NOTIFICATION_QUEUE_NAME,
  getNotificationQueue,
} from '../config/queues/notification.queue';
import {
  notifyAdminDeliveryFailure,
  notifyInvoiceSentConfirmation,
} from '../modules/notifications/notification-events.service';
import {
  NotificationRepository,
  createNotificationRepository,
} from '../modules/notifications/notification.repository';
import type { EmailNotificationJobData } from '../modules/notifications/notification.types';
import {
  isInvoiceReminderStillValid,
  isSubscriptionReminderStillValid,
  runAllScheduledNotificationScans,
  sendDailyBusinessSummary,
  sendWeeklyRevenueSummary,
} from '../modules/notifications/scheduled-notifications.service';
import {
  EmailDeliveryInfo,
  SendEmailInput,
  buildNotificationEmailHtml,
  closeEmailTransporter,
  sendEmail,
} from '../services/email.service';

export interface NotificationWorkerDeps {
  repository?: NotificationRepository;
  emailSender?: (input: SendEmailInput) => Promise<EmailDeliveryInfo>;
  reminderStatusUpdater?: (reminderId: string, status: 'SENT' | 'FAILED') => Promise<void>;
  onDeliveryFailure?: (params: {
    notificationId: string;
    type: string;
    recipientEmail: string;
    subject: string;
    error: string;
  }) => Promise<void>;
  onInvoiceSent?: (params: {
    invoiceId: string;
    invoiceNumber: string;
    recipientEmail: string;
    recipientName?: string | null;
  }) => Promise<void>;
  checkSubscriptionValid?: (subscriptionId: string, expectedEndDate: string) => Promise<boolean>;
  checkInvoiceValid?: (invoiceId: string, expectedDueDate: string) => Promise<boolean>;
}

async function defaultReminderStatusUpdater(
  reminderId: string,
  status: 'SENT' | 'FAILED',
): Promise<void> {
  if (!postgresPool) return;
  await postgresPool.query(
    `UPDATE invoice_reminders SET delivery_status = $2 WHERE id = $1`,
    [reminderId, status],
  );
}

export function buildEmailFromJobData(data: EmailNotificationJobData): SendEmailInput {
  const to = (data.to ?? data.email ?? '').trim();
  if (!to) {
    throw new Error('Notification job is missing recipient email ("to" or "email").');
  }

  const subject = data.subject?.trim() || `${env.APP_NAME} Notification`;
  const text = data.text ?? data.message;
  const html =
    data.html ??
    buildNotificationEmailHtml({
      title: subject,
      bodyText: text ?? 'You have a new notification from BillSphere.',
      greeting: data.toName ? `Hi ${data.toName},` : 'Hello,',
    });

  const attachments = data.attachments?.length
    ? data.attachments.map((att) => ({
        filename: att.filename,
        content: Buffer.from(att.contentBase64, 'base64'),
        ...(att.contentType ? { contentType: att.contentType } : {}),
      }))
    : undefined;

  return {
    to,
    toName: data.toName ?? null,
    subject,
    html,
    ...(text ? { text } : {}),
    ...(attachments ? { attachments } : {}),
  };
}

/**
 * Processes a single BullMQ email notification job and persists delivery
 * status transitions (PENDING → SENT / FAILED) in PostgreSQL.
 * Also emits INVOICE_SENT on successful invoice email delivery and alerts
 * Super Admins when any notification permanently fails after final retry.
 */
export async function processNotificationJob(
  job: Pick<Job<EmailNotificationJobData>, 'id' | 'name' | 'data' | 'attemptsMade' | 'opts'>,
  deps: NotificationWorkerDeps = {},
): Promise<EmailDeliveryInfo> {
  const repository = deps.repository ?? createNotificationRepository(postgresPool);
  const emailSender = deps.emailSender ?? sendEmail;
  const reminderStatusUpdater = deps.reminderStatusUpdater ?? defaultReminderStatusUpdater;
  const onDeliveryFailure = deps.onDeliveryFailure ?? notifyAdminDeliveryFailure;
  const onInvoiceSent = deps.onInvoiceSent ?? notifyInvoiceSentConfirmation;
  const checkSubscriptionValid = deps.checkSubscriptionValid ?? isSubscriptionReminderStillValid;

  const attemptNumber = (job.attemptsMade ?? 0) + 1;
  const maxAttempts = job.opts?.attempts ?? 1;
  const isFinalAttempt = attemptNumber >= maxAttempts;

  let notificationId = job.data.notificationId;
  const notificationType = job.data.type ?? job.name.toUpperCase().replace(/-/g, '_');

  // A retried or redelivered job must not send an email that already went out.
  if (notificationId && (await repository.findById(notificationId))?.status === 'SENT') {
    logger.info({ jobId: job.id, notificationId }, 'Skipping job: email already sent');
    return { provider: 'brevo-smtp' };
  }

  // Skip invoice reminders if the invoice was paid, cancelled or re-dated meanwhile
  if (job.data.invoiceId && job.data.expectedDueDate) {
    const checkInvoiceValid = deps.checkInvoiceValid ?? isInvoiceReminderStillValid;
    if (!(await checkInvoiceValid(job.data.invoiceId, job.data.expectedDueDate))) {
      if (notificationId) {
        await repository.markFailed(notificationId, {
          error: 'Skipped: invoice was paid, cancelled, or re-dated before reminder time.',
          attempts: 0,
        });
        await repository.releaseDedupeKey?.(notificationId);
      }
      return { provider: 'brevo-smtp' };
    }
  }

  // Rule 7: Skip stale delayed subscription reminders after renewal, cancellation, or expiry
  if (
    job.data.subscriptionId &&
    job.data.expectedEndDate &&
    (notificationType === 'SUBSCRIPTION_EXPIRY_7D' ||
      notificationType === 'SUBSCRIPTION_EXPIRY_3D' ||
      notificationType === 'SUBSCRIPTION_EXPIRY_1D')
  ) {
    const stillValid = await checkSubscriptionValid(
      job.data.subscriptionId,
      job.data.expectedEndDate,
    );
    if (!stillValid) {
      logger.info(
        {
          jobId: job.id,
          notificationId,
          subscriptionId: job.data.subscriptionId,
          expectedEndDate: job.data.expectedEndDate,
          type: notificationType,
        },
        'Skipping stale subscription expiry reminder (renewed, cancelled, or expired)',
      );
      if (notificationId) {
        await repository.markFailed(notificationId, {
          error: 'Skipped: subscription was renewed, cancelled, or expired before reminder time.',
          attempts: 0,
        });
        await repository.releaseDedupeKey?.(notificationId);
      }
      return { provider: 'brevo-smtp' };
    }
  }

  const emailInput = buildEmailFromJobData(job.data);

  if (!notificationId) {
    const created = await repository.create({
      type: notificationType,
      channel: 'EMAIL',
      recipientEmail: emailInput.to,
      recipientName: emailInput.toName,
      subject: emailInput.subject,
      payload: { source: 'bullmq-worker', jobName: job.name },
      status: 'PENDING',
      bullmqJobId: job.id ? String(job.id) : null,
    });
    notificationId = created.id;
  }

  logger.info(
    {
      jobId: job.id,
      jobName: job.name,
      notificationId,
      type: notificationType,
      recipientDomain: emailInput.to.split('@')[1] ?? 'unknown',
      attemptNumber,
      maxAttempts,
    },
    'Processing email notification job',
  );

  await repository.recordAttempt(notificationId, attemptNumber);

  try {
    const delivery = await emailSender(emailInput);

    await repository.markSent(notificationId, {
      provider: delivery.provider,
      messageId: delivery.messageId,
      attempts: attemptNumber,
    });

    if (job.data.reminderId) {
      await reminderStatusUpdater(job.data.reminderId, 'SENT').catch((syncErr) => {
        logger.warn(
          {
            reminderId: job.data.reminderId,
            error: syncErr instanceof Error ? syncErr.message : String(syncErr),
          },
          'Failed to sync SENT status to invoice_reminders',
        );
      });
    }

    // Worker event: emit INVOICE_SENT after successful invoice email delivery
    if (
      notificationType === 'INVOICE_EMAIL' &&
      job.data.invoiceId &&
      job.data.invoiceNumber
    ) {
      await onInvoiceSent({
        invoiceId: job.data.invoiceId,
        invoiceNumber: job.data.invoiceNumber,
        recipientEmail: emailInput.to,
        recipientName: emailInput.toName,
      }).catch((err) => {
        logger.warn(
          { error: err instanceof Error ? err.message : String(err) },
          'Failed to record INVOICE_SENT confirmation',
        );
      });
    }

    logger.info(
      {
        jobId: job.id,
        notificationId,
        provider: delivery.provider,
        messageId: delivery.messageId,
        attemptNumber,
      },
      'Notification email delivered and marked SENT',
    );

    return delivery;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);

    if (isFinalAttempt) {
      await repository.markFailed(notificationId, {
        error: errorMessage,
        attempts: attemptNumber,
      });

      if (job.data.reminderId) {
        await reminderStatusUpdater(job.data.reminderId, 'FAILED').catch((syncErr) => {
          logger.warn(
            {
              reminderId: job.data.reminderId,
              error: syncErr instanceof Error ? syncErr.message : String(syncErr),
            },
            'Failed to sync FAILED status to invoice_reminders',
          );
        });
      }

      // Super Admin alert on final delivery failure (guarded against self-recursion)
      if (notificationType !== 'ADMIN_NOTIFICATION_DELIVERY_FAILURE') {
        await onDeliveryFailure({
          notificationId,
          type: notificationType,
          recipientEmail: emailInput.to,
          subject: emailInput.subject,
          error: errorMessage,
        }).catch((alertErr) => {
          logger.warn(
            { error: alertErr instanceof Error ? alertErr.message : String(alertErr) },
            'Failed to dispatch admin delivery failure alert',
          );
        });
      }

      logger.error(
        {
          jobId: job.id,
          notificationId,
          attemptNumber,
          maxAttempts,
          error: errorMessage,
        },
        'Notification email permanently marked FAILED after max retries',
      );
    } else {
      await repository.recordAttempt(notificationId, attemptNumber, errorMessage);
      logger.warn(
        {
          jobId: job.id,
          notificationId,
          attemptNumber,
          maxAttempts,
          error: errorMessage,
        },
        'Notification email attempt failed; BullMQ will retry',
      );
    }

    throw err;
  }
}

export const EXPIRY_SCAN_JOB_NAME = 'expiry-notification-scan';
export const DAILY_SUMMARY_JOB_NAME = 'admin-daily-summary';
export const WEEKLY_SUMMARY_JOB_NAME = 'admin-weekly-revenue-summary';

export const EXPIRY_SCHEDULER_ID = 'daily-expiry-notification-scheduler';
export const DAILY_SUMMARY_SCHEDULER_ID = 'admin-daily-summary-scheduler';
export const WEEKLY_SUMMARY_SCHEDULER_ID = 'admin-weekly-revenue-summary-scheduler';

export interface StartNotificationWorkerOptions {
  skipInitDb?: boolean;
  manageProcessSignals?: boolean;
}

export async function registerNotificationSchedulers(): Promise<void> {
  const queue = getNotificationQueue();
  const tz = env.NOTIFICATION_TIMEZONE;
  const intervalMs = env.EXPIRY_CHECK_INTERVAL_MINUTES * 60 * 1000;

  // 1. Recurring scan for subscription reminders (7d/3d/1d/expired), invoice reminders (3d/due/1d/7d/15d), and pending payments (30m)
  await queue.upsertJobScheduler(
    EXPIRY_SCHEDULER_ID,
    { every: intervalMs },
    { name: EXPIRY_SCAN_JOB_NAME, data: { type: 'SCHEDULED_SCAN' } },
  );

  // 2. Daily Business Summary — Every day at 9:00 AM Asia/Kolkata
  await queue.upsertJobScheduler(
    DAILY_SUMMARY_SCHEDULER_ID,
    { pattern: '0 9 * * *', tz },
    { name: DAILY_SUMMARY_JOB_NAME, data: { type: 'ADMIN_DAILY_SUMMARY' } },
  );

  // 3. Weekly Revenue Summary — Every Monday at 9:00 AM Asia/Kolkata
  await queue.upsertJobScheduler(
    WEEKLY_SUMMARY_SCHEDULER_ID,
    { pattern: '0 9 * * 1', tz },
    { name: WEEKLY_SUMMARY_JOB_NAME, data: { type: 'ADMIN_WEEKLY_REVENUE_SUMMARY' } },
  );

  logger.info(
    {
      intervalMinutes: env.EXPIRY_CHECK_INTERVAL_MINUTES,
      timezone: tz,
      dailySummaryCron: '0 9 * * *',
      weeklySummaryCron: '0 9 * * 1',
    },
    'Registered BullMQ notification schedulers (Asia/Kolkata)',
  );
}

export async function startNotificationWorker(
  options: StartNotificationWorkerOptions = {},
): Promise<{ worker: Worker<EmailNotificationJobData>; close: () => Promise<void> }> {
  if (!options.skipInitDb) {
    await initializeDatabase();
  }

  await registerNotificationSchedulers();

  // Run one scan immediately on startup so due reminders are picked up without waiting
  void runAllScheduledNotificationScans().catch((err) => {
    logger.error(
      { error: err instanceof Error ? err.message : String(err) },
      'Initial startup scheduled notification scan failed',
    );
  });

  const connection = createBullMQConnection();
  const worker = new Worker<EmailNotificationJobData>(
    NOTIFICATION_QUEUE_NAME,
    async (job) => {
      if (job.name === EXPIRY_SCAN_JOB_NAME) {
        await runAllScheduledNotificationScans();
        return { provider: 'brevo-smtp' as const };
      }
      if (job.name === DAILY_SUMMARY_JOB_NAME) {
        await sendDailyBusinessSummary();
        return { provider: 'brevo-smtp' as const };
      }
      if (job.name === WEEKLY_SUMMARY_JOB_NAME) {
        await sendWeeklyRevenueSummary();
        return { provider: 'brevo-smtp' as const };
      }
      return processNotificationJob(job);
    },
    {
      connection,
      concurrency: 5,
    },
  );

  worker.on('ready', () => {
    logger.info({ queue: NOTIFICATION_QUEUE_NAME }, 'Notification worker is ready and listening');
  });

  worker.on('completed', (job) => {
    logger.info({ jobId: job.id, jobName: job.name }, 'Notification job completed');
  });

  worker.on('failed', (job, error) => {
    logger.error(
      {
        jobId: job?.id,
        jobName: job?.name,
        attemptsMade: job?.attemptsMade,
        error: error.message,
      },
      'Notification job failed',
    );
  });

  worker.on('error', (error) => {
    logger.error({ error: error.message }, 'Notification worker error');
  });

  const close = async () => {
    await worker.close();
    await connection.quit().catch(() => connection.disconnect());
  };

  if (options.manageProcessSignals !== false) {
    const shutdown = async (signal: string) => {
      logger.info({ signal }, 'Shutting down notification worker');
      await close();
      await closeEmailTransporter();
      await disconnectDatabase();
      process.exit(0);
    };

    process.once('SIGINT', () => void shutdown('SIGINT'));
    process.once('SIGTERM', () => void shutdown('SIGTERM'));
  }

  return { worker, close };
}

// Start worker only when executed directly (not when imported by unit tests)
const isMainModule =
  typeof require !== 'undefined' &&
  typeof module !== 'undefined' &&
  require.main === module;

if (isMainModule) {
  void startNotificationWorker().catch((err) => {
    logger.error(
      { error: err instanceof Error ? err.message : String(err) },
      'Failed to start notification worker',
    );
    process.exit(1);
  });
}
