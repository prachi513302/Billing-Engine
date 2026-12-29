export type NotificationStatus = 'PENDING' | 'SENT' | 'FAILED';
export type NotificationStatusFilter = 'ALL' | NotificationStatus;

export interface AdminNotification {
  id: string;
  type: string;
  channel: 'EMAIL';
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
  canRetry: boolean;
  sentAt: string | null;
  failedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InboxNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  outcome: 'SENT' | 'FAILED';
  reference: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface InboxResponse {
  notifications: InboxNotification[];
  unreadCount: number;
  pagination: NotificationPagination;
}

export interface NotificationStats {
  total: number;
  pending: number;
  sent: number;
  failed: number;
}

export interface NotificationPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface NotificationListQueryParams {
  page?: number;
  limit?: number;
  status?: NotificationStatusFilter;
  type?: string;
  search?: string;
}

export interface NotificationListResponse {
  notifications: AdminNotification[];
  stats: NotificationStats;
  availableTypes: string[];
  pagination: NotificationPagination;
}

export interface NotificationInfraStatus {
  redis: {
    enabled: boolean;
    status: string;
  };
  queue: {
    name: string;
    available: boolean;
    counts: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
    };
  };
  email: {
    configured: boolean;
    provider: 'brevo-smtp' | 'brevo-api' | 'none';
    smtpHost: string | null;
    smtpPort: number | null;
    fromEmail: string;
    fromName: string;
    secure: boolean;
  };
}

export interface NotificationDispatchResponse {
  notificationId: string;
  jobId: string | null;
  status: NotificationStatus;
}

export interface ExpiryScanResult {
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
