import type { Pool, QueryResultRow } from 'pg';
import type {
  BusinessNotificationItemDto,
  CustomerActivityItemDto,
  DashboardBusinessProfileDto,
  InvoiceStatusBucket,
  PaymentStatus,
  RecentInvoiceItemDto,
  RecentPaymentItemDto,
} from './dashboard.types';

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? roundMoney(num) : 0;
}

function toInt(val: unknown): number {
  const num = Math.trunc(Number(val));
  return Number.isFinite(num) ? num : 0;
}

function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.length > 0) {
    const dt = new Date(val);
    if (!Number.isNaN(dt.getTime())) return dt.toISOString();
  }
  return new Date().toISOString();
}

function toNullableIso(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  const dt = val instanceof Date ? val : new Date(String(val));
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

/**
 * Classifies an invoice row into mutually exclusive dashboard status buckets.
 */
const EFFECTIVE_INVOICE_STATUS_SQL = `
  CASE
    WHEN status = 'PAID' THEN 'PAID'
    WHEN status = 'CANCELLED' THEN 'CANCELLED'
    WHEN status = 'DRAFT' THEN 'DRAFT'
    WHEN status = 'OVERDUE' OR (status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID') AND due_date < NOW()) THEN 'OVERDUE'
    ELSE 'PENDING'
  END
`;

export interface OverviewRawData {
  currency: string;
  business: DashboardBusinessProfileDto | null;
  totalRevenue: number;
  totalInvoices: number;
  paidInvoices: number;
  pendingInvoices: number;
  overdueInvoices: number;
  draftInvoices: number;
  cancelledInvoices: number;
  totalCustomers: number;
}

export interface SubscriptionRawRow {
  id: string;
  subscriptionNumber: string;
  planId: string;
  planName: string;
  planDisplayName: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  amount: number;
  currency: string;
  status: 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED';
  startDate: Date;
  endDate: Date | null;
  nextBillingDate: Date | null;
  autoRenew: boolean;
}

export interface RevenueBucketRow {
  bucketDate: Date;
  revenue: number;
}

export interface InvoiceStatusRawRow {
  status: InvoiceStatusBucket;
  count: number;
  amount: number;
}

export interface InvoiceGenerationBucketRow {
  bucketDate: Date;
  total: number;
  paid: number;
  pending: number;
  overdue: number;
}

export interface PaymentStatusRawRow {
  status: PaymentStatus;
  count: number;
  amount: number;
}

export interface PaymentTrendBucketRow {
  bucketDate: Date;
  successful: number;
  pending: number;
  failed: number;
  refunded: number;
}

export interface BusinessDashboardRepository {
  getConfiguredCurrency(): Promise<string>;
  getOverview(businessId: string): Promise<OverviewRawData>;
  getRevenueSeries(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
    granularity: 'day' | 'month',
  ): Promise<RevenueBucketRow[]>;
  getInvoiceStatusBreakdown(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<InvoiceStatusRawRow[]>;
  getInvoiceGenerationSeries(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
    granularity: 'day' | 'month',
  ): Promise<InvoiceGenerationBucketRow[]>;
  getPaymentStatusBreakdown(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<PaymentStatusRawRow[]>;
  getPaymentTrendSeries(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
    granularity: 'day' | 'month',
  ): Promise<PaymentTrendBucketRow[]>;
  getRecentInvoices(businessId: string, limit: number): Promise<RecentInvoiceItemDto[]>;
  getRecentPayments(businessId: string, limit: number): Promise<RecentPaymentItemDto[]>;
  getRecentCustomerActivity(
    businessId: string,
    limit: number,
  ): Promise<CustomerActivityItemDto[]>;
  getCurrentSubscription(businessId: string): Promise<SubscriptionRawRow | null>;
  getAuthorizedNotifications(
    businessId: string,
    userEmail: string,
    limit: number,
  ): Promise<{ notifications: BusinessNotificationItemDto[]; unreadCount: number }>;
  markNotificationRead(
    businessId: string,
    userEmail: string,
    notificationId: string,
  ): Promise<boolean>;
  markAllNotificationsRead(businessId: string, userEmail: string): Promise<number>;
}

const REFERENCE_KEYS = ['invoiceNumber', 'subscriptionNumber', 'transactionId', 'refundNumber'];

function toNotificationTitle(row: QueryResultRow): string {
  const subject = typeof row.subject === 'string' ? row.subject.trim() : '';
  if (subject) return subject;
  const rawType = String(row.type ?? 'NOTIFICATION').replace(/_/g, ' ').toLowerCase();
  return rawType.charAt(0).toUpperCase() + rawType.slice(1);
}

function mapNotificationRow(row: QueryResultRow): BusinessNotificationItemDto {
  const payload =
    row.payload && typeof row.payload === 'object'
      ? (row.payload as Record<string, unknown>)
      : {};
  const refKey = REFERENCE_KEYS.find((key) => typeof payload[key] === 'string');
  const reference =
    typeof payload.reference === 'string'
      ? payload.reference
      : refKey
        ? String(payload[refKey])
        : null;
  const outcome =
    payload.outcome === 'FAILED' || String(row.status).toUpperCase() === 'FAILED'
      ? 'FAILED'
      : 'SENT';
  const message =
    typeof payload.message === 'string' && payload.message.trim()
      ? payload.message.trim()
      : outcome === 'FAILED'
        ? 'Delivery failed for this notification.'
        : 'Notification delivered.';

  return {
    id: String(row.id),
    type: String(row.type),
    channel: String(row.channel),
    title: toNotificationTitle(row),
    message,
    reference,
    outcome,
    isRead: row.read_at !== null && row.read_at !== undefined,
    readAt: toNullableIso(row.read_at),
    createdAt: toIso(row.created_at),
  };
}

export function createBusinessDashboardRepository(
  pool: Pool | null,
): BusinessDashboardRepository {
  async function getConfiguredCurrency(): Promise<string> {
    if (!pool) return 'INR';
    const res = await pool.query(
      `SELECT default_currency FROM invoice_settings WHERE id = 'default' LIMIT 1`,
    );
    const raw = res.rows[0]?.default_currency;
    return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim().toUpperCase() : 'INR';
  }

  async function getOverview(businessId: string): Promise<OverviewRawData> {
    const currency = await getConfiguredCurrency();
    if (!pool) {
      return {
        currency,
        business: null,
        totalRevenue: 0,
        totalInvoices: 0,
        paidInvoices: 0,
        pendingInvoices: 0,
        overdueInvoices: 0,
        draftInvoices: 0,
        cancelledInvoices: 0,
        totalCustomers: 0,
      };
    }

    const [businessRes, invoiceRes, paymentRes, customerRes] = await Promise.all([
      pool.query(
        `
        SELECT id, name, email, phone, business_type, country, state, city, address, gstin, status
        FROM businesses
        WHERE id = $1
        LIMIT 1
        `,
        [businessId],
      ),
      pool.query(
        `
        SELECT
          COUNT(*)::int AS total_invoices,
          COUNT(*) FILTER (WHERE (${EFFECTIVE_INVOICE_STATUS_SQL}) = 'PAID')::int AS paid_invoices,
          COUNT(*) FILTER (WHERE (${EFFECTIVE_INVOICE_STATUS_SQL}) = 'PENDING')::int AS pending_invoices,
          COUNT(*) FILTER (WHERE (${EFFECTIVE_INVOICE_STATUS_SQL}) = 'OVERDUE')::int AS overdue_invoices,
          COUNT(*) FILTER (WHERE (${EFFECTIVE_INVOICE_STATUS_SQL}) = 'DRAFT')::int AS draft_invoices,
          COUNT(*) FILTER (WHERE (${EFFECTIVE_INVOICE_STATUS_SQL}) = 'CANCELLED')::int AS cancelled_invoices
        FROM invoices
        WHERE business_id = $1
        `,
        [businessId],
      ),
      pool.query(
        `
        SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCESS'), 0) AS total_revenue
        FROM customer_purchases
        WHERE business_id = $1
        `,
        [businessId],
      ),
      pool.query(
        `
        SELECT COUNT(*)::int AS total_customers
        FROM (
          SELECT user_id FROM customer_profiles WHERE business_id = $1
          UNION
          SELECT user_id FROM storefront_customers WHERE business_id = $1
        ) customers
        `,
        [businessId],
      ),
    ]);

    const bRow = businessRes.rows[0];
    const business: DashboardBusinessProfileDto | null = bRow
      ? {
          id: String(bRow.id),
          name: String(bRow.name),
          email: String(bRow.email),
          phone: String(bRow.phone ?? ''),
          businessType: String(bRow.business_type ?? ''),
          country: String(bRow.country ?? ''),
          state: String(bRow.state ?? ''),
          city: String(bRow.city ?? ''),
          address: String(bRow.address ?? ''),
          gstin: bRow.gstin ? String(bRow.gstin) : null,
          status: String(bRow.status ?? 'ACTIVE'),
        }
      : null;

    const inv = invoiceRes.rows[0] ?? {};
    const pay = paymentRes.rows[0] ?? {};
    const cust = customerRes.rows[0] ?? {};

    return {
      currency,
      business,
      totalRevenue: toNumber(pay.total_revenue),
      totalInvoices: toInt(inv.total_invoices),
      paidInvoices: toInt(inv.paid_invoices),
      pendingInvoices: toInt(inv.pending_invoices),
      overdueInvoices: toInt(inv.overdue_invoices),
      draftInvoices: toInt(inv.draft_invoices),
      cancelledInvoices: toInt(inv.cancelled_invoices),
      totalCustomers: toInt(cust.total_customers),
    };
  }

  async function getRevenueSeries(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
    granularity: 'day' | 'month',
  ): Promise<RevenueBucketRow[]> {
    if (!pool) return [];
    const truncUnit = granularity === 'day' ? 'day' : 'month';
    const interval = granularity === 'day' ? '1 day' : '1 month';

    const res = await pool.query(
      `
      WITH buckets AS (
        SELECT generate_series(
          DATE_TRUNC($2::text, $3::timestamptz AT TIME ZONE 'UTC'),
          DATE_TRUNC($2::text, $4::timestamptz AT TIME ZONE 'UTC'),
          $5::interval
        ) AS bucket_date
      )
      SELECT
        b.bucket_date,
        COALESCE(SUM(p.amount), 0) AS revenue
      FROM buckets b
      LEFT JOIN customer_purchases p
        ON p.business_id = $1
        AND p.status = 'SUCCESS'
        AND DATE_TRUNC($2::text, COALESCE(p.paid_at, p.created_at) AT TIME ZONE 'UTC') = b.bucket_date
      GROUP BY b.bucket_date
      ORDER BY b.bucket_date ASC
      `,
      [businessId, truncUnit, startUtc.toISOString(), endUtc.toISOString(), interval],
    );

    return res.rows.map((row) => ({
      bucketDate:
        row.bucket_date instanceof Date ? row.bucket_date : new Date(String(row.bucket_date)),
      revenue: toNumber(row.revenue),
    }));
  }

  async function getInvoiceStatusBreakdown(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<InvoiceStatusRawRow[]> {
    if (!pool) return [];

    const res = await pool.query(
      `
      SELECT
        (${EFFECTIVE_INVOICE_STATUS_SQL}) AS effective_status,
        COUNT(*)::int AS count,
        COALESCE(SUM(total_amount), 0) AS amount
      FROM invoices
      WHERE business_id = $1
        AND invoice_date >= $2::timestamptz
        AND invoice_date <= $3::timestamptz
      GROUP BY effective_status
      `,
      [businessId, startUtc.toISOString(), endUtc.toISOString()],
    );

    return res.rows.map((row) => ({
      status: String(row.effective_status) as InvoiceStatusBucket,
      count: toInt(row.count),
      amount: toNumber(row.amount),
    }));
  }

  async function getInvoiceGenerationSeries(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
    granularity: 'day' | 'month',
  ): Promise<InvoiceGenerationBucketRow[]> {
    if (!pool) return [];
    const truncUnit = granularity === 'day' ? 'day' : 'month';
    const interval = granularity === 'day' ? '1 day' : '1 month';

    const res = await pool.query(
      `
      WITH buckets AS (
        SELECT generate_series(
          DATE_TRUNC($2::text, $3::timestamptz AT TIME ZONE 'UTC'),
          DATE_TRUNC($2::text, $4::timestamptz AT TIME ZONE 'UTC'),
          $5::interval
        ) AS bucket_date
      ),
      classified AS (
        SELECT
          DATE_TRUNC($2::text, invoice_date AT TIME ZONE 'UTC') AS bucket_date,
          (${EFFECTIVE_INVOICE_STATUS_SQL}) AS effective_status
        FROM invoices
        WHERE business_id = $1
          AND invoice_date >= $3::timestamptz
          AND invoice_date <= $4::timestamptz
      )
      SELECT
        b.bucket_date,
        COUNT(c.effective_status)::int AS total,
        COUNT(c.effective_status) FILTER (WHERE c.effective_status = 'PAID')::int AS paid,
        COUNT(c.effective_status) FILTER (WHERE c.effective_status = 'PENDING')::int AS pending,
        COUNT(c.effective_status) FILTER (WHERE c.effective_status = 'OVERDUE')::int AS overdue
      FROM buckets b
      LEFT JOIN classified c ON c.bucket_date = b.bucket_date
      GROUP BY b.bucket_date
      ORDER BY b.bucket_date ASC
      `,
      [businessId, truncUnit, startUtc.toISOString(), endUtc.toISOString(), interval],
    );

    return res.rows.map((row) => ({
      bucketDate:
        row.bucket_date instanceof Date ? row.bucket_date : new Date(String(row.bucket_date)),
      total: toInt(row.total),
      paid: toInt(row.paid),
      pending: toInt(row.pending),
      overdue: toInt(row.overdue),
    }));
  }

  async function getPaymentStatusBreakdown(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<PaymentStatusRawRow[]> {
    if (!pool) return [];

    const res = await pool.query(
      `
      SELECT
        UPPER(status) AS status,
        COUNT(*)::int AS count,
        COALESCE(SUM(amount), 0) AS amount
      FROM customer_purchases
      WHERE business_id = $1
        AND COALESCE(paid_at, created_at) >= $2::timestamptz
        AND COALESCE(paid_at, created_at) <= $3::timestamptz
      GROUP BY UPPER(status)
      `,
      [businessId, startUtc.toISOString(), endUtc.toISOString()],
    );

    return res.rows.map((row) => ({
      status: String(row.status) as PaymentStatus,
      count: toInt(row.count),
      amount: toNumber(row.amount),
    }));
  }

  async function getPaymentTrendSeries(
    businessId: string,
    startUtc: Date,
    endUtc: Date,
    granularity: 'day' | 'month',
  ): Promise<PaymentTrendBucketRow[]> {
    if (!pool) return [];
    const truncUnit = granularity === 'day' ? 'day' : 'month';
    const interval = granularity === 'day' ? '1 day' : '1 month';

    const res = await pool.query(
      `
      WITH buckets AS (
        SELECT generate_series(
          DATE_TRUNC($2::text, $3::timestamptz AT TIME ZONE 'UTC'),
          DATE_TRUNC($2::text, $4::timestamptz AT TIME ZONE 'UTC'),
          $5::interval
        ) AS bucket_date
      )
      SELECT
        b.bucket_date,
        COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'SUCCESS'), 0) AS successful,
        COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'PENDING'), 0) AS pending,
        COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'FAILED'), 0) AS failed,
        0 AS refunded
      FROM buckets b
      LEFT JOIN customer_purchases p
        ON p.business_id = $1
        AND DATE_TRUNC($2::text, COALESCE(p.paid_at, p.created_at) AT TIME ZONE 'UTC') = b.bucket_date
      GROUP BY b.bucket_date
      ORDER BY b.bucket_date ASC
      `,
      [businessId, truncUnit, startUtc.toISOString(), endUtc.toISOString(), interval],
    );

    return res.rows.map((row) => ({
      bucketDate:
        row.bucket_date instanceof Date ? row.bucket_date : new Date(String(row.bucket_date)),
      successful: toNumber(row.successful),
      pending: toNumber(row.pending),
      failed: toNumber(row.failed),
      refunded: toNumber(row.refunded),
    }));
  }

  async function getRecentInvoices(
    businessId: string,
    limit: number,
  ): Promise<RecentInvoiceItemDto[]> {
    if (!pool) return [];
    const safeLimit = Math.min(Math.max(Math.trunc(limit) || 8, 1), 25);

    const res = await pool.query(
      `
      SELECT
        id,
        invoice_number,
        status,
        (${EFFECTIVE_INVOICE_STATUS_SQL}) AS effective_status,
        total_amount,
        paid_amount,
        balance_due,
        currency,
        invoice_date,
        due_date,
        created_at
      FROM invoices
      WHERE business_id = $1
      ORDER BY invoice_date DESC, created_at DESC
      LIMIT $2
      `,
      [businessId, safeLimit],
    );

    return res.rows.map((row) => ({
      id: String(row.id),
      invoiceNumber: String(row.invoice_number),
      status: String(row.status),
      effectiveStatus: String(row.effective_status) as InvoiceStatusBucket,
      totalAmount: toNumber(row.total_amount),
      paidAmount: toNumber(row.paid_amount),
      balanceDue: toNumber(row.balance_due),
      currency: String(row.currency || 'INR'),
      invoiceDate: toIso(row.invoice_date),
      dueDate: toIso(row.due_date),
      createdAt: toIso(row.created_at),
    }));
  }

  async function getRecentPayments(
    businessId: string,
    limit: number,
  ): Promise<RecentPaymentItemDto[]> {
    if (!pool) return [];
    const safeLimit = Math.min(Math.max(Math.trunc(limit) || 8, 1), 25);

    const res = await pool.query(
      `
      SELECT
        p.id,
        COALESCE(p.razorpay_payment_id, p.razorpay_order_id) AS transaction_id,
        p.offering_name || ' · ' || u.full_name AS plan_name,
        p.amount,
        0 AS refunded_amount,
        p.currency,
        'RAZORPAY' AS payment_method,
        p.status,
        COALESCE(p.paid_at, p.created_at) AS payment_date
      FROM customer_purchases p
      JOIN users u ON u.id = p.customer_id
      WHERE p.business_id = $1
      ORDER BY COALESCE(p.paid_at, p.created_at) DESC
      LIMIT $2
      `,
      [businessId, safeLimit],
    );

    return res.rows.map((row) => {
      const status = String(row.status) as PaymentStatus;
      const amount = toNumber(row.amount);
      const refundedAmount = toNumber(row.refunded_amount);
      const netAmount =
        status === 'SUCCESS' ? roundMoney(Math.max(amount - refundedAmount, 0)) : 0;

      return {
        id: String(row.id),
        transactionId: String(row.transaction_id),
        planName: String(row.plan_name),
        amount,
        refundedAmount,
        netAmount,
        currency: String(row.currency || 'INR'),
        paymentMethod: row.payment_method ? String(row.payment_method) : null,
        status,
        paymentDate: toIso(row.payment_date),
      };
    });
  }

  async function getRecentCustomerActivity(
    businessId: string,
    limit: number,
  ): Promise<CustomerActivityItemDto[]> {
    if (!pool) return [];
    const safeLimit = Math.min(Math.max(Math.trunc(limit) || 8, 1), 25);

    const res = await pool.query(
      `
      SELECT * FROM (
        SELECT
          cp.id::text AS id,
          'CUSTOMER_JOINED'::text AS activity_type,
          COALESCE(u.full_name, u.email, 'Customer') AS name,
          COALESCE(u.email, '') AS email,
          cp.status::text AS status,
          cp.created_at AS occurred_at
        FROM customer_profiles cp
        JOIN users u ON u.id = cp.user_id
        WHERE cp.business_id = $1

        UNION ALL

        SELECT sc.id::text, 'CUSTOMER_JOINED', u.full_name, u.email, sc.status::text, sc.created_at
        FROM storefront_customers sc
        JOIN users u ON u.id = sc.user_id
        WHERE sc.business_id = $1
          AND NOT EXISTS (
            SELECT 1 FROM customer_profiles cp
            WHERE cp.business_id = sc.business_id AND cp.user_id = sc.user_id
          )

        UNION ALL

        SELECT p.id::text, 'PURCHASE', u.full_name, p.offering_name, p.status::text,
               COALESCE(p.paid_at, p.created_at)
        FROM customer_purchases p
        JOIN users u ON u.id = p.customer_id
        WHERE p.business_id = $1 AND p.status = 'SUCCESS'

        UNION ALL

        SELECT t.id::text, 'TRIAL_STARTED', u.full_name, t.offering_name_snapshot, t.status::text,
               t.created_at
        FROM customer_offering_trials t
        JOIN users u ON u.id = t.customer_user_id
        WHERE t.business_id = $1

        UNION ALL

        SELECT
          bi.id::text AS id,
          CASE
            WHEN bi.status = 'ACCEPTED' THEN 'INVITATION_ACCEPTED'
            ELSE 'INVITATION_SENT'
          END AS activity_type,
          COALESCE(NULLIF(TRIM(bi.full_name), ''), bi.email) AS name,
          bi.email AS email,
          bi.status::text AS status,
          COALESCE(bi.accepted_at, bi.created_at) AS occurred_at
        FROM business_invitations bi
        WHERE bi.business_id = $1
      ) activity
      ORDER BY occurred_at DESC
      LIMIT $2
      `,
      [businessId, safeLimit],
    );

    return res.rows.map((row) => ({
      id: String(row.id),
      activityType: String(row.activity_type) as CustomerActivityItemDto['activityType'],
      name: String(row.name),
      email: String(row.email),
      status: String(row.status),
      occurredAt: toIso(row.occurred_at),
    }));
  }

  async function getCurrentSubscription(businessId: string): Promise<SubscriptionRawRow | null> {
    if (!pool) return null;

    const res = await pool.query(
      `
      SELECT
        s.id,
        s.subscription_number,
        s.plan_id,
        p.name AS plan_name,
        COALESCE(NULLIF(TRIM(p.display_name), ''), p.name) AS plan_display_name,
        s.billing_cycle,
        s.amount,
        s.currency,
        s.status,
        s.start_date,
        s.end_date,
        s.next_billing_date,
        s.auto_renew
      FROM subscriptions s
      JOIN plans p ON p.id = s.plan_id
      WHERE s.business_id = $1
        AND s.customer_id IS NULL
      ORDER BY
        CASE s.status
          WHEN 'ACTIVE' THEN 0
          WHEN 'PENDING' THEN 1
          WHEN 'EXPIRED' THEN 2
          ELSE 3
        END,
        s.created_at DESC
      LIMIT 1
      `,
      [businessId],
    );

    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    return {
      id: String(row.id),
      subscriptionNumber: String(row.subscription_number ?? ''),
      planId: String(row.plan_id),
      planName: String(row.plan_name),
      planDisplayName: String(row.plan_display_name),
      billingCycle: String(row.billing_cycle).toUpperCase() === 'YEARLY' ? 'YEARLY' : 'MONTHLY',
      amount: toNumber(row.amount),
      currency: String(row.currency || 'INR'),
      status: String(row.status).toUpperCase() as SubscriptionRawRow['status'],
      startDate: row.start_date instanceof Date ? row.start_date : new Date(String(row.start_date)),
      endDate: row.end_date
        ? row.end_date instanceof Date
          ? row.end_date
          : new Date(String(row.end_date))
        : null,
      nextBillingDate: row.next_billing_date
        ? row.next_billing_date instanceof Date
          ? row.next_billing_date
          : new Date(String(row.next_billing_date))
        : null,
      autoRenew: Boolean(row.auto_renew),
    };
  }

  /**
   * Only returns notifications sent to the authenticated user or their business email,
   * and strictly excludes Super Admin internal notifications (ADMIN_*).
   */
  async function getAuthorizedNotifications(
    businessId: string,
    userEmail: string,
    limit: number,
  ): Promise<{ notifications: BusinessNotificationItemDto[]; unreadCount: number }> {
    if (!pool) return { notifications: [], unreadCount: 0 };
    const safeLimit = Math.min(Math.max(Math.trunc(limit) || 10, 1), 25);
    const normalizedEmail = userEmail.trim().toLowerCase();

    const scopeWhere = `
      type NOT LIKE 'ADMIN_%'
      AND (
        LOWER(TRIM(recipient_email)) = $2
        OR LOWER(TRIM(recipient_email)) = (
          SELECT LOWER(TRIM(email)) FROM businesses WHERE id = $1 LIMIT 1
        )
      )
    `;

    const [listRes, unreadRes] = await Promise.all([
      pool.query(
        `
        SELECT id, type, channel, subject, payload, status, read_at, created_at
        FROM notifications
        WHERE ${scopeWhere}
        ORDER BY created_at DESC
        LIMIT $3
        `,
        [businessId, normalizedEmail, safeLimit],
      ),
      pool.query(
        `
        SELECT COUNT(*)::int AS unread_count
        FROM notifications
        WHERE ${scopeWhere}
          AND read_at IS NULL
        `,
        [businessId, normalizedEmail],
      ),
    ]);

    return {
      notifications: listRes.rows.map(mapNotificationRow),
      unreadCount: toInt(unreadRes.rows[0]?.unread_count),
    };
  }

  async function markNotificationRead(
    businessId: string,
    userEmail: string,
    notificationId: string,
  ): Promise<boolean> {
    if (!pool) return false;
    const normalizedEmail = userEmail.trim().toLowerCase();

    const res = await pool.query(
      `
      UPDATE notifications
      SET read_at = COALESCE(read_at, NOW()), updated_at = NOW()
      WHERE id = $3
        AND type NOT LIKE 'ADMIN_%'
        AND (
          LOWER(TRIM(recipient_email)) = $2
          OR LOWER(TRIM(recipient_email)) = (
            SELECT LOWER(TRIM(email)) FROM businesses WHERE id = $1 LIMIT 1
          )
        )
      RETURNING id
      `,
      [businessId, normalizedEmail, notificationId],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async function markAllNotificationsRead(
    businessId: string,
    userEmail: string,
  ): Promise<number> {
    if (!pool) return 0;
    const normalizedEmail = userEmail.trim().toLowerCase();

    const res = await pool.query(
      `
      UPDATE notifications
      SET read_at = NOW(), updated_at = NOW()
      WHERE read_at IS NULL
        AND type NOT LIKE 'ADMIN_%'
        AND (
          LOWER(TRIM(recipient_email)) = $2
          OR LOWER(TRIM(recipient_email)) = (
            SELECT LOWER(TRIM(email)) FROM businesses WHERE id = $1 LIMIT 1
          )
        )
      `,
      [businessId, normalizedEmail],
    );
    return res.rowCount ?? 0;
  }

  return {
    getConfiguredCurrency,
    getOverview,
    getRevenueSeries,
    getInvoiceStatusBreakdown,
    getInvoiceGenerationSeries,
    getPaymentStatusBreakdown,
    getPaymentTrendSeries,
    getRecentInvoices,
    getRecentPayments,
    getRecentCustomerActivity,
    getCurrentSubscription,
    getAuthorizedNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  };
}
