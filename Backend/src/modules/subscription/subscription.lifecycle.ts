/**
 * Time-driven subscription transitions, run by the periodic scan:
 * scheduled end-of-period cancellations, scheduled plan changes and expiry.
 * Every step re-checks the row under a lock, so it is safe to run repeatedly.
 */
import type { Pool, PoolClient } from 'pg';
import { logger } from '../../config/logger';
import { invalidateSubscriptionDashboardCache } from '../admin-dashboard/admin-dashboard.cache';
import { createSubscriptionRepository } from './subscription.repository';

type Repository = ReturnType<typeof createSubscriptionRepository>;

const SYSTEM_ACTOR = { performedByUserId: null, performedByEmail: null };

async function completeCancellation(
  repo: Repository,
  client: PoolClient,
  subscriptionId: string,
): Promise<boolean> {
  const sub = await repo.findSubscriptionForUpdate(subscriptionId, client);
  if (!sub || String(sub.status) === 'CANCELLED') return false;

  const done = await client.query(
    `
    UPDATE subscription_cancellations
    SET status = 'COMPLETED', processed_at = NOW(), updated_at = NOW()
    WHERE subscription_id = $1 AND status = 'SCHEDULED' AND effective_date <= NOW()
    RETURNING reason
    `,
    [subscriptionId],
  );
  if (!done.rows[0]) return false;

  await client.query(
    `
    UPDATE subscriptions
    SET status = 'CANCELLED', auto_renew = FALSE, cancelled_at = NOW(), updated_at = NOW()
    WHERE id = $1
    `,
    [subscriptionId],
  );
  await client.query(
    `UPDATE subscription_changes SET status = 'CANCELLED', updated_at = NOW()
     WHERE subscription_id = $1 AND status IN ('PENDING', 'AWAITING_PAYMENT')`,
    [subscriptionId],
  );
  await repo.insertHistory(
    {
      subscriptionId,
      eventType: 'CANCELLED',
      previousValues: { status: String(sub.status) },
      newValues: { status: 'CANCELLED', reason: String(done.rows[0].reason) },
      description: 'Scheduled end-of-period cancellation completed.',
      ...SYSTEM_ACTOR,
    },
    client,
  );
  return true;
}

async function applyPlanChange(
  repo: Repository,
  client: PoolClient,
  subscriptionId: string,
): Promise<boolean> {
  const sub = await repo.findSubscriptionForUpdate(subscriptionId, client);
  // Expiry may have run first; a scheduled change still takes effect.
  if (!sub || !['ACTIVE', 'EXPIRED'].includes(String(sub.status))) return false;

  const res = await client.query(
    `
    UPDATE subscription_changes
    SET status = 'APPLIED', applied_at = NOW(), updated_at = NOW()
    WHERE subscription_id = $1 AND status = 'PENDING' AND effective_date <= NOW()
    RETURNING timing, change_type, to_plan_id, to_billing_cycle, new_amount, currency
    `,
    [subscriptionId],
  );
  const change = res.rows[0];
  if (!change) return false;

  // The current period keeps its dates; the new terms apply to it onwards.
  // A business's own scheduled change is renewed by hand, so it ends here until paid.
  await client.query(
    `
    UPDATE subscriptions
    SET plan_id = $2, billing_cycle = $3, amount = $4, currency = $5, updated_at = NOW(),
        status = CASE WHEN $6 AND auto_renew = FALSE AND end_date <= NOW() THEN 'EXPIRED' ELSE status END
    WHERE id = $1
    `,
    [
      subscriptionId,
      change.to_plan_id,
      change.to_billing_cycle,
      change.new_amount,
      change.currency,
      change.timing === 'RENEWAL',
    ],
  );
  await repo.insertHistory(
    {
      subscriptionId,
      eventType:
        change.change_type === 'UPGRADE'
          ? 'UPGRADED'
          : change.change_type === 'DOWNGRADE'
            ? 'DOWNGRADED'
            : 'UPDATED',
      previousValues: {
        planId: String(sub.plan_id),
        billingCycle: String(sub.billing_cycle),
        amount: Number(sub.amount),
      },
      newValues: {
        planId: String(change.to_plan_id),
        billingCycle: String(change.to_billing_cycle),
        amount: Number(change.new_amount),
      },
      description: 'Scheduled plan change applied.',
      ...SYSTEM_ACTOR,
    },
    client,
  );
  return true;
}

async function expireSubscription(
  repo: Repository,
  client: PoolClient,
  subscriptionId: string,
): Promise<boolean> {
  const res = await client.query(
    `
    UPDATE subscriptions
    SET status = 'EXPIRED', updated_at = NOW()
    WHERE id = $1 AND status = 'ACTIVE' AND auto_renew = FALSE AND end_date <= NOW()
    RETURNING end_date
    `,
    [subscriptionId],
  );
  if (!res.rows[0]) return false;

  await repo.insertHistory(
    {
      subscriptionId,
      eventType: 'EXPIRED',
      previousValues: { status: 'ACTIVE' },
      newValues: { status: 'EXPIRED' },
      description: 'Subscription expired at the end of its billing period.',
      ...SYSTEM_ACTOR,
    },
    client,
  );
  return true;
}

/** One transaction per subscription, so one bad record does not block the rest. */
async function runStep(
  repo: Repository,
  pool: Pool,
  selectIds: string,
  step: (repo: Repository, client: PoolClient, id: string) => Promise<boolean>,
): Promise<number> {
  const due = await pool.query<{ id: string }>(selectIds);
  let applied = 0;
  for (const { id } of due.rows) {
    try {
      if (await repo.withTransaction((client) => step(repo, client, id))) applied += 1;
    } catch (err) {
      logger.error(
        { subscriptionId: id, error: err instanceof Error ? err.message : String(err) },
        'Subscription lifecycle step failed',
      );
    }
  }
  return applied;
}

/** Cancellations and plan changes whose effective date has arrived. */
export async function applyDueSubscriptionChanges(
  pool: Pool,
): Promise<{ cancelled: number; planChanged: number }> {
  const repo = createSubscriptionRepository(pool);
  const cancelled = await runStep(
    repo,
    pool,
    `SELECT DISTINCT subscription_id AS id FROM subscription_cancellations
     WHERE status = 'SCHEDULED' AND effective_date <= NOW()`,
    completeCancellation,
  );
  const planChanged = await runStep(
    repo,
    pool,
    `SELECT DISTINCT subscription_id AS id FROM subscription_changes
     WHERE status = 'PENDING' AND effective_date <= NOW()`,
    applyPlanChange,
  );
  if (cancelled || planChanged) await invalidateSubscriptionDashboardCache();
  return { cancelled, planChanged };
}

/**
 * Marks ended subscriptions EXPIRED. Auto-renewing ones are left untouched:
 * there is no automatic charge, so renewal stays an explicit admin action.
 */
export async function expireEndedSubscriptions(pool: Pool): Promise<number> {
  const repo = createSubscriptionRepository(pool);
  const expired = await runStep(
    repo,
    pool,
    `SELECT id FROM subscriptions
     WHERE status = 'ACTIVE' AND auto_renew = FALSE AND end_date <= NOW()`,
    expireSubscription,
  );
  if (expired) await invalidateSubscriptionDashboardCache();
  return expired;
}
