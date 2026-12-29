import crypto from 'crypto';
import type { Pool } from 'pg';
import { logger } from '../../config/logger';
import type { NotificationRecord } from './notification.types';

export type InAppOutcome = 'SENT' | 'FAILED';

/** Non-sensitive business references that are safe to show in a notification. */
const REFERENCE_KEYS = ['invoiceNumber', 'subscriptionNumber', 'transactionId', 'refundNumber'];

const TITLE_OVERRIDES: Record<string, string> = {
  PASSWORD_RESET_OTP: 'Password reset email',
  TEST_EMAIL: 'Test email',
};

function toTitle(type: string): string {
  if (TITLE_OVERRIDES[type]) return TITLE_OVERRIDES[type];
  const words = type.replace(/^ADMIN_/, '').replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Creates the Super Admin in-app notification for an email log entry.
 *
 * Built only from the event type and a safe reference: recipient addresses,
 * names, amounts and subjects are never copied. The dedupe key is derived from
 * the source entry, so retried jobs cannot create a second notification.
 *
 * Never throws: a failure here must not make the caller retry (and resend) an email.
 */
export async function publishAdminInAppNotification(
  db: Pool,
  source: NotificationRecord,
  outcome: InAppOutcome,
): Promise<void> {
  if (source.channel !== 'EMAIL') return;
  // The original failed email already has its own entry; a failed alert about it would repeat it.
  if (outcome === 'FAILED' && source.type === 'ADMIN_NOTIFICATION_DELIVERY_FAILURE') return;

  try {
    // Admin alerts are already one email per admin, so only mirror to that admin.
    const isAdminAlert = source.type.startsWith('ADMIN_');
    const admins = await db.query<{ email: string }>(
      `
      SELECT LOWER(TRIM(email)) AS email
      FROM users
      WHERE account_type = 'SUPER_ADMIN'
        AND status = 'ACTIVE'
        AND email IS NOT NULL
        AND ($1::text IS NULL OR LOWER(TRIM(email)) = $1)
      `,
      [isAdminAlert ? source.recipientEmail : null],
    );

    const referenceKey = REFERENCE_KEYS.find((key) => typeof source.payload[key] === 'string');
    const message =
      outcome === 'FAILED'
        ? 'The email for this event could not be delivered. Check the delivery log for details.'
        : isAdminAlert
          ? 'This alert was also emailed to you.'
          : 'An email for this event was sent to its recipient.';

    const payload = JSON.stringify({
      message,
      outcome,
      sourceNotificationId: source.id,
      ...(referenceKey ? { reference: source.payload[referenceKey] } : {}),
    });

    for (const admin of admins.rows) {
      const emailHash = crypto.createHash('sha1').update(admin.email).digest('hex').slice(0, 16);
      await db.query(
        `
        INSERT INTO notifications (
          id, type, channel, recipient_email, subject, payload, status, dedupe_key, sent_at
        ) VALUES ($1, $2, 'IN_APP', $3, $4, $5::jsonb, 'SENT', $6, NOW())
        ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
        `,
        [
          crypto.randomUUID(),
          source.type,
          admin.email,
          toTitle(source.type),
          payload,
          `inapp:${source.id}:${outcome}:${emailHash}`,
        ],
      );
    }
  } catch (err) {
    logger.warn(
      {
        sourceNotificationId: source.id,
        type: source.type,
        error: err instanceof Error ? err.message : String(err),
      },
      'Failed to create admin in-app notification',
    );
  }
}
