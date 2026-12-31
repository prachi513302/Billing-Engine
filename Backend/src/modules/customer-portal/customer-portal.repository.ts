import crypto from 'crypto';
import type { Pool, QueryResultRow } from 'pg';
import { ServiceUnavailableError } from '../../utils/app-error';
import type {
  CustomerInvoicesQuery,
  CustomerPaymentsQuery,
  UpdateCustomerProfileInput,
} from './customer-portal.validator';

export interface CustomerOverviewStats {
  totalSpent: number;
  currency: string;
  activeSubscriptions: number;
  activeTrials: number;
  totalPayments: number;
  successfulPayments: number;
  totalInvoices: number;
  pendingInvoices: number;
}

export interface CustomerPaymentItem {
  id: string;
  businessId: string;
  businessName: string;
  businessSlug: string | null;
  offeringId: string;
  offeringName: string;
  offeringType: string;
  billingPeriod: string | null;
  amount: number;
  currency: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  settlementStatus: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  accessEndsAt: string | null;
  paidAt: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface CustomerSubscriptionItem {
  id: string;
  source: 'PURCHASE' | 'TRIAL' | 'SUBSCRIPTION';
  businessId: string;
  businessName: string;
  businessSlug: string | null;
  name: string;
  type: 'SUBSCRIPTION' | 'FREE_TRIAL' | 'ONE_TIME';
  status: string;
  amount: number;
  currency: string;
  billingPeriod: string | null;
  startedAt: string;
  endsAt: string | null;
  autoRenew: boolean;
  reference: string | null;
  pendingChange?: { planName: string; status: string; effectiveDate: string | null } | null;
}

export interface CustomerInvoiceItem {
  id: string;
  invoiceNumber: string;
  source: 'INVOICE' | 'RECEIPT';
  businessId: string;
  businessName: string;
  businessSlug: string | null;
  description: string;
  status: string;
  currency: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  issuedAt: string;
  dueDate: string | null;
  paidAt: string | null;
  reference: string | null;
}

export interface CustomerProfileSettings {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  country: string | null;
  pincode: string | null;
  isEmailVerified: boolean;
  authProvider: string;
  status: string;
  createdAt: string;
  linkedBusinesses: Array<{
    id: string;
    name: string;
    slug: string | null;
    status: string;
  }>;
}

const toNumber = (value: unknown): number => {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num : 0;
};

const toIso = (value: unknown): string | null => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
};

function mapPaymentRow(row: QueryResultRow): CustomerPaymentItem {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    businessName: String(row.business_name ?? 'Business'),
    businessSlug: row.business_slug ? String(row.business_slug) : null,
    offeringId: String(row.offering_id),
    offeringName: String(row.offering_name),
    offeringType: String(row.offering_type),
    billingPeriod: row.billing_period ? String(row.billing_period) : null,
    amount: toNumber(row.amount),
    currency: String(row.currency ?? 'INR'),
    status: String(row.status) as 'PENDING' | 'SUCCESS' | 'FAILED',
    settlementStatus: String(row.settlement_status ?? 'NOT_STARTED'),
    razorpayOrderId: String(row.razorpay_order_id),
    razorpayPaymentId: row.razorpay_payment_id ? String(row.razorpay_payment_id) : null,
    accessEndsAt: toIso(row.access_ends_at),
    paidAt: toIso(row.paid_at),
    failureReason: row.failure_reason ? String(row.failure_reason) : null,
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
  };
}

