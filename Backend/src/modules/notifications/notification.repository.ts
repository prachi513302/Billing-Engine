import crypto from 'crypto';
import type { Pool, QueryResultRow } from 'pg';
import { postgresPool } from '../../config/database';
import { publishAdminInAppNotification } from './admin-in-app';
import type {
  CreateNotificationInput,
  NotificationChannel,
  NotificationRecord,
  NotificationStatus,
} from './notification.types';

function toDate(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value : new Date(String(value));
}

function mapNotificationRow(row: QueryResultRow): NotificationRecord {
  return {
    id: row.id as string,
    type: row.type as string,
    channel: (row.channel as NotificationChannel) ?? 'EMAIL',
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

export interface NotificationRepository {
  create(input: CreateNotificationInput): Promise<NotificationRecord>;
  createIfNotExists?(input: CreateNotificationInput): Promise<NotificationRecord | null>;
  findById(id: string): Promise<NotificationRecord | null>;
  existsByDedupeKey?(dedupeKey: string): Promise<boolean>;
  releaseDedupeKey?(id: string): Promise<void>;
  listRecent(limit?: number, status?: NotificationStatus): Promise<NotificationRecord[]>;
  attachJobId(id: string, jobId: string): Promise<NotificationRecord | null>;
  recordAttempt(id: string, attempts: number, lastError?: string | null): Promise<NotificationRecord | null>;
  markSent(
    id: string,
    details: { provider: string; messageId?: string; attempts?: number },
  ): Promise<NotificationRecord | null>;
  markFailed(
    id: string,
    details: { error: string; attempts?: number },
  ): Promise<NotificationRecord | null>;
}

export function createNotificationRepository(pool: Pool | null = postgresPool): NotificationRepository {
  function requirePool(): Pool | null {
    return pool;
  }

  return {
    async create(input) {
      const db = requirePool();
      const id = crypto.randomUUID();
      const now = new Date();
      const status: NotificationStatus = input.status ?? 'PENDING';
      const channel: NotificationChannel = input.channel ?? 'EMAIL';
      const payload = input.payload ?? {};

      if (!db) {
        return {
          id,
          type: input.type,
          channel,
          recipientEmail: input.recipientEmail.trim().toLowerCase(),
          recipientName: input.recipientName ?? null,
          subject: input.subject,
          payload,
          status,
          bullmqJobId: input.bullmqJobId ?? null,
          provider: null,
          providerMessageId: null,
          attempts: 0,
          lastError: null,
          sentAt: null,
          failedAt: null,
          createdAt: now,
          updatedAt: now,
        };
      }

      const res = await db.query(
        `
        INSERT INTO notifications (
          id, type, channel, recipient_email, recipient_name,
          subject, payload, status, bullmq_job_id, dedupe_key,
          created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, $11)
        RETURNING *
        `,
        [
          id,
          input.type.slice(0, 64),
          channel,
          input.recipientEmail.trim().toLowerCase().slice(0, 255),
          input.recipientName?.trim().slice(0, 160) ?? null,
          input.subject.slice(0, 255),
          JSON.stringify(payload),
          status,
          input.bullmqJobId ?? null,
          input.dedupeKey ? input.dedupeKey.slice(0, 160) : null,
          now,
        ],
      );

      return mapNotificationRow(res.rows[0]);
    },

    async createIfNotExists(input) {
      const db = requirePool();
      if (!db || !input.dedupeKey) {
        return this.create(input);
      }

      const id = crypto.randomUUID();
      const now = new Date();
      const status: NotificationStatus = input.status ?? 'PENDING';
      const channel: NotificationChannel = input.channel ?? 'EMAIL';
      const payload = input.payload ?? {};

      const res = await db.query(
        `
        INSERT INTO notifications (
          id, type, channel, recipient_email, recipient_name,
          subject, payload, status, bullmq_job_id, dedupe_key,
          created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, $11)
        ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
        RETURNING *
        `,
        [
          id,
          input.type.slice(0, 64),
          channel,
          input.recipientEmail.trim().toLowerCase().slice(0, 255),
          input.recipientName?.trim().slice(0, 160) ?? null,
          input.subject.slice(0, 255),
          JSON.stringify(payload),
          status,
          input.bullmqJobId ?? null,
          input.dedupeKey.slice(0, 160),
          now,
        ],
      );

      if (res.rows.length === 0) return null;
      return mapNotificationRow(res.rows[0]);
    },

    async existsByDedupeKey(dedupeKey) {
      const db = requirePool();
      if (!db) return false;
      const res = await db.query(
        'SELECT 1 FROM notifications WHERE dedupe_key = $1 LIMIT 1',
        [dedupeKey],
      );
      return res.rows.length > 0;
    },

    async releaseDedupeKey(id) {
      await requirePool()?.query('UPDATE notifications SET dedupe_key = NULL WHERE id = $1', [id]);
    },

    async findById(id) {
      const db = requirePool();
      if (!db) return null;
      const res = await db.query('SELECT * FROM notifications WHERE id = $1 LIMIT 1', [id]);
      if (res.rows.length === 0) return null;
      return mapNotificationRow(res.rows[0]);
    },

    async listRecent(limit = 50, status) {
      const db = requirePool();
      if (!db) return [];
      const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
      if (status) {
        const res = await db.query(
          'SELECT * FROM notifications WHERE status = $1 ORDER BY created_at DESC LIMIT $2',
          [status, safeLimit],
        );
        return res.rows.map(mapNotificationRow);
      }
      const res = await db.query(
        'SELECT * FROM notifications ORDER BY created_at DESC LIMIT $1',
        [safeLimit],
      );
      return res.rows.map(mapNotificationRow);
    },

    async attachJobId(id, jobId) {
      const db = requirePool();
      if (!db) return null;
      const res = await db.query(
        `
        UPDATE notifications
        SET bullmq_job_id = $2, updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [id, jobId.slice(0, 120)],
      );
      if (res.rows.length === 0) return null;
      return mapNotificationRow(res.rows[0]);
    },

    async recordAttempt(id, attempts, lastError = null) {
      const db = requirePool();
      if (!db) return null;
      const res = await db.query(
        `
        UPDATE notifications
        SET attempts = $2, last_error = $3, updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [id, attempts, lastError ? lastError.slice(0, 2000) : null],
      );
      if (res.rows.length === 0) return null;
      return mapNotificationRow(res.rows[0]);
    },

    async markSent(id, details) {
      const db = requirePool();
      if (!db) return null;
      const res = await db.query(
        `
        UPDATE notifications
        SET status = 'SENT',
            provider = $2,
            provider_message_id = $3,
            attempts = COALESCE($4, GREATEST(attempts, 1)),
            last_error = NULL,
            sent_at = NOW(),
            failed_at = NULL,
            updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [
          id,
          details.provider.slice(0, 40),
          details.messageId?.slice(0, 255) ?? null,
          details.attempts ?? null,
        ],
      );
      if (res.rows.length === 0) return null;
      const record = mapNotificationRow(res.rows[0]);
      await publishAdminInAppNotification(db, record, 'SENT');
      return record;
    },

    async markFailed(id, details) {
      const db = requirePool();
      if (!db) return null;
      const res = await db.query(
        `
        UPDATE notifications
        SET status = 'FAILED',
            last_error = $2,
            attempts = COALESCE($3, GREATEST(attempts, 1)),
            failed_at = NOW(),
            updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [id, details.error.slice(0, 2000), details.attempts ?? null],
      );
      if (res.rows.length === 0) return null;
      const record = mapNotificationRow(res.rows[0]);
      // "Skipped:" marks a reminder deliberately not sent, which is not a delivery failure.
      if (!details.error.startsWith('Skipped:')) {
        await publishAdminInAppNotification(db, record, 'FAILED');
      }
      return record;
    },
  };
}

export const defaultNotificationRepository = createNotificationRepository(postgresPool);
