import { env } from '../../../config/env';
import { logger } from '../../../config/logger';
import {
  escapeHtml,
  isEmailProviderConfigured,
  trySendEmail,
} from '../../../services/email.service';
import {
  NotificationRepository,
  defaultNotificationRepository,
} from '../../notifications/notification.repository';
import {
  NotificationService,
  defaultNotificationService,
} from '../../notifications/notification.service';
import type { EmailNotificationType } from '../../notifications/notification.types';

export interface InvoiceEmailPayload {
  toEmail: string;
  toName?: string | null;
  subject: string;
  htmlContent: string;
  textContent?: string;
  notificationType?: Extract<EmailNotificationType, 'INVOICE_EMAIL' | 'INVOICE_REMINDER'>;
  reminderId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  metadata?: Record<string, unknown>;
  attachment?: {
    filename: string;
    contentBase64: string;
    contentType?: string;
  };
}

export interface InvoiceEmailDispatchResult {
  delivered: boolean;
  status: 'QUEUED' | 'SENT' | 'SKIPPED' | 'FAILED';
  notificationId?: string;
  jobId?: string;
}

export interface InvoiceEmailDeps {
  notificationService?: NotificationService;
  notificationRepository?: NotificationRepository;
  directSender?: typeof trySendEmail;
  providerConfigured?: () => boolean;
  useQueue?: () => boolean;
}

export async function sendInvoiceEmailViaBrevo(
  payload: InvoiceEmailPayload,
  deps: InvoiceEmailDeps = {},
): Promise<InvoiceEmailDispatchResult> {
  const providerConfigured = deps.providerConfigured ?? isEmailProviderConfigured;
  if (!providerConfigured()) {
    logger.info(
      { recipientDomain: payload.toEmail.split('@')[1] ?? 'unknown', subject: payload.subject },
      'No email provider configured (SMTP or BREVO_API_KEY); invoice email recorded as SKIPPED',
    );
    return { delivered: false, status: 'SKIPPED' };
  }

  const notificationType = payload.notificationType ?? 'INVOICE_EMAIL';
  const useQueue = deps.useQueue ?? (() => env.ENABLE_REDIS);
  const attachments = payload.attachment
    ? [
        {
          filename: payload.attachment.filename,
          contentBase64: payload.attachment.contentBase64,
          contentType: payload.attachment.contentType ?? 'application/pdf',
        },
      ]
    : undefined;

  if (useQueue()) {
    const notificationService = deps.notificationService ?? defaultNotificationService;
    try {
      const queued = await notificationService.enqueueEmailNotification({
        type: notificationType,
        to: payload.toEmail,
        toName: payload.toName,
        subject: payload.subject,
        html: payload.htmlContent,
        text: payload.textContent,
        attachments,
        reminderId: payload.reminderId,
        invoiceId: payload.invoiceId,
        invoiceNumber: payload.invoiceNumber,
        metadata: payload.metadata,
        jobName: notificationType === 'INVOICE_REMINDER' ? 'invoice-reminder' : 'invoice-email',
      });

      return {
        delivered: false,
        status: 'QUEUED',
        notificationId: queued.notificationId,
        jobId: queued.jobId,
      };
    } catch (err) {
      logger.error(
        {
          recipientDomain: payload.toEmail.split('@')[1] ?? 'unknown',
          subject: payload.subject,
          notificationType,
          error: err instanceof Error ? err.message : String(err),
        },
        'Failed to enqueue invoice email in BullMQ; falling back to direct dispatch',
      );
    }
  }

  const repo = deps.notificationRepository ?? defaultNotificationRepository;
  const sender = deps.directSender ?? trySendEmail;

  const tracking = await repo.create({
    type: notificationType,
    channel: 'EMAIL',
    recipientEmail: payload.toEmail,
    recipientName: payload.toName,
    subject: payload.subject,
    payload: {
      ...(payload.metadata ?? {}),
      ...(payload.reminderId ? { reminderId: payload.reminderId } : {}),
      deliveryMode: 'direct',
      ...(payload.attachment ? { attachmentFilename: payload.attachment.filename } : {}),
    },
    status: 'PENDING',
  });

  const result = await sender({
    to: payload.toEmail,
    toName: payload.toName,
    subject: payload.subject,
    html: payload.htmlContent,
    ...(payload.textContent ? { text: payload.textContent } : {}),
    ...(payload.attachment
      ? {
          attachments: [
            {
              filename: payload.attachment.filename,
              content: Buffer.from(payload.attachment.contentBase64, 'base64'),
              contentType: payload.attachment.contentType ?? 'application/pdf',
            },
          ],
        }
      : {}),
  });

  if (result.success) {
    await repo.markSent(tracking.id, {
      provider: result.provider ?? 'brevo-smtp',
      messageId: result.messageId,
      attempts: 1,
    });
    return {
      delivered: true,
      status: 'SENT',
      notificationId: tracking.id,
    };
  }

  await repo.markFailed(tracking.id, {
    error: result.error ?? 'Invoice email delivery failed',
    attempts: 1,
  });
  return {
    delivered: false,
    status: 'FAILED',
    notificationId: tracking.id,
  };
}

export function buildInvoiceEmailHtml(params: {
  businessName: string;
  invoiceNumber: string;
  totalAmountFormatted: string;
  dueDateFormatted: string;
  message?: string;
}): string {
  const safeBusinessName = escapeHtml(params.businessName);
  const safeInvoiceNumber = escapeHtml(params.invoiceNumber);
  const safeAmount = escapeHtml(params.totalAmountFormatted);
  const safeDueDate = escapeHtml(params.dueDateFormatted);
  const safeMessage = escapeHtml(
    params.message || 'Please find attached your platform billing invoice from BillSphere.',
  ).replace(/\n/g, '<br />');

  return `
    <div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.5;">
      <h2 style="color: #1E3A8A;">Invoice ${safeInvoiceNumber}</h2>
      <p>Hello ${safeBusinessName},</p>
      <p>${safeMessage}</p>
      <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Invoice Number:</strong> ${safeInvoiceNumber}</p>
        <p style="margin: 4px 0;"><strong>Amount Due:</strong> ${safeAmount}</p>
        <p style="margin: 4px 0;"><strong>Due Date:</strong> ${safeDueDate}</p>
      </div>
      <p style="font-size: 12px; color: #64748b;">Thank you for choosing BillSphere Billing Engine.</p>
    </div>
  `;
}
