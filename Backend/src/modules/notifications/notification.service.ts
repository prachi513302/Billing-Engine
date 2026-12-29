import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { getNotificationQueue } from '../../config/queues/notification.queue';
import {
  NotificationRepository,
  defaultNotificationRepository,
} from './notification.repository';
import type {
  EmailNotificationJobData,
  EnqueueEmailNotificationInput,
  EnqueueEmailNotificationResult,
} from './notification.types';

export interface NotificationQueueLike {
  add(
    name: string,
    data: EmailNotificationJobData,
    opts?: { delay?: number; jobId?: string },
  ): Promise<{ id?: string | number | null }>;
}

export function createNotificationService(
  repository: NotificationRepository = defaultNotificationRepository,
  getQueue: () => NotificationQueueLike = () => getNotificationQueue(),
) {
  async function enqueueEmailNotification(
    input: EnqueueEmailNotificationInput,
  ): Promise<EnqueueEmailNotificationResult> {
    if (!env.ENABLE_REDIS) {
      throw new Error('Redis must be enabled to enqueue notification jobs.');
    }

    const recipientEmail = input.to.trim().toLowerCase();
    const safeMetadata: Record<string, unknown> = {
      ...(input.metadata ?? {}),
      ...(input.reminderId ? { reminderId: input.reminderId } : {}),
      ...(input.attachments?.length
        ? {
            attachments: input.attachments.map((att) => ({
              filename: att.filename,
              contentType: att.contentType ?? 'application/octet-stream',
              sizeBase64Chars: att.contentBase64.length,
            })),
          }
        : {}),
    };

    const createInput = {
      type: input.type,
      channel: 'EMAIL' as const,
      recipientEmail,
      recipientName: input.toName ?? null,
      subject: input.subject,
      payload: safeMetadata,
      status: 'PENDING' as const,
      dedupeKey: input.dedupeKey ?? null,
    };

    const record = input.dedupeKey && repository.createIfNotExists
      ? await repository.createIfNotExists(createInput)
      : await repository.create(createInput);

    if (!record) {
      return {
        notificationId: '',
        jobId: '',
        status: 'PENDING',
        skippedDuplicate: true,
      };
    }

    const jobName = input.jobName ?? input.type.toLowerCase().replace(/_/g, '-');

    try {
      const queue = getQueue();
      // Using the record id as job id makes enqueueing idempotent and the job cancellable.
      const jobOpts = {
        jobId: record.id,
        ...(input.delayMs && input.delayMs > 0 ? { delay: Math.floor(input.delayMs) } : {}),
      };
      const job = await queue.add(
        jobName,
        {
          notificationId: record.id,
          type: input.type,
          to: recipientEmail,
          toName: input.toName ?? null,
          subject: input.subject,
          html: input.html,
          text: input.text,
          ...(input.attachments?.length ? { attachments: input.attachments } : {}),
          ...(input.reminderId ? { reminderId: input.reminderId } : {}),
          ...(input.invoiceId ? { invoiceId: input.invoiceId } : {}),
          ...(input.invoiceNumber ? { invoiceNumber: input.invoiceNumber } : {}),
          ...(input.subscriptionId ? { subscriptionId: input.subscriptionId } : {}),
          ...(input.expectedEndDate ? { expectedEndDate: input.expectedEndDate } : {}),
          ...(input.expectedDueDate ? { expectedDueDate: input.expectedDueDate } : {}),
        },
        jobOpts,
      );

      const jobId = job.id !== undefined && job.id !== null ? String(job.id) : '';
      if (jobId) {
        await repository.attachJobId(record.id, jobId);
      }

      logger.info(
        {
          notificationId: record.id,
          jobId,
          type: input.type,
          recipientDomain: recipientEmail.split('@')[1] ?? 'unknown',
        },
        'Email notification recorded as PENDING and queued in BullMQ',
      );

      return {
        notificationId: record.id,
        jobId,
        status: 'PENDING',
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      await repository.markFailed(record.id, {
        error: `Failed to enqueue job: ${errorMessage}`,
        attempts: 0,
      });
      // Nothing was queued, so a later scan must be allowed to try again.
      await repository.releaseDedupeKey?.(record.id);
      throw err;
    }
  }

  return {
    enqueueEmailNotification,
    repository,
  };
}

export const defaultNotificationService = createNotificationService();
export type NotificationService = ReturnType<typeof createNotificationService>;
