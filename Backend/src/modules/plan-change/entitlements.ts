/** What a business's own BillSphere plan allows: staff seats and customers. */
import type { RequestHandler } from 'express';
import type { Pool } from 'pg';
import { ForbiddenError } from '../../utils/app-error';
import { createAuthenticateMiddleware } from '../auth/middlewares/auth.middleware';
import type { TokenService } from '../auth/services/token.service';

async function activePlan(pool: Pool, businessId: string) {
  const res = await pool.query<{ max_users: number | null; max_clients: number | null }>(
    `SELECT p.max_users, p.max_clients
     FROM subscriptions s JOIN plans p ON p.id = s.plan_id
     WHERE s.business_id = $1 AND s.customer_id IS NULL AND s.status = 'ACTIVE'
       AND (s.end_date IS NULL OR s.end_date > NOW())
     ORDER BY s.created_at DESC LIMIT 1`,
    [businessId],
  );
  return res.rows[0] ?? null;
}

/** Staff need an active plan; the owner and the longest-serving members take the seats. */
export async function assertStaffAllowed(pool: Pool, businessId: string, userId: string): Promise<void> {
  const plan = await activePlan(pool, businessId);
  if (!plan) {
    throw new ForbiddenError(
      'Your business has no active plan. Ask the owner to renew it.',
      'SUBSCRIPTION_REQUIRED',
    );
  }
  if (plan.max_users === null) return;

  const res = await pool.query<{ user_id: string }>(
    `SELECT user_id FROM business_members
     WHERE business_id = $1 AND is_active AND role <> 'OWNER'
     ORDER BY created_at, id LIMIT $2`,
    [businessId, Math.max(plan.max_users - 1, 0)],
  );
  if (!res.rows.some((row) => row.user_id === userId)) {
    throw new ForbiddenError("Your business's plan has no seat for you.", 'USER_LIMIT_REACHED');
  }
}

/**
 * Only new customers are limited. A business with no active plan keeps its
 * website working as before.
 */
export async function assertCustomerCapacity(
  pool: Pool,
  businessId: string,
  userId: string | null,
): Promise<void> {
  const plan = await activePlan(pool, businessId);
  if (!plan || plan.max_clients === null) return;

  const res = await pool.query<{ total: number; known: boolean }>(
    `SELECT COUNT(*)::int AS total, COALESCE(BOOL_OR(user_id = $2::uuid), FALSE) AS known
     FROM storefront_customers WHERE business_id = $1`,
    [businessId, userId],
  );
  const { total, known } = res.rows[0];
  if (!known && total >= plan.max_clients) {
    throw new ForbiddenError(
      'This business cannot accept new customers right now. Please contact them.',
      'CUSTOMER_LIMIT_REACHED',
    );
  }
}

/** Runs ahead of every business route and checks staff on each request. */
export function createStaffGate(pool: Pool | null, tokenService: TokenService): RequestHandler {
  const authenticate = createAuthenticateMiddleware(tokenService);
  return (req, res, next) => {
    if (!pool) return next();
    // Requests without a valid token are left to the router's own authentication.
    authenticate(req, res, (error?: unknown) => {
      const auth = req.auth;
      if (error || !auth || auth.role !== 'BUSINESS_MEMBER' || !auth.businessId) return next();
      assertStaffAllowed(pool, auth.businessId, auth.userId).then(() => next(), next);
    });
  };
}