export function createCustomerPortalRepository(pool: Pool | null) {
  function db(): Pool {
    if (!pool) {
      throw new ServiceUnavailableError(
        'Customer portal requires a PostgreSQL database.',
        'DATABASE_UNAVAILABLE',
      );
    }
    return pool;
  }

  async function getOverviewStats(userId: string): Promise<CustomerOverviewStats> {
    const [purchasesRes, trialsRes, subsRes, invoicesRes] = await Promise.all([
      db().query(
        `SELECT
           COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCESS'), 0) AS total_spent,
           COUNT(*)::int AS total_payments,
           COUNT(*) FILTER (WHERE status = 'SUCCESS')::int AS successful_payments,
           COUNT(*) FILTER (
             WHERE offering_type = 'SUBSCRIPTION'
               AND status = 'SUCCESS'
               AND (access_ends_at IS NULL OR access_ends_at > NOW())
           )::int AS active_sub_purchases,
           MAX(currency) AS currency
         FROM customer_purchases
         WHERE customer_id = $1 AND amount > 0`,
        [userId],
      ),
      db().query(
        `SELECT COUNT(*) FILTER (WHERE status = 'ACTIVE' AND ends_at > NOW())::int AS active_trials
         FROM customer_offering_trials
         WHERE customer_user_id = $1`,
        [userId],
      ),
      db().query(
        `SELECT COUNT(*) FILTER (WHERE s.status = 'ACTIVE')::int AS active_subs
         FROM subscriptions s
         JOIN customer_profiles cp ON cp.id = s.customer_id
         WHERE cp.user_id = $1`,
        [userId],
      ),
      db().query(
        `SELECT
           COUNT(*)::int AS total_invoices,
           COUNT(*) FILTER (WHERE i.status IN ('ISSUED', 'PARTIALLY_PAID', 'OVERDUE'))::int AS pending_invoices
         FROM invoices i
         JOIN subscriptions s ON s.id = i.subscription_id
         JOIN customer_profiles cp ON cp.id = s.customer_id
         WHERE cp.user_id = $1 AND i.status <> 'DRAFT'`,
        [userId],
      ),
    ]);

    const p = purchasesRes.rows[0] ?? {};
    const t = trialsRes.rows[0] ?? {};
    const s = subsRes.rows[0] ?? {};
    const inv = invoicesRes.rows[0] ?? {};
    const successfulPayments = Number(p.successful_payments ?? 0);

    return {
      totalSpent: toNumber(p.total_spent),
      currency: String(p.currency ?? 'INR'),
      activeSubscriptions: Number(p.active_sub_purchases ?? 0) + Number(s.active_subs ?? 0),
      activeTrials: Number(t.active_trials ?? 0),
      totalPayments: Number(p.total_payments ?? 0),
      successfulPayments,
      totalInvoices: Number(inv.total_invoices ?? 0) + successfulPayments,
      pendingInvoices: Number(inv.pending_invoices ?? 0),
    };
  }

  async function listPayments(
    userId: string,
    query: CustomerPaymentsQuery,
  ): Promise<{ items: CustomerPaymentItem[]; total: number; page: number; limit: number }> {
    const conditions: string[] = ['p.customer_id = $1', 'p.amount > 0'];
    const params: unknown[] = [userId];

    if (query.status !== 'ALL') {
      params.push(query.status);
      conditions.push(`p.status = $${params.length}`);
    }

    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      conditions.push(
        `(p.offering_name ILIKE $${idx} OR b.name ILIKE $${idx} OR p.razorpay_order_id ILIKE $${idx} OR COALESCE(p.razorpay_payment_id, '') ILIKE $${idx})`,
      );
    }

    const whereClause = conditions.join(' AND ');
    const offset = (query.page - 1) * query.limit;

    const [rowsRes, countRes] = await Promise.all([
      db().query(
        `SELECT p.*, b.name AS business_name, b.slug AS business_slug
         FROM customer_purchases p
         JOIN businesses b ON b.id = p.business_id
         WHERE ${whereClause}
         ORDER BY p.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, query.limit, offset],
      ),
      db().query(
        `SELECT COUNT(*)::int AS total
         FROM customer_purchases p
         JOIN businesses b ON b.id = p.business_id
         WHERE ${whereClause}`,
        params,
      ),
    ]);

    return {
      items: rowsRes.rows.map(mapPaymentRow),
      total: Number(countRes.rows[0]?.total ?? 0),
      page: query.page,
      limit: query.limit,
    };
  }

  async function listSubscriptions(userId: string): Promise<CustomerSubscriptionItem[]> {
    const [purchasesRes, trialsRes, formalSubsRes] = await Promise.all([
      db().query(
        `SELECT p.*, b.name AS business_name, b.slug AS business_slug,
                c.to_offering_name AS pending_plan, c.status AS pending_status,
                c.effective_date AS pending_date
         FROM customer_purchases p
         JOIN businesses b ON b.id = p.business_id
         LEFT JOIN customer_plan_changes c
           ON c.from_purchase_id = p.id AND c.status IN ('PENDING', 'AWAITING_PAYMENT')
         WHERE p.customer_id = $1
           AND p.status = 'SUCCESS'
           AND p.offering_type IN ('SUBSCRIPTION', 'ONE_TIME')
           -- Replaced plans and payments waiting for review give no access.
           AND p.replaced_by_purchase_id IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM customer_plan_changes r
             WHERE r.payment_purchase_id = p.id AND r.status IN ('NEEDS_RECONCILIATION', 'RESOLVED')
           )
         ORDER BY p.created_at DESC
         LIMIT 100`,
        [userId],
      ),
      db().query(
        `SELECT t.*, b.name AS business_name, b.slug AS business_slug
         FROM customer_offering_trials t
         JOIN businesses b ON b.id = t.business_id
         WHERE t.customer_user_id = $1
         ORDER BY t.created_at DESC
         LIMIT 100`,
        [userId],
      ),
      db().query(
        `SELECT s.*, b.name AS business_name, b.slug AS business_slug, pl.name AS plan_name
         FROM subscriptions s
         JOIN customer_profiles cp ON cp.id = s.customer_id
         JOIN businesses b ON b.id = s.business_id
         JOIN plans pl ON pl.id = s.plan_id
         WHERE cp.user_id = $1
         ORDER BY s.created_at DESC
         LIMIT 100`,
        [userId],
      ),
    ]);

    const items: CustomerSubscriptionItem[] = [];

    for (const row of formalSubsRes.rows) {
      items.push({
        id: String(row.id),
        source: 'SUBSCRIPTION',
        businessId: String(row.business_id),
        businessName: String(row.business_name ?? 'Business'),
        businessSlug: row.business_slug ? String(row.business_slug) : null,
        name: String(row.plan_name ?? 'Subscription Plan'),
        type: 'SUBSCRIPTION',
        status: String(row.status),
        amount: toNumber(row.amount),
        currency: String(row.currency ?? 'INR'),
        billingPeriod: row.billing_cycle ? String(row.billing_cycle) : null,
        startedAt: toIso(row.start_date) ?? toIso(row.created_at) ?? new Date().toISOString(),
        endsAt: toIso(row.end_date ?? row.next_billing_date),
        autoRenew: Boolean(row.auto_renew),
        reference: row.subscription_number ? String(row.subscription_number) : null,
      });
    }

    const nowMs = Date.now();

    for (const row of purchasesRes.rows) {
      const accessEnds = toIso(row.access_ends_at);
      const isExpired = accessEnds ? new Date(accessEnds).getTime() <= nowMs : false;
      const offeringType = String(row.offering_type);
      const status = isExpired ? 'EXPIRED' : 'ACTIVE';

      items.push({
        id: String(row.id),
        source: 'PURCHASE',
        businessId: String(row.business_id),
        businessName: String(row.business_name ?? 'Business'),
        businessSlug: row.business_slug ? String(row.business_slug) : null,
        name: String(row.offering_name),
        type: offeringType === 'ONE_TIME' ? 'ONE_TIME' : 'SUBSCRIPTION',
        status,
        amount: toNumber(row.amount),
        currency: String(row.currency ?? 'INR'),
        billingPeriod: row.billing_period ? String(row.billing_period) : null,
        startedAt: toIso(row.paid_at ?? row.created_at) ?? new Date().toISOString(),
        endsAt: accessEnds,
        autoRenew: false,
        reference: row.razorpay_payment_id ? String(row.razorpay_payment_id) : String(row.razorpay_order_id),
        pendingChange: row.pending_plan
          ? {
              planName: String(row.pending_plan),
              status: String(row.pending_status),
              effectiveDate: toIso(row.pending_date),
            }
          : null,
      });
    }

    for (const row of trialsRes.rows) {
      const endsAt = toIso(row.ends_at);
      const rawStatus = String(row.status);
      const effectiveStatus =
        rawStatus === 'ACTIVE' && endsAt && new Date(endsAt).getTime() <= nowMs
          ? 'EXPIRED'
          : rawStatus;

      items.push({
        id: String(row.id),
        source: 'TRIAL',
        businessId: String(row.business_id),
        businessName: String(row.business_name ?? 'Business'),
        businessSlug: row.business_slug ? String(row.business_slug) : null,
        name: String(row.offering_name_snapshot),
        type: 'FREE_TRIAL',
        status: effectiveStatus,
        amount: 0,
        currency: 'INR',
        billingPeriod: `${row.trial_days ?? 14}-day trial`,
        startedAt: toIso(row.started_at ?? row.created_at) ?? new Date().toISOString(),
        endsAt,
        autoRenew: false,
        reference: null,
      });
    }

    items.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
    return items;
  }

  async function listInvoices(
    userId: string,
    query: CustomerInvoicesQuery,
  ): Promise<{ items: CustomerInvoiceItem[]; total: number; page: number; limit: number }> {
    const [formalRes, receiptRes] = await Promise.all([
      db().query(
        `SELECT i.*, b.name AS business_name, b.slug AS business_slug,
                COALESCE(pl.name, 'Subscription Invoice') AS description
         FROM invoices i
         JOIN subscriptions s ON s.id = i.subscription_id
         JOIN customer_profiles cp ON cp.id = s.customer_id
         JOIN businesses b ON b.id = i.business_id
         LEFT JOIN plans pl ON pl.id = s.plan_id
         WHERE cp.user_id = $1 AND i.status <> 'DRAFT'
         ORDER BY i.invoice_date DESC
         LIMIT 200`,
        [userId],
      ),
      db().query(
        `SELECT p.*, b.name AS business_name, b.slug AS business_slug
         FROM customer_purchases p
         JOIN businesses b ON b.id = p.business_id
         WHERE p.customer_id = $1 AND p.status = 'SUCCESS' AND p.amount > 0
         ORDER BY COALESCE(p.paid_at, p.created_at) DESC
         LIMIT 200`,
        [userId],
      ),
    ]);

    const combined: CustomerInvoiceItem[] = [];

    for (const row of formalRes.rows) {
      combined.push({
        id: String(row.id),
        invoiceNumber: String(row.invoice_number),
        source: 'INVOICE',
        businessId: String(row.business_id),
        businessName: String(row.business_name ?? 'Business'),
        businessSlug: row.business_slug ? String(row.business_slug) : null,
        description: String(row.description),
        status: String(row.status),
        currency: String(row.currency ?? 'INR'),
        subtotal: toNumber(row.subtotal),
        taxAmount: toNumber(row.tax_amount),
        totalAmount: toNumber(row.total_amount),
        paidAmount: toNumber(row.paid_amount),
        balanceDue: toNumber(row.balance_due),
        issuedAt: toIso(row.issued_at ?? row.invoice_date ?? row.created_at) ?? new Date().toISOString(),
        dueDate: toIso(row.due_date),
        paidAt: toIso(row.paid_at),
        reference: row.billing_event_key ? String(row.billing_event_key) : null,
      });
    }

    for (const row of receiptRes.rows) {
      const amount = toNumber(row.amount);
      const shortId = String(row.id).replace(/-/g, '').slice(0, 8).toUpperCase();
      combined.push({
        id: String(row.id),
        invoiceNumber: `RCP-${shortId}`,
        source: 'RECEIPT',
        businessId: String(row.business_id),
        businessName: String(row.business_name ?? 'Business'),
        businessSlug: row.business_slug ? String(row.business_slug) : null,
        description: String(row.offering_name),
        status: 'PAID',
        currency: String(row.currency ?? 'INR'),
        subtotal: amount,
        taxAmount: 0,
        totalAmount: amount,
        paidAmount: amount,
        balanceDue: 0,
        issuedAt: toIso(row.paid_at ?? row.created_at) ?? new Date().toISOString(),
        dueDate: null,
        paidAt: toIso(row.paid_at ?? row.created_at),
        reference: row.razorpay_payment_id ? String(row.razorpay_payment_id) : String(row.razorpay_order_id),
      });
    }

    combined.sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());

    const searchLower = query.search.toLowerCase();
    const filtered = combined.filter((item) => {
      if (query.status !== 'ALL' && item.status !== query.status) {
        return false;
      }
      if (searchLower) {
        const hay = `${item.invoiceNumber} ${item.businessName} ${item.description} ${item.reference ?? ''}`.toLowerCase();
        return hay.includes(searchLower);
      }
      return true;
    });

    const start = (query.page - 1) * query.limit;
    return {
      items: filtered.slice(start, start + query.limit),
      total: filtered.length,
      page: query.page,
      limit: query.limit,
    };
  }

  async function getProfileSettings(userId: string): Promise<CustomerProfileSettings | null> {
    const [userRes, bizRes] = await Promise.all([
      db().query(
        `SELECT u.id, u.full_name, u.email, u.phone_number, u.is_email_verified,
                u.auth_provider, u.status, u.created_at,
                cp.country, cp.pincode
         FROM users u
         LEFT JOIN customer_profiles cp ON cp.user_id = u.id
         WHERE u.id = $1`,
        [userId],
      ),
      db().query(
        `SELECT DISTINCT b.id, b.name, b.slug, b.status
         FROM businesses b
         WHERE b.id IN (
           SELECT business_id FROM storefront_customers WHERE user_id = $1
           UNION
           SELECT business_id FROM customer_profiles WHERE user_id = $1 AND business_id IS NOT NULL
           UNION
           SELECT business_id FROM customer_purchases WHERE customer_id = $1
         )
         ORDER BY b.name ASC`,
        [userId],
      ),
    ]);

    const row = userRes.rows[0];
    if (!row) return null;

    return {
      id: String(row.id),
      fullName: String(row.full_name),
      email: String(row.email),
      phoneNumber: String(row.phone_number ?? ''),
      country: row.country ? String(row.country) : null,
      pincode: row.pincode ? String(row.pincode) : null,
      isEmailVerified: Boolean(row.is_email_verified),
      authProvider: String(row.auth_provider ?? 'LOCAL'),
      status: String(row.status ?? 'ACTIVE'),
      createdAt: toIso(row.created_at) ?? new Date().toISOString(),
      linkedBusinesses: bizRes.rows.map((b) => ({
        id: String(b.id),
        name: String(b.name),
        slug: b.slug ? String(b.slug) : null,
        status: String(b.status),
      })),
    };
  }

  async function updateProfileSettings(
    userId: string,
    input: UpdateCustomerProfileInput,
  ): Promise<CustomerProfileSettings | null> {
    const client = await db().connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE users
         SET full_name = $2, phone_number = $3, updated_at = NOW()
         WHERE id = $1`,
        [userId, input.fullName, input.phoneNumber],
      );
      await client.query(
        `INSERT INTO customer_profiles (id, user_id, country, pincode, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, 'ACTIVE', NOW(), NOW())
         ON CONFLICT (user_id) DO UPDATE
           SET country = EXCLUDED.country,
               pincode = EXCLUDED.pincode,
               updated_at = NOW()`,
        [
          crypto.randomUUID(),
          userId,
          input.country || null,
          input.pincode || null,
        ],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    return getProfileSettings(userId);
  }

  return {
    getOverviewStats,
    listPayments,
    listSubscriptions,
    listInvoices,
    getProfileSettings,
    updateProfileSettings,
  };
}

export type CustomerPortalRepository = ReturnType<typeof createCustomerPortalRepository>;
