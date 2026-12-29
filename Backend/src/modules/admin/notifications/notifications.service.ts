import type { Pool, QueryResultRow } from 'pg';
import { env } from '../../../config/env';
import {
  NOTIFICATION_QUEUE_NAME,
  getNotificationQueue,
} from '../../../config/queues/notification.queue';
import redis from '../../../config/redis';
import {
  buildNotificationEmailHtml,
  getSmtpConfig,
  isEmailProviderConfigured,
  trySendEmail,
} from '../../../services/email.service';
import { BadRequestError, NotFoundError } from '../../../utils/app-error';
import {
  runExpiryNotificationScan,
  type ExpiryScanResult,
} from '../../notifications/expiry-notification.service';
import {
  createNotificationRepository,
  type NotificationRepository,
} from '../../notifications/notification.repository';
import {
  createNotificationService,
  type NotificationService,
} from '../../notifications/notification.service';
import type {
  NotificationRecord,
  NotificationStatus,
} from '../../notifications/notification.types';
import type {
  ListAdminNotificationsQuery,
  ListInboxQuery,
  SendAdminTestEmailInput,
} from './notifications.validation';

export interface NotificationDto {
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

export interface InboxNotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  outcome: 'SENT' | 'FAILED';
  reference: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface InboxResponseDto {
  notifications: InboxNotificationDto[];
  unreadCount: number;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

function toInboxDto(row: QueryResultRow): InboxNotificationDto {
  const payload = (row.payload ?? {}) as Record<string, unknown>;
  return {
    id: row.id as string,
    type: row.type as string,
    title: row.subject as string,
    message: String(payload.message ?? ''),
    outcome: payload.outcome === 'FAILED' ? 'FAILED' : 'SENT',
    reference: typeof payload.reference === 'string' ? payload.reference : null,
    createdAt: new Date(row.created_at as string).toISOString(),
    readAt: row.read_at ? new Date(row.read_at as string).toISOString() : null,
  };
}

export interface NotificationStatsDto {
  total: number;
  pending: number;
  sent: number;
  failed: number;
}

export interface NotificationListResponseDto {
  notifications: NotificationDto[];
  stats: NotificationStatsDto;
  availableTypes: string[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface NotificationInfraStatusDto {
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

const RETRYABLE_TYPES = new Set(['TEST_EMAIL', 'GENERIC_EMAIL']);

function toDto(record: NotificationRecord): NotificationDto {
  return {
    id: record.id,
    type: record.type,
    channel: 'EMAIL',
    recipientEmail: record.recipientEmail,
    recipientName: record.recipientName,
    subject: record.subject,
    payload: record.payload,
    status: record.status,
    bullmqJobId: record.bullmqJobId,
    provider: record.provider,
    providerMessageId: record.providerMessageId,
    attempts: record.attempts,
    lastError: record.lastError,
    canRetry: record.status === 'FAILED' && RETRYABLE_TYPES.has(record.type),
    sentAt: record.sentAt ? record.sentAt.toISOString() : null,
    failedAt: record.failedAt ? record.failedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function mapRow(row: QueryResultRow): NotificationRecord {
  const toDate = (v: unknown) =>
    v === null || v === undefined ? null : v instanceof Date ? v : new Date(String(v));

  return {
    id: row.id as string,
    type: row.type as string,
    channel: 'EMAIL',
    recipientEmail: row.recipient_email as string,
    recipientName: (row.recipient_name as string | null) ?? null,
    subject: row.subject as string,
    payload:
      row.payload && typeof row.payload === 'object'
        ? (row.payload as Record<string, unknown>)
        : {},
    status: row.status as NotificationStatus,
    bullmqJobId: (row.bullmq_job_id as string | null) ?? null,
    provider: (row.provider as string | null) ?? null,
    providerMessageId: (row.provider_message_id as string | null) ?? null,
    attempts: Number(row.attempts ?? 0),
    lastError: (row.last_error as string | null) ?? null,
    sentAt: toDate(row.sent_at),
    failedAt: toDate(row.failed_at),
    createdAt: toDate(row.created_at) ?? new Date(),
    updatedAt: toDate(row.updated_at) ?? new Date(),
  };
}

export interface AdminNotificationsDeps {
  repository?: NotificationRepository;
  notificationService?: NotificationService;
  getQueueCounts?: () => Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  }>;
  directSender?: typeof trySendEmail;
}

export function createAdminNotificationsService(
  pool: Pool | null,
  deps: AdminNotificationsDeps = {},
) {
  const repository = deps.repository ?? createNotificationRepository(pool);
  const notificationService = deps.notificationService ?? createNotificationService(repository);
  const directSender = deps.directSender ?? trySendEmail;

  async function listNotifications(
    query: ListAdminNotificationsQuery,
  ): Promise<NotificationListResponseDto> {
    if (!pool) {
      return {
        notifications: [],
        stats: { total: 0, pending: 0, sent: 0, failed: 0 },
        availableTypes: [],
        pagination: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
      };
    }

    // The delivery log lists emails only; in-app rows are served by the inbox.
    const whereClauses: string[] = [`channel = 'EMAIL'`];
    const params: unknown[] = [];
    let idx = 1;

    if (query.status !== 'ALL') {
      whereClauses.push(`status = $${idx++}`);
      params.push(query.status);
    }

    if (query.type && query.type !== 'ALL') {
      whereClauses.push(`type = $${idx++}`);
      params.push(query.type);
    }

    if (query.search?.trim()) {
      whereClauses.push(
        `(LOWER(recipient_email) LIKE $${idx} OR LOWER(subject) LIKE $${idx} OR COALESCE(bullmq_job_id, '') LIKE $${idx})`,
      );
      params.push(`%${query.search.trim().toLowerCase()}%`);
      idx += 1;
    }

    const whereSql = `WHERE ${whereClauses.join(' AND ')}`;
    const offset = (query.page - 1) * query.limit;

    const [rowsRes, countRes, statsRes, typesRes] = await Promise.all([
      pool.query(
        `
        SELECT *
        FROM notifications
        ${whereSql}
        ORDER BY created_at DESC
        LIMIT $${idx} OFFSET $${idx + 1}
        `,
        [...params, query.limit, offset],
      ),
      pool.query(`SELECT COUNT(*)::int AS total FROM notifications ${whereSql}`, params),
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending,
          COUNT(*) FILTER (WHERE status = 'SENT')::int AS sent,
          COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed
        FROM notifications
        WHERE channel = 'EMAIL'
      `),
      pool.query(`SELECT DISTINCT type FROM notifications WHERE channel = 'EMAIL' ORDER BY type ASC`),
    ]);

    const total = Number(countRes.rows[0]?.total ?? 0);
    const statsRow = statsRes.rows[0] ?? {};

    return {
      notifications: rowsRes.rows.map((r) => toDto(mapRow(r))),
      stats: {
        total: Number(statsRow.total ?? 0),
        pending: Number(statsRow.pending ?? 0),
        sent: Number(statsRow.sent ?? 0),
        failed: Number(statsRow.failed ?? 0),
      },
      availableTypes: typesRes.rows.map((r) => String(r.type)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  async function getNotificationById(id: string): Promise<NotificationDto> {
    const record = await repository.findById(id);
    if (!record || record.channel !== 'EMAIL') {
      throw new NotFoundError('Notification record not found.', 'NOTIFICATION_NOT_FOUND');
    }
    return toDto(record);
  }

  async function getInfraStatus(): Promise<NotificationInfraStatusDto> {
    const smtpCfg = getSmtpConfig();
    const provider: 'brevo-smtp' | 'brevo-api' | 'none' = smtpCfg
      ? 'brevo-smtp'
      : env.BREVO_API_KEY
        ? 'brevo-api'
        : 'none';

    let queueAvailable = false;
    let counts = { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 };

    if (env.ENABLE_REDIS) {
      try {
        const fetched = deps.getQueueCounts
          ? await deps.getQueueCounts()
          : await getNotificationQueue().getJobCounts(
              'waiting',
              'active',
              'completed',
              'failed',
              'delayed',
            );
        counts = {
          waiting: Number(fetched.waiting ?? 0),
          active: Number(fetched.active ?? 0),
          completed: Number(fetched.completed ?? 0),
          failed: Number(fetched.failed ?? 0),
          delayed: Number(fetched.delayed ?? 0),
        };
        queueAvailable = true;
      } catch {
        queueAvailable = false;
      }
    }

    return {
      redis: {
        enabled: env.ENABLE_REDIS,
        status: env.ENABLE_REDIS ? redis.status : 'disabled',
      },
      queue: {
        name: NOTIFICATION_QUEUE_NAME,
        available: queueAvailable,
        counts,
      },
      email: {
        configured: isEmailProviderConfigured(),
        provider,
        smtpHost: smtpCfg?.host ?? null,
        smtpPort: smtpCfg?.port ?? null,
        fromEmail: smtpCfg?.fromEmail ?? env.BREVO_SENDER_EMAIL,
        fromName: smtpCfg?.fromName ?? env.BREVO_SENDER_NAME,
        secure: smtpCfg?.secure ?? false,
      },
    };
  }

  async function sendTestEmail(
    input: SendAdminTestEmailInput,
    actorEmail: string,
  ): Promise<{ notificationId: string; jobId: string | null; status: 'PENDING' | 'SENT' | 'FAILED' }> {
    const subject = input.subject?.trim() || `${env.APP_NAME} Admin Test Email`;
    const message =
      input.message?.trim() ||
      `Hello! This test notification was triggered from the ${env.APP_NAME} Admin Panel via BullMQ + Redis + Brevo SMTP.`;

    const html = buildNotificationEmailHtml({
      title: subject,
      bodyText: message,
      greeting: input.toName ? `Hi ${input.toName},` : 'Hello,',
      footerText: `Triggered by Super Admin (${actorEmail}) at ${new Date().toISOString()}.`,
    });

    const metadata = {
      source: 'admin-panel',
      triggeredBy: actorEmail,
      message,
    };

    if (env.ENABLE_REDIS) {
      const queued = await notificationService.enqueueEmailNotification({
        type: 'TEST_EMAIL',
        to: input.toEmail,
        toName: input.toName ?? null,
        subject,
        html,
        text: message,
        metadata,
        jobName: 'admin-test-email',
      });
      return {
        notificationId: queued.notificationId,
        jobId: queued.jobId || null,
        status: 'PENDING',
      };
    }

    const tracking = await repository.create({
      type: 'TEST_EMAIL',
      channel: 'EMAIL',
      recipientEmail: input.toEmail,
      recipientName: input.toName ?? null,
      subject,
      payload: { ...metadata, deliveryMode: 'direct' },
      status: 'PENDING',
    });

    const result = await directSender({
      to: input.toEmail,
      toName: input.toName ?? null,
      subject,
      html,
      text: message,
    });

    if (result.success) {
      await repository.markSent(tracking.id, {
        provider: result.provider ?? 'brevo-smtp',
        messageId: result.messageId,
        attempts: 1,
      });
      return { notificationId: tracking.id, jobId: null, status: 'SENT' };
    }

    await repository.markFailed(tracking.id, {
      error: result.error ?? 'Test email delivery failed',
      attempts: 1,
    });
    return { notificationId: tracking.id, jobId: null, status: 'FAILED' };
  }

  async function retryNotification(
    id: string,
    actorEmail: string,
  ): Promise<{ notificationId: string; jobId: string | null; status: 'PENDING' | 'SENT' | 'FAILED' }> {
    const existing = await repository.findById(id);
    if (!existing) {
      throw new NotFoundError('Notification record not found.', 'NOTIFICATION_NOT_FOUND');
    }

    if (existing.status !== 'FAILED') {
      throw new BadRequestError(
        'Only failed notifications can be retried.',
        'RETRY_NOT_ALLOWED',
      );
    }

    if (!RETRYABLE_TYPES.has(existing.type)) {
      throw new BadRequestError(
        `${existing.type} notifications cannot be retried from this panel for security or template reasons. Please resend from the originating page.`,
        'RETRY_NOT_SUPPORTED',
      );
    }

    const message =
      typeof existing.payload.message === 'string' && existing.payload.message.trim()
        ? existing.payload.message
        : `Retried notification: ${existing.subject}`;

    return sendTestEmail(
      {
        toEmail: existing.recipientEmail,
        toName: existing.recipientName ?? undefined,
        subject: existing.subject,
        message,
      },
      actorEmail,
    );
  }

  // Every inbox query is scoped to the signed-in admin's own in-app rows.
  const INBOX_SCOPE = `channel = 'IN_APP' AND recipient_email = LOWER(TRIM($1))`;

  async function getUnreadCount(adminEmail: string): Promise<number> {
    if (!pool) return 0;
    const res = await pool.query(
      `SELECT COUNT(*)::int AS unread FROM notifications WHERE ${INBOX_SCOPE} AND read_at IS NULL`,
      [adminEmail],
    );
    return Number(res.rows[0]?.unread ?? 0);
  }

  async function listInbox(
    adminEmail: string,
    query: ListInboxQuery,
  ): Promise<InboxResponseDto> {
    const { page, limit } = query;
    if (!pool) {
      return { notifications: [], unreadCount: 0, pagination: { page, limit, total: 0, totalPages: 0 } };
    }

    const [rowsRes, countRes, unreadCount] = await Promise.all([
      pool.query(
        `SELECT * FROM notifications WHERE ${INBOX_SCOPE} ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
        [adminEmail, limit, (page - 1) * limit],
      ),
      pool.query(`SELECT COUNT(*)::int AS total FROM notifications WHERE ${INBOX_SCOPE}`, [adminEmail]),
      getUnreadCount(adminEmail),
    ]);
    const total = Number(countRes.rows[0]?.total ?? 0);

    return {
      notifications: rowsRes.rows.map(toInboxDto),
      unreadCount,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async function markInboxRead(adminEmail: string, id: string): Promise<InboxNotificationDto> {
    const res = await pool?.query(
      `UPDATE notifications SET read_at = COALESCE(read_at, NOW()), updated_at = NOW()
       WHERE ${INBOX_SCOPE} AND id = $2 RETURNING *`,
      [adminEmail, id],
    );
    if (!res?.rows.length) {
      throw new NotFoundError('Notification not found.', 'NOTIFICATION_NOT_FOUND');
    }
    return toInboxDto(res.rows[0]);
  }

  async function markAllInboxRead(adminEmail: string): Promise<{ updated: number }> {
    const res = await pool?.query(
      `UPDATE notifications SET read_at = NOW(), updated_at = NOW()
       WHERE ${INBOX_SCOPE} AND read_at IS NULL`,
      [adminEmail],
    );
    return { updated: res?.rowCount ?? 0 };
  }

  return {
    getUnreadCount,
    listInbox,
    markInboxRead,
    markAllInboxRead,
    listNotifications,
    getNotificationById,
    getInfraStatus,
    sendTestEmail,
    retryNotification,
    checkExpiries: (): Promise<ExpiryScanResult> =>
      runExpiryNotificationScan({ pool, notificationService }),
  };
}

export type AdminNotificationsService = ReturnType<typeof createAdminNotificationsService>;
