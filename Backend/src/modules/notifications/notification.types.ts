export type NotificationChannel = 'EMAIL' | 'IN_APP';

export type NotificationStatus = 'PENDING' | 'SENT' | 'FAILED';

export type EmailNotificationType =
  // Auth & system
  | 'TEST_EMAIL'
  | 'PASSWORD_RESET_OTP'
  | 'CUSTOMER_INVITATION'
  | 'GENERIC_EMAIL'
  // 1. Subscription notifications
  | 'SUBSCRIPTION_ACTIVATED'
  | 'SUBSCRIPTION_EXPIRY_7D'
  | 'SUBSCRIPTION_EXPIRY_3D'
  | 'SUBSCRIPTION_EXPIRY_1D'
  | 'SUBSCRIPTION_EXPIRING_1D'
  | 'SUBSCRIPTION_EXPIRED'
  | 'SUBSCRIPTION_RENEWAL_SUCCESS'
  | 'SUBSCRIPTION_RENEWAL_FAILED'
  | 'SUBSCRIPTION_CANCELLED'
  | 'SUBSCRIPTION_REACTIVATED'
  // 2. Payment & refund notifications
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_PENDING_30M'
  | 'REFUND_INITIATED'
  | 'REFUND_SUCCESS'
  | 'REFUND_FAILED'
  // 3. Invoice notifications
  | 'INVOICE_GENERATED'
  | 'INVOICE_SENT'
  | 'INVOICE_EMAIL'
  | 'INVOICE_REMINDER'
  | 'INVOICE_DUE_3D'
  | 'INVOICE_DUE_TODAY'
  | 'INVOICE_DUE_1D'
  | 'INVOICE_OVERDUE_1D'
  | 'INVOICE_OVERDUE_7D'
  | 'INVOICE_OVERDUE_15D'
  // 4. Business account notifications
  | 'BUSINESS_WELCOME'
  | 'BUSINESS_ACTIVATED'
  | 'BUSINESS_SUSPENDED'
  | 'BUSINESS_REACTIVATED'
  | 'BUSINESS_PROFILE_UPDATED'
  // 5. Super Admin notifications
  | 'ADMIN_NEW_BUSINESS'
  | 'ADMIN_NEW_SUBSCRIPTION'
  | 'ADMIN_PAYMENT_FAILURE'
  | 'ADMIN_PAYMENT_REVIEW'
  | 'ADMIN_SUBSCRIPTION_EXPIRED'
  | 'ADMIN_REPEATED_PAYMENT_FAILURES'
  | 'ADMIN_NOTIFICATION_DELIVERY_FAILURE'
  | 'ADMIN_DAILY_SUMMARY'
  | 'ADMIN_WEEKLY_REVENUE_SUMMARY';

export interface SerializedEmailAttachment {
  filename: string;
  contentBase64: string;
  contentType?: string;
}

export interface NotificationRecord {
  id: string;
  type: string;
  channel: NotificationChannel;
  recipientEmail: string;
  recipientName: string | null;
  subject: string;
  payload: Record<string, unknown>;
  status: NotificationStatus;
  bullmqJobId: string | null;
  provider: string | null;
  providerMessageId: string | null;
  attempts: number;
  lastError: string | null;
  sentAt: Date | null;
  failedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateNotificationInput {
  type: string;
  channel?: NotificationChannel;
  recipientEmail: string;
  recipientName?: string | null;
  subject: string;
  payload?: Record<string, unknown>;
  status?: NotificationStatus;
  bullmqJobId?: string | null;
  dedupeKey?: string | null;
}

export interface EmailNotificationJobData {
  notificationId?: string;
  type?: string;
  to?: string;
  email?: string;
  toName?: string | null;
  subject?: string;
  html?: string;
  text?: string;
  message?: string;
  attachments?: SerializedEmailAttachment[];
  reminderId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  subscriptionId?: string;
  expectedEndDate?: string;
  expectedDueDate?: string;
}

export interface EnqueueEmailNotificationInput {
  type: EmailNotificationType | string;
  to: string;
  toName?: string | null;
  subject: string;
  html: string;
  text?: string;
  attachments?: SerializedEmailAttachment[];
  reminderId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  subscriptionId?: string;
  expectedEndDate?: string;
  expectedDueDate?: string;
  delayMs?: number;
  dedupeKey?: string;
  metadata?: Record<string, unknown>;
  jobName?: string;
}

export interface EnqueueEmailNotificationResult {
  notificationId: string;
  jobId: string;
  status: NotificationStatus;
  skippedDuplicate?: boolean;
}
