import type { Pool } from 'pg';
import type {
  BusinessOptionDto,
  InvoiceReportRowDto,
  InvoiceSummaryDto,
  InvoiceTrendPointDto,
  PaymentReportRowDto,
  PaymentSummaryDto,
  PaymentTrendPointDto,
  PlanDistributionItemDto,
  ReportFilterDto,
  RevenueBreakdownItemDto,
  RevenueReportRowDto,
  RevenueSummaryDto,
  RevenueTrendPointDto,
  SalesBreakdownItemDto,
  SalesReportRowDto,
  SalesSummaryDto,
  SalesTrendPointDto,
  StatusDistributionItemDto,
  SubscriptionReportRowDto,
  SubscriptionSummaryDto,
  SubscriptionTrendPointDto,
} from '../report.types';
import {
  calculateGrowthPercentage,
  calculateSuccessRate,
  formatPeriodLabel,
  formatStatusLabel,
  resolveComparisonWindows,
  toInt,
  toIso,
  toNullableIso,
  toNumber,
} from '../utils/reportCalculations';

const EFFECTIVE_INVOICE_STATUS_SQL = `
  CASE
    WHEN i.status IN ('DRAFT', 'CANCELLED', 'PAID') THEN i.status
    WHEN i.balance_due <= 0 THEN 'PAID'
    WHEN (i.due_date AT TIME ZONE 'UTC')::date < (NOW() AT TIME ZONE 'UTC')::date THEN 'OVERDUE'
    ELSE i.status
  END
`;

const INVOICE_SORT_MAP: Record<string, string> = {
  invoiceNumber: 'LOWER(i.invoice_number)',
  businessName: 'LOWER(b.name)',
  customerName: 'LOWER(COALESCE(cu.full_name, \'\'))',
  invoiceDate: 'i.invoice_date',
  dueDate: 'i.due_date',
  totalAmount: 'i.total_amount',
  paidAmount: 'i.paid_amount',
  outstandingAmount: 'GREATEST(i.balance_due, 0)',
  invoiceStatus: 'effective_status',
  status: 'effective_status',
};

const PAYMENT_SORT_MAP: Record<string, string> = {
  transactionId: 'LOWER(p.transaction_id)',
  businessName: 'LOWER(b.name)',
  customerName: 'LOWER(COALESCE(cu.full_name, \'\'))',
  invoiceNumber: 'LOWER(COALESCE(ip_agg.invoice_numbers, \'\'))',
  paymentDate: 'COALESCE(p.paid_at, p.created_at)',
  paymentMethod: 'LOWER(COALESCE(ip_agg.payment_methods, \'\'))',
  transactionAmount: 'p.amount',
  amount: 'p.amount',
  paymentStatus: 'p.status',
  status: 'p.status',
};

const SUBSCRIPTION_SORT_MAP: Record<string, string> = {
  customerName: 'LOWER(COALESCE(cu.full_name, \'\'))',
  customerEmail: 'LOWER(COALESCE(cu.email, \'\'))',
  businessName: 'LOWER(b.name)',
  subscriptionPlan: 'LOWER(pl.display_name)',
  startDate: 's.start_date',
  endDate: 's.end_date',
  nextRenewalDate: 's.next_billing_date',
  subscriptionAmount: 's.amount',
  billingCycle: 's.billing_cycle',
  subscriptionStatus: 's.status',
};

export interface SalesRawResult {
  summary: SalesSummaryDto;
  monthlyTrend: SalesTrendPointDto[];
  salesByBusiness: SalesBreakdownItemDto[];
  salesByCustomer: SalesBreakdownItemDto[];
  salesByProduct: SalesBreakdownItemDto[];
  rows: SalesReportRowDto[];
  total: number;
}

export interface RevenueRawResult {
  summary: RevenueSummaryDto;
  monthlyTrend: RevenueTrendPointDto[];
  revenueByBusiness: RevenueBreakdownItemDto[];
  revenueByPaymentMethod: RevenueBreakdownItemDto[];
  rows: RevenueReportRowDto[];
  total: number;
}

export interface InvoiceRawResult {
  summary: InvoiceSummaryDto;
  statusDistribution: StatusDistributionItemDto[];
  monthlyGeneration: InvoiceTrendPointDto[];
  rows: InvoiceReportRowDto[];
  total: number;
}

export interface PaymentRawResult {
  summary: PaymentSummaryDto;
  monthlyTrend: PaymentTrendPointDto[];
  statusDistribution: StatusDistributionItemDto[];
  methodDistribution: RevenueBreakdownItemDto[];
  rows: PaymentReportRowDto[];
  total: number;
}

export interface SubscriptionRawResult {
  summary: SubscriptionSummaryDto;
  growthTrend: SubscriptionTrendPointDto[];
  statusDistribution: StatusDistributionItemDto[];
  planDistribution: PlanDistributionItemDto[];
  rows: SubscriptionReportRowDto[];
  total: number;
}

function buildInvoiceConditions(
  filters: ReportFilterDto,
  options: { excludeCancelledAndDraft?: boolean; allowStatusFilter?: boolean } = {},
) {
  const clauses: string[] = [];
  const params: unknown[] = [];
  const win = resolveComparisonWindows(filters.startDate, filters.endDate);

  if (options.excludeCancelledAndDraft) {
    clauses.push(`i.status NOT IN ('CANCELLED', 'DRAFT')`);
  }
  if (win.startIso) {
    params.push(win.startIso);
    clauses.push(`i.invoice_date >= $${params.length}::timestamptz`);
  }
  if (win.endIso) {
    params.push(win.endIso);
    clauses.push(`i.invoice_date <= $${params.length}::timestamptz`);
  }
  if (filters.businessId) {
    params.push(filters.businessId);
    clauses.push(`i.business_id = $${params.length}`);
  }
  if (options.allowStatusFilter && filters.status && filters.status.toUpperCase() !== 'ALL') {
    params.push(filters.status.toUpperCase());
    clauses.push(`(${EFFECTIVE_INVOICE_STATUS_SQL}) = $${params.length}`);
  }
  if (filters.search?.trim()) {
    params.push(`%${filters.search.trim()}%`);
    const idx = params.length;
    clauses.push(
      `(i.invoice_number ILIKE $${idx} OR b.name ILIKE $${idx} OR COALESCE(cu.full_name, '') ILIKE $${idx} OR COALESCE(cu.email, '') ILIKE $${idx})`,
    );
  }

  return {
    whereSql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
    win,
  };
}

function buildPaymentConditions(
  filters: ReportFilterDto,
  options: { onlySuccess?: boolean; allowStatusFilter?: boolean } = {},
) {
  const clauses: string[] = [];
  const params: unknown[] = [];
  const win = resolveComparisonWindows(filters.startDate, filters.endDate);

  if (options.onlySuccess) {
    clauses.push(`p.status = 'SUCCESS'`);
  } else if (options.allowStatusFilter && filters.status && filters.status.toUpperCase() !== 'ALL') {
    params.push(filters.status.toUpperCase());
    clauses.push(`p.status = $${params.length}`);
  }
  if (win.startIso) {
    params.push(win.startIso);
    clauses.push(`COALESCE(p.paid_at, p.created_at) >= $${params.length}::timestamptz`);
  }
  if (win.endIso) {
    params.push(win.endIso);
    clauses.push(`COALESCE(p.paid_at, p.created_at) <= $${params.length}::timestamptz`);
  }
  if (filters.businessId) {
    params.push(filters.businessId);
    clauses.push(`p.business_id = $${params.length}`);
  }
  if (filters.paymentMethod && filters.paymentMethod.toUpperCase() !== 'ALL') {
    const method = filters.paymentMethod.trim();
    if (method.toUpperCase() === 'UNSPECIFIED' || method.toUpperCase() === 'DIRECT') {
      clauses.push(`(ip_agg.payment_methods IS NULL OR ip_agg.payment_methods = '')`);
    } else {
      params.push(`%${method}%`);
      clauses.push(`COALESCE(ip_agg.payment_methods, '') ILIKE $${params.length}`);
    }
  }
  if (filters.search?.trim()) {
    params.push(`%${filters.search.trim()}%`);
    const idx = params.length;
    clauses.push(
      `(p.transaction_id ILIKE $${idx} OR b.name ILIKE $${idx} OR p.plan_name ILIKE $${idx} OR COALESCE(ip_agg.invoice_numbers, '') ILIKE $${idx} OR COALESCE(ip_agg.references, '') ILIKE $${idx} OR COALESCE(cu.full_name, '') ILIKE $${idx})`,
    );
  }

  return {
    whereSql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
    win,
  };
}

function buildSubscriptionConditions(filters: ReportFilterDto) {
  const clauses: string[] = [];
  const params: unknown[] = [];
  const win = resolveComparisonWindows(filters.startDate, filters.endDate);

  if (win.startIso) {
    params.push(win.startIso);
    clauses.push(`s.start_date >= $${params.length}::timestamptz`);
  }
  if (win.endIso) {
    params.push(win.endIso);
    clauses.push(`s.start_date <= $${params.length}::timestamptz`);
  }
  if (filters.businessId) {
    params.push(filters.businessId);
    clauses.push(`s.business_id = $${params.length}`);
  }
  if (filters.subscriptionScope === 'customer') {
    clauses.push(`s.customer_id IS NOT NULL`);
  } else if (filters.subscriptionScope === 'business') {
    clauses.push(`s.customer_id IS NULL`);
  }
  if (filters.status && filters.status.toUpperCase() !== 'ALL') {
    const status = filters.status.toUpperCase();
    if (status === 'TRIAL') {
      clauses.push(`s.trial_end_date IS NOT NULL AND s.trial_end_date >= NOW() AND s.status IN ('ACTIVE', 'PENDING')`);
    } else {
      params.push(status);
      clauses.push(`s.status = $${params.length}`);
    }
  }
  if (filters.search?.trim()) {
    params.push(`%${filters.search.trim()}%`);
    const idx = params.length;
    clauses.push(
      `(s.subscription_number ILIKE $${idx} OR b.name ILIKE $${idx} OR pl.display_name ILIKE $${idx} OR pl.name ILIKE $${idx} OR COALESCE(cu.full_name, '') ILIKE $${idx} OR COALESCE(cu.email, '') ILIKE $${idx})`,
    );
  }

  return {
    whereSql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
    win,
  };
}

const PAYMENT_LATERAL_JOIN = `
  LEFT JOIN LATERAL (
    SELECT
      NULLIF(STRING_AGG(DISTINCT NULLIF(TRIM(ip.payment_method), ''), ', '), '') AS payment_methods,
      NULLIF(STRING_AGG(DISTINCT NULLIF(TRIM(ip.reference), ''), ', '), '') AS references,
      NULLIF(STRING_AGG(DISTINCT inv.invoice_number, ', '), '') AS invoice_numbers,
      COUNT(*)::int AS allocation_count,
      COALESCE(SUM(ip.allocated_amount), 0) AS allocated_total
    FROM invoice_payments ip
    JOIN invoices inv ON inv.id = ip.invoice_id
    WHERE ip.payment_id = p.id
  ) ip_agg ON TRUE
`;

const INVOICE_CUSTOMER_JOIN = `
  JOIN businesses b ON b.id = i.business_id
  LEFT JOIN subscriptions s ON s.id = i.subscription_id
  LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
  LEFT JOIN users cu ON cu.id = cp.user_id
`;

const PAYMENT_CUSTOMER_JOIN = `
  JOIN businesses b ON b.id = p.business_id
  LEFT JOIN subscriptions s ON s.id = p.subscription_id
  LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
  LEFT JOIN users cu ON cu.id = cp.user_id
  ${PAYMENT_LATERAL_JOIN}
`;

export function createReportRepository(pool: Pool | null) {
  function assertPool(): Pool {
    if (!pool) {
      throw new Error('PostgreSQL connection pool is required for Reports & Analytics.');
    }
    return pool;
  }

  async function listBusinessOptions(): Promise<BusinessOptionDto[]> {
    const pg = assertPool();
    const res = await pg.query(`
      SELECT id, name, email, status
      FROM businesses
      ORDER BY LOWER(name) ASC
      LIMIT 500
    `);
    return res.rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      email: String(r.email),
      status: String(r.status),
    }));
  }

  async function getBusinessNameById(businessId: string): Promise<string | null> {
    const pg = assertPool();
    const res = await pg.query(`SELECT name FROM businesses WHERE id = $1 LIMIT 1`, [businessId]);
    return res.rows[0]?.name ? String(res.rows[0].name) : null;
  }

  /* ── 1. Sales Report ──────────────────────────────────────────────────────── */

  async function getSalesReport(
    filters: ReportFilterDto,
    forExport = false,
  ): Promise<SalesRawResult> {
    const pg = assertPool();
    const { whereSql, params, win } = buildInvoiceConditions(filters, {
      excludeCancelledAndDraft: true,
      allowStatusFilter: true,
    });

    const sortExpr = (filters.sortBy && INVOICE_SORT_MAP[filters.sortBy]) || 'i.invoice_date';
    const sortDir = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const rowParams = forExport
      ? [...params, 5000]
      : [...params, filters.limit, (filters.page - 1) * filters.limit];
    const limitClause = forExport
      ? `LIMIT $${rowParams.length}`
      : `LIMIT $${rowParams.length - 1} OFFSET $${rowParams.length}`;

    // Growth comparison params (respect businessId filter if set)
    const growthParams: unknown[] = [
      win.currentStartIso,
      win.currentEndIso,
      win.prevStartIso,
      win.prevEndIso,
    ];
    let growthBizClause = '';
    if (filters.businessId) {
      growthParams.push(filters.businessId);
      growthBizClause = `AND i.business_id = $${growthParams.length}`;
    }

    const [
      summaryRes,
      growthRes,
      trendRes,
      byBusinessRes,
      byCustomerRes,
      byProductRes,
      countRes,
      rowsRes,
    ] = await Promise.all([
      pg.query(
        `
        SELECT
          COUNT(*)::int AS invoice_count,
          COALESCE(SUM(i.total_amount), 0) AS total_sales,
          COALESCE(SUM(i.paid_amount), 0) AS collected_amount,
          COALESCE(SUM(GREATEST(i.balance_due, 0)), 0) AS outstanding_amount,
          COALESCE(SUM(i.total_amount) FILTER (
            WHERE DATE_TRUNC('month', i.invoice_date AT TIME ZONE 'UTC') = DATE_TRUNC('month', NOW() AT TIME ZONE 'UTC')
          ), 0) AS monthly_sales,
          COALESCE(SUM(i.total_amount) FILTER (
            WHERE (i.invoice_date AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date
          ), 0) AS daily_sales
        FROM invoices i
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          COALESCE(SUM(i.total_amount) FILTER (
            WHERE i.invoice_date >= $1::timestamptz AND i.invoice_date <= $2::timestamptz
          ), 0) AS current_sales,
          COALESCE(SUM(i.total_amount) FILTER (
            WHERE i.invoice_date >= $3::timestamptz AND i.invoice_date <= $4::timestamptz
          ), 0) AS previous_sales
        FROM invoices i
        WHERE i.status NOT IN ('CANCELLED', 'DRAFT')
        ${growthBizClause}
        `,
        growthParams,
      ),
      pg.query(
        `
        SELECT
          TO_CHAR(DATE_TRUNC('month', i.invoice_date AT TIME ZONE 'UTC'), 'YYYY-MM') AS period,
          COALESCE(SUM(i.total_amount), 0) AS sales_amount,
          COALESCE(SUM(i.paid_amount), 0) AS collected_amount,
          COUNT(*)::int AS invoice_count
        FROM invoices i
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        GROUP BY 1
        ORDER BY 1 ASC
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          b.name AS name,
          COALESCE(SUM(i.total_amount), 0) AS sales_amount,
          COALESCE(SUM(i.paid_amount), 0) AS collected_amount,
          COUNT(*)::int AS count
        FROM invoices i
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        GROUP BY b.id, b.name
        ORDER BY sales_amount DESC
        LIMIT 10
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          COALESCE(NULLIF(TRIM(cu.full_name), ''), 'Direct / Unlinked') AS name,
          COALESCE(SUM(i.total_amount), 0) AS sales_amount,
          COALESCE(SUM(i.paid_amount), 0) AS collected_amount,
          COUNT(*)::int AS count
        FROM invoices i
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        GROUP BY 1
        ORDER BY sales_amount DESC
        LIMIT 10
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          ii.name AS name,
          COALESCE(SUM(ii.total_amount), 0) AS sales_amount,
          0 AS collected_amount,
          COUNT(DISTINCT i.id)::int AS count
        FROM invoice_items ii
        JOIN invoices i ON i.id = ii.invoice_id
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        GROUP BY ii.name
        ORDER BY sales_amount DESC
        LIMIT 10
        `,
        params,
      ),
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM invoices i
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          i.id,
          i.invoice_number,
          i.business_id,
          b.name AS business_name,
          cu.full_name AS customer_name,
          i.invoice_date,
          i.due_date,
          i.subtotal,
          i.tax_amount,
          i.total_amount,
          i.paid_amount,
          GREATEST(i.balance_due, 0) AS outstanding_amount,
          (${EFFECTIVE_INVOICE_STATUS_SQL}) AS effective_status,
          i.currency
        FROM invoices i
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        ORDER BY ${sortExpr} ${sortDir}, i.created_at DESC
        ${limitClause}
        `,
        rowParams,
      ),
    ]);

    const s = summaryRes.rows[0] ?? {};
    const g = growthRes.rows[0] ?? {};

    return {
      summary: {
        totalSales: toNumber(s.total_sales),
        monthlySales: toNumber(s.monthly_sales),
        dailySales: toNumber(s.daily_sales),
        collectedAmount: toNumber(s.collected_amount),
        outstandingAmount: toNumber(s.outstanding_amount),
        salesGrowthPercentage: calculateGrowthPercentage(
          toNumber(g.current_sales),
          toNumber(g.previous_sales),
        ),
        invoiceCount: toInt(s.invoice_count),
        currency: 'INR',
      },
      monthlyTrend: trendRes.rows.map((r) => ({
        period: String(r.period),
        label: formatPeriodLabel(String(r.period)),
        salesAmount: toNumber(r.sales_amount),
        collectedAmount: toNumber(r.collected_amount),
        invoiceCount: toInt(r.invoice_count),
      })),
      salesByBusiness: byBusinessRes.rows.map((r) => ({
        name: String(r.name),
        salesAmount: toNumber(r.sales_amount),
        collectedAmount: toNumber(r.collected_amount),
        count: toInt(r.count),
      })),
      salesByCustomer: byCustomerRes.rows.map((r) => ({
        name: String(r.name),
        salesAmount: toNumber(r.sales_amount),
        collectedAmount: toNumber(r.collected_amount),
        count: toInt(r.count),
      })),
      salesByProduct: byProductRes.rows.map((r) => ({
        name: String(r.name),
        salesAmount: toNumber(r.sales_amount),
        collectedAmount: toNumber(r.collected_amount),
        count: toInt(r.count),
      })),
      rows: rowsRes.rows.map((r) => ({
        id: String(r.id),
        invoiceNumber: String(r.invoice_number),
        businessId: String(r.business_id),
        businessName: String(r.business_name),
        customerName: r.customer_name ? String(r.customer_name) : null,
        invoiceDate: toIso(r.invoice_date),
        dueDate: toIso(r.due_date),
        subtotal: toNumber(r.subtotal),
        taxAmount: toNumber(r.tax_amount),
        totalAmount: toNumber(r.total_amount),
        paidAmount: toNumber(r.paid_amount),
        outstandingAmount: toNumber(r.outstanding_amount),
        status: String(r.effective_status),
        currency: String(r.currency || 'INR'),
      })),
      total: toInt(countRes.rows[0]?.total),
    };
  }

  /* ── 2. Revenue Report ────────────────────────────────────────────────────── */

  async function getRevenueReport(
    filters: ReportFilterDto,
    forExport = false,
  ): Promise<RevenueRawResult> {
    const pg = assertPool();
    const { whereSql, params, win } = buildPaymentConditions(filters, {
      onlySuccess: true,
    });

    const sortExpr = (filters.sortBy && PAYMENT_SORT_MAP[filters.sortBy]) || 'COALESCE(p.paid_at, p.created_at)';
    const sortDir = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const rowParams = forExport
      ? [...params, 5000]
      : [...params, filters.limit, (filters.page - 1) * filters.limit];
    const limitClause = forExport
      ? `LIMIT $${rowParams.length}`
      : `LIMIT $${rowParams.length - 1} OFFSET $${rowParams.length}`;

    // Credit notes (refunds/credits) filter
    const refundClauses: string[] = [`cn.status IN ('ISSUED', 'APPLIED')`];
    const refundParams: unknown[] = [];
    if (win.startIso) {
      refundParams.push(win.startIso);
      refundClauses.push(`COALESCE(cn.issued_at, cn.created_at) >= $${refundParams.length}::timestamptz`);
    }
    if (win.endIso) {
      refundParams.push(win.endIso);
      refundClauses.push(`COALESCE(cn.issued_at, cn.created_at) <= $${refundParams.length}::timestamptz`);
    }
    if (filters.businessId) {
      refundParams.push(filters.businessId);
      refundClauses.push(`cn.business_id = $${refundParams.length}`);
    }
    const refundWhereSql = `WHERE ${refundClauses.join(' AND ')}`;

    const growthParams: unknown[] = [
      win.currentStartIso,
      win.currentEndIso,
      win.prevStartIso,
      win.prevEndIso,
    ];
    let growthBizClause = '';
    if (filters.businessId) {
      growthParams.push(filters.businessId);
      growthBizClause = `AND p.business_id = $${growthParams.length}`;
    }

    const [
      summaryRes,
      invoiceAllocRes,
      refundRes,
      growthRes,
      trendRes,
      refundTrendRes,
      byBusinessRes,
      byMethodRes,
      unallocMethodRes,
      countRes,
      rowsRes,
    ] = await Promise.all([
      pg.query(
        `
        SELECT
          COUNT(*)::int AS transaction_count,
          COALESCE(SUM(p.amount), 0) AS total_collected,
          COALESCE(SUM(p.refunded_amount), 0) AS partial_refunds,
          COALESCE(SUM(p.amount) FILTER (WHERE p.subscription_id IS NOT NULL), 0) AS subscription_revenue,
          COALESCE(SUM(p.amount) FILTER (
            WHERE DATE_TRUNC('month', COALESCE(p.paid_at, p.created_at) AT TIME ZONE 'UTC') = DATE_TRUNC('month', NOW() AT TIME ZONE 'UTC')
          ), 0) AS monthly_collected,
          COALESCE(SUM(p.amount) FILTER (
            WHERE (COALESCE(p.paid_at, p.created_at) AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date
          ), 0) AS daily_collected
        FROM payments p
        ${PAYMENT_CUSTOMER_JOIN}
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT COALESCE(SUM(ip.allocated_amount), 0) AS invoice_collections
        FROM invoice_payments ip
        JOIN payments p ON p.id = ip.payment_id
        ${PAYMENT_CUSTOMER_JOIN}
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT COALESCE(SUM(cn.total_amount), 0) AS credit_refunds
        FROM credit_notes cn
        ${refundWhereSql}
        `,
        refundParams,
      ),
      pg.query(
        `
        SELECT
          COALESCE(SUM(p.amount) FILTER (
            WHERE COALESCE(p.paid_at, p.created_at) >= $1::timestamptz AND COALESCE(p.paid_at, p.created_at) <= $2::timestamptz
          ), 0) AS current_revenue,
          COALESCE(SUM(p.amount) FILTER (
            WHERE COALESCE(p.paid_at, p.created_at) >= $3::timestamptz AND COALESCE(p.paid_at, p.created_at) <= $4::timestamptz
          ), 0) AS previous_revenue
        FROM payments p
        WHERE p.status = 'SUCCESS'
        ${growthBizClause}
        `,
        growthParams,
      ),
      pg.query(
        `
        SELECT
          TO_CHAR(DATE_TRUNC('month', COALESCE(p.paid_at, p.created_at) AT TIME ZONE 'UTC'), 'YYYY-MM') AS period,
          COALESCE(SUM(p.amount), 0) AS collected_revenue,
          COALESCE(SUM(p.amount) FILTER (WHERE p.subscription_id IS NOT NULL), 0) AS subscription_revenue,
          COALESCE(SUM(LEAST(COALESCE(ip_agg.allocated_total, 0), p.amount)), 0) AS invoice_collections
        FROM payments p
        ${PAYMENT_CUSTOMER_JOIN}
        ${whereSql}
        GROUP BY 1
        ORDER BY 1 ASC
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          TO_CHAR(DATE_TRUNC('month', COALESCE(cn.issued_at, cn.created_at) AT TIME ZONE 'UTC'), 'YYYY-MM') AS period,
          COALESCE(SUM(cn.total_amount), 0) AS refund_amount
        FROM credit_notes cn
        ${refundWhereSql}
        GROUP BY 1
        ORDER BY 1 ASC
        `,
        refundParams,
      ),
      pg.query(
        `
        SELECT
          b.name AS name,
          COALESCE(SUM(p.amount), 0) AS amount,
          COUNT(*)::int AS count
        FROM payments p
        ${PAYMENT_CUSTOMER_JOIN}
        ${whereSql}
        GROUP BY b.id, b.name
        ORDER BY amount DESC
        LIMIT 10
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          COALESCE(NULLIF(TRIM(ip.payment_method), ''), 'Unspecified') AS name,
          COALESCE(SUM(ip.allocated_amount), 0) AS amount,
          COUNT(DISTINCT p.id)::int AS count
        FROM invoice_payments ip
        JOIN payments p ON p.id = ip.payment_id
        ${PAYMENT_CUSTOMER_JOIN}
        ${whereSql}
        GROUP BY 1
        ORDER BY amount DESC
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          COALESCE(SUM(GREATEST(p.amount - COALESCE(ip_agg.allocated_total, 0), 0)), 0) AS amount,
          COUNT(*) FILTER (WHERE COALESCE(ip_agg.allocated_total, 0) = 0)::int AS count
        FROM payments p
        ${PAYMENT_CUSTOMER_JOIN}
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM payments p
        ${PAYMENT_CUSTOMER_JOIN}
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          p.id,
          p.transaction_id,
          p.business_id,
          b.name AS business_name,
          p.plan_name,
          COALESCE(ip_agg.payment_methods, 'Direct / Unallocated') AS payment_method,
          CASE
            WHEN p.subscription_id IS NOT NULL AND COALESCE(ip_agg.allocation_count, 0) > 0 THEN 'BOTH'
            WHEN p.subscription_id IS NOT NULL THEN 'SUBSCRIPTION'
            WHEN COALESCE(ip_agg.allocation_count, 0) > 0 THEN 'INVOICE'
            ELSE 'DIRECT'
          END AS revenue_source,
          COALESCE(p.paid_at, p.created_at) AS payment_date,
          p.amount,
          p.currency,
          p.status
        FROM payments p
        ${PAYMENT_CUSTOMER_JOIN}
        ${whereSql}
        ORDER BY ${sortExpr} ${sortDir}, p.created_at DESC
        ${limitClause}
        `,
        rowParams,
      ),
    ]);

    const s = summaryRes.rows[0] ?? {};
    const g = growthRes.rows[0] ?? {};
    const totalCollected = toNumber(s.total_collected);
    const totalRefunds = toNumber(refundRes.rows[0]?.credit_refunds);

    // Also include refunded payments row sum (scoped to same date range & business)
    const refundedPayClauses: string[] = [`p.status = 'REFUNDED'`];
    const refundedPayParams: unknown[] = [];
    if (win.startIso) {
      refundedPayParams.push(win.startIso);
      refundedPayClauses.push(`COALESCE(p.paid_at, p.created_at) >= $${refundedPayParams.length}::timestamptz`);
    }
    if (win.endIso) {
      refundedPayParams.push(win.endIso);
      refundedPayClauses.push(`COALESCE(p.paid_at, p.created_at) <= $${refundedPayParams.length}::timestamptz`);
    }
    if (filters.businessId) {
      refundedPayParams.push(filters.businessId);
      refundedPayClauses.push(`p.business_id = $${refundedPayParams.length}`);
    }
    const refundedPayRes = await pg.query(
      `
      SELECT COALESCE(SUM(p.amount), 0) AS refunded_pay_amount
      FROM payments p
      WHERE ${refundedPayClauses.join(' AND ')}
      `,
      refundedPayParams,
    );
    // Fully refunded payments are already absent from the collected total, so only
    // partial refunds (and credit notes) are deducted to get the net figure.
    const partialRefunds = toNumber(s.partial_refunds);
    const combinedRefunds = toNumber(
      totalRefunds + partialRefunds + toNumber(refundedPayRes.rows[0]?.refunded_pay_amount),
    );

    const refundMap = new Map<string, number>();
    for (const r of refundTrendRes.rows) {
      refundMap.set(String(r.period), toNumber(r.refund_amount));
    }

    const periodSet = new Set<string>([
      ...trendRes.rows.map((r) => String(r.period)),
      ...refundTrendRes.rows.map((r) => String(r.period)),
    ]);
    const trendMap = new Map(trendRes.rows.map((r) => [String(r.period), r]));
    const monthlyTrend: RevenueTrendPointDto[] = [...periodSet]
      .sort()
      .map((period) => {
        const row = trendMap.get(period);
        return {
          period,
          label: formatPeriodLabel(period),
          collectedRevenue: toNumber(row?.collected_revenue),
          refundAmount: refundMap.get(period) ?? 0,
          subscriptionRevenue: toNumber(row?.subscription_revenue),
          invoiceCollections: toNumber(row?.invoice_collections),
        };
      });

    const methodList: RevenueBreakdownItemDto[] = byMethodRes.rows.map((r) => ({
      name: String(r.name),
      amount: toNumber(r.amount),
      count: toInt(r.count),
    }));
    const unallocAmount = toNumber(unallocMethodRes.rows[0]?.amount);
    if (unallocAmount > 0) {
      methodList.push({
        name: 'Direct / Unallocated',
        amount: unallocAmount,
        count: toInt(unallocMethodRes.rows[0]?.count),
      });
    }

    return {
      summary: {
        totalCollectedRevenue: totalCollected,
        monthlyCollectedRevenue: toNumber(s.monthly_collected),
        dailyCollectedRevenue: toNumber(s.daily_collected),
        revenueGrowthPercentage: calculateGrowthPercentage(
          toNumber(g.current_revenue),
          toNumber(g.previous_revenue),
        ),
        totalRefundAmount: combinedRefunds,
        netCollectedRevenue: toNumber(Math.max(totalCollected - totalRefunds - partialRefunds, 0)),
        subscriptionRevenue: toNumber(s.subscription_revenue),
        invoiceCollections: toNumber(invoiceAllocRes.rows[0]?.invoice_collections),
        transactionCount: toInt(s.transaction_count),
        currency: 'INR',
      },
      monthlyTrend,
      revenueByBusiness: byBusinessRes.rows.map((r) => ({
        name: String(r.name),
        amount: toNumber(r.amount),
        count: toInt(r.count),
      })),
      revenueByPaymentMethod: methodList.sort((a, b) => b.amount - a.amount),
      rows: rowsRes.rows.map((r) => ({
        id: String(r.id),
        transactionId: String(r.transaction_id),
        businessId: String(r.business_id),
        businessName: String(r.business_name),
        planName: String(r.plan_name),
        paymentMethod: String(r.payment_method),
        revenueSource: String(r.revenue_source) as RevenueReportRowDto['revenueSource'],
        paymentDate: toIso(r.payment_date),
        amount: toNumber(r.amount),
        currency: String(r.currency || 'INR'),
        status: String(r.status),
      })),
      total: toInt(countRes.rows[0]?.total),
    };
  }

  /* ── 3. Invoice Report ────────────────────────────────────────────────────── */

  async function getInvoiceReport(
    filters: ReportFilterDto,
    forExport = false,
  ): Promise<InvoiceRawResult> {
    const pg = assertPool();
    const { whereSql, params } = buildInvoiceConditions(filters, {
      excludeCancelledAndDraft: false,
      allowStatusFilter: true,
    });

    const sortExpr = (filters.sortBy && INVOICE_SORT_MAP[filters.sortBy]) || 'i.invoice_date';
    const sortDir = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const rowParams = forExport
      ? [...params, 5000]
      : [...params, filters.limit, (filters.page - 1) * filters.limit];
    const limitClause = forExport
      ? `LIMIT $${rowParams.length}`
      : `LIMIT $${rowParams.length - 1} OFFSET $${rowParams.length}`;

    const [summaryRes, distRes, trendRes, countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        WITH scoped AS (
          SELECT
            i.total_amount,
            i.paid_amount,
            GREATEST(i.balance_due, 0) AS outstanding_amount,
            (${EFFECTIVE_INVOICE_STATUS_SQL}) AS effective_status
          FROM invoices i
          ${INVOICE_CUSTOMER_JOIN}
          ${whereSql}
        )
        SELECT
          COUNT(*)::int AS total_invoices,
          COUNT(*) FILTER (WHERE effective_status = 'PAID')::int AS paid_invoices,
          COUNT(*) FILTER (WHERE effective_status IN ('UNPAID', 'ISSUED'))::int AS unpaid_invoices,
          COUNT(*) FILTER (WHERE effective_status = 'PARTIALLY_PAID')::int AS partially_paid_invoices,
          COUNT(*) FILTER (WHERE effective_status = 'OVERDUE')::int AS overdue_invoices,
          COUNT(*) FILTER (WHERE effective_status = 'DRAFT')::int AS draft_invoices,
          COUNT(*) FILTER (WHERE effective_status = 'CANCELLED')::int AS cancelled_invoices,
          COALESCE(SUM(total_amount), 0) AS total_invoice_amount,
          COALESCE(SUM(paid_amount), 0) AS total_paid_amount,
          COALESCE(SUM(outstanding_amount) FILTER (WHERE effective_status NOT IN ('CANCELLED', 'DRAFT')), 0) AS total_outstanding_amount
        FROM scoped
        `,
        params,
      ),
      pg.query(
        `
        WITH scoped AS (
          SELECT
            i.total_amount,
            (${EFFECTIVE_INVOICE_STATUS_SQL}) AS effective_status
          FROM invoices i
          ${INVOICE_CUSTOMER_JOIN}
          ${whereSql}
        )
        SELECT
          effective_status AS status,
          COUNT(*)::int AS count,
          COALESCE(SUM(total_amount), 0) AS amount
        FROM scoped
        GROUP BY effective_status
        ORDER BY count DESC
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          TO_CHAR(DATE_TRUNC('month', i.invoice_date AT TIME ZONE 'UTC'), 'YYYY-MM') AS period,
          COUNT(*)::int AS invoice_count,
          COALESCE(SUM(i.total_amount), 0) AS total_amount,
          COALESCE(SUM(i.paid_amount), 0) AS paid_amount
        FROM invoices i
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        GROUP BY 1
        ORDER BY 1 ASC
        `,
        params,
      ),
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM invoices i
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT
          i.id,
          i.invoice_number,
          b.name AS business_name,
          cu.full_name AS customer_name,
          i.invoice_date,
          i.due_date,
          i.total_amount,
          i.paid_amount,
          GREATEST(i.balance_due, 0) AS outstanding_amount,
          (${EFFECTIVE_INVOICE_STATUS_SQL}) AS effective_status,
          i.currency
        FROM invoices i
        ${INVOICE_CUSTOMER_JOIN}
        ${whereSql}
        ORDER BY ${sortExpr} ${sortDir}, i.created_at DESC
        ${limitClause}
        `,
        rowParams,
      ),
    ]);

    const s = summaryRes.rows[0] ?? {};

    return {
      summary: {
        totalInvoices: toInt(s.total_invoices),
        paidInvoices: toInt(s.paid_invoices),
        unpaidInvoices: toInt(s.unpaid_invoices),
        partiallyPaidInvoices: toInt(s.partially_paid_invoices),
        overdueInvoices: toInt(s.overdue_invoices),
        draftInvoices: toInt(s.draft_invoices),
        cancelledInvoices: toInt(s.cancelled_invoices),
        totalInvoiceAmount: toNumber(s.total_invoice_amount),
        totalPaidAmount: toNumber(s.total_paid_amount),
        totalOutstandingAmount: toNumber(s.total_outstanding_amount),
        currency: 'INR',
      },
      statusDistribution: distRes.rows.map((r) => {
        const status = String(r.status);
        return {
          status,
          label: formatStatusLabel(status),
          count: toInt(r.count),
          amount: toNumber(r.amount),
        };
      }),
      monthlyGeneration: trendRes.rows.map((r) => ({
        period: String(r.period),
        label: formatPeriodLabel(String(r.period)),
        invoiceCount: toInt(r.invoice_count),
        totalAmount: toNumber(r.total_amount),
        paidAmount: toNumber(r.paid_amount),
      })),
      rows: rowsRes.rows.map((r) => ({
        id: String(r.id),
        invoiceNumber: String(r.invoice_number),
        businessName: String(r.business_name),
        customerName: r.customer_name ? String(r.customer_name) : null,
        invoiceDate: toIso(r.invoice_date),
        dueDate: toIso(r.due_date),
        totalAmount: toNumber(r.total_amount),
        paidAmount: toNumber(r.paid_amount),
        outstandingAmount: toNumber(r.outstanding_amount),
        invoiceStatus: String(r.effective_status),
        currency: String(r.currency || 'INR'),
      })),
      total: toInt(countRes.rows[0]?.total),
    };
  }

  /* ── 4. Payment Report ────────────────────────────────────────────────────── */

  async function getPaymentReport(
    filters: ReportFilterDto,
    forExport = false,
  ): Promise<PaymentRawResult> {
    const pg = assertPool();
    const { whereSql, params, win } = buildPaymentConditions(filters, {
      onlySuccess: false,
      allowStatusFilter: true,
    });

    const sortExpr = (filters.sortBy && PAYMENT_SORT_MAP[filters.sortBy]) || 'COALESCE(p.paid_at, p.created_at)';
    const sortDir = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const rowParams = forExport
      ? [...params, 5000]
      : [...params, filters.limit, (filters.page - 1) * filters.limit];
    const limitClause = forExport
      ? `LIMIT $${rowParams.length}`
      : `LIMIT $${rowParams.length - 1} OFFSET $${rowParams.length}`;

    const refundClauses: string[] = [`cn.status IN ('ISSUED', 'APPLIED')`];
    const refundParams: unknown[] = [];
    if (win.startIso) {
      refundParams.push(win.startIso);
      refundClauses.push(`COALESCE(cn.issued_at, cn.created_at) >= $${refundParams.length}::timestamptz`);
    }
    if (win.endIso) {
      refundParams.push(win.endIso);
      refundClauses.push(`COALESCE(cn.issued_at, cn.created_at) <= $${refundParams.length}::timestamptz`);
    }
    if (filters.businessId) {
      refundParams.push(filters.businessId);
      refundClauses.push(`cn.business_id = $${refundParams.length}`);
    }

    const [summaryRes, creditNoteRes, trendRes, statusRes, methodRes, unallocMethodRes, countRes, rowsRes] =
      await Promise.all([
        pg.query(
          `
          SELECT
            COUNT(*)::int AS total_transactions,
            COUNT(*) FILTER (WHERE p.status = 'SUCCESS')::int AS successful_payments,
            COUNT(*) FILTER (WHERE p.status = 'FAILED')::int AS failed_payments,
            COUNT(*) FILTER (WHERE p.status = 'PENDING')::int AS pending_payments,
            COUNT(*) FILTER (WHERE p.status = 'REFUNDED')::int AS refunded_payments,
            COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'SUCCESS'), 0) AS total_successful_amount,
            COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'REFUNDED'), 0) AS refunded_pay_amount,
            COALESCE(SUM(p.refunded_amount) FILTER (WHERE p.status = 'SUCCESS'), 0) AS partial_refunds
          FROM payments p
          ${PAYMENT_CUSTOMER_JOIN}
          ${whereSql}
          `,
          params,
        ),
        pg.query(
          `
          SELECT COALESCE(SUM(cn.total_amount), 0) AS credit_refunds
          FROM credit_notes cn
          WHERE ${refundClauses.join(' AND ')}
          `,
          refundParams,
        ),
        pg.query(
          `
          SELECT
            TO_CHAR(DATE_TRUNC('month', COALESCE(p.paid_at, p.created_at) AT TIME ZONE 'UTC'), 'YYYY-MM') AS period,
            COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'SUCCESS'), 0) AS successful_amount,
            COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'FAILED'), 0) AS failed_amount,
            COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'PENDING'), 0) AS pending_amount,
            COUNT(*)::int AS transaction_count
          FROM payments p
          ${PAYMENT_CUSTOMER_JOIN}
          ${whereSql}
          GROUP BY 1
          ORDER BY 1 ASC
          `,
          params,
        ),
        pg.query(
          `
          SELECT
            p.status,
            COUNT(*)::int AS count,
            COALESCE(SUM(p.amount), 0) AS amount
          FROM payments p
          ${PAYMENT_CUSTOMER_JOIN}
          ${whereSql}
          GROUP BY p.status
          ORDER BY count DESC
          `,
          params,
        ),
        pg.query(
          `
          SELECT
            COALESCE(NULLIF(TRIM(ip.payment_method), ''), 'Unspecified') AS name,
            COALESCE(SUM(ip.allocated_amount), 0) AS amount,
            COUNT(DISTINCT p.id)::int AS count
          FROM invoice_payments ip
          JOIN payments p ON p.id = ip.payment_id
          ${PAYMENT_CUSTOMER_JOIN}
          ${whereSql}
          GROUP BY 1
          ORDER BY amount DESC
          `,
          params,
        ),
        pg.query(
          `
          SELECT
            COALESCE(SUM(GREATEST(p.amount - COALESCE(ip_agg.allocated_total, 0), 0)), 0) AS amount,
            COUNT(*) FILTER (WHERE COALESCE(ip_agg.allocated_total, 0) = 0)::int AS count
          FROM payments p
          ${PAYMENT_CUSTOMER_JOIN}
          ${whereSql}
          `,
          params,
        ),
        pg.query(
          `
          SELECT COUNT(*)::int AS total
          FROM payments p
          ${PAYMENT_CUSTOMER_JOIN}
          ${whereSql}
          `,
          params,
        ),
        pg.query(
          `
          SELECT
            p.id,
            p.transaction_id,
            b.name AS business_name,
            cu.full_name AS customer_name,
            ip_agg.invoice_numbers,
            COALESCE(p.paid_at, p.created_at) AS payment_date,
            COALESCE(ip_agg.payment_methods, 'Direct / Unallocated') AS payment_method,
            p.amount AS transaction_amount,
            p.status AS payment_status,
            ip_agg.references,
            p.currency
          FROM payments p
          ${PAYMENT_CUSTOMER_JOIN}
          ${whereSql}
          ORDER BY ${sortExpr} ${sortDir}, p.created_at DESC
          ${limitClause}
          `,
          rowParams,
        ),
      ]);

    const s = summaryRes.rows[0] ?? {};
    const totalTransactions = toInt(s.total_transactions);
    const successfulPayments = toInt(s.successful_payments);

    const methodList: RevenueBreakdownItemDto[] = methodRes.rows.map((r) => ({
      name: String(r.name),
      amount: toNumber(r.amount),
      count: toInt(r.count),
    }));
    const unallocAmount = toNumber(unallocMethodRes.rows[0]?.amount);
    if (unallocAmount > 0) {
      methodList.push({
        name: 'Direct / Unallocated',
        amount: unallocAmount,
        count: toInt(unallocMethodRes.rows[0]?.count),
      });
    }

    return {
      summary: {
        totalTransactions,
        successfulPayments,
        failedPayments: toInt(s.failed_payments),
        pendingPayments: toInt(s.pending_payments),
        refundedPayments: toInt(s.refunded_payments),
        totalSuccessfulAmount: toNumber(s.total_successful_amount),
        totalRefundAmount: toNumber(
          toNumber(s.refunded_pay_amount) +
            toNumber(s.partial_refunds) +
            toNumber(creditNoteRes.rows[0]?.credit_refunds),
        ),
        paymentSuccessRate: calculateSuccessRate(successfulPayments, totalTransactions),
        currency: 'INR',
      },
      monthlyTrend: trendRes.rows.map((r) => ({
        period: String(r.period),
        label: formatPeriodLabel(String(r.period)),
        successfulAmount: toNumber(r.successful_amount),
        failedAmount: toNumber(r.failed_amount),
        pendingAmount: toNumber(r.pending_amount),
        transactionCount: toInt(r.transaction_count),
      })),
      statusDistribution: statusRes.rows.map((r) => {
        const status = String(r.status);
        return {
          status,
          label: formatStatusLabel(status),
          count: toInt(r.count),
          amount: toNumber(r.amount),
        };
      }),
      methodDistribution: methodList.sort((a, b) => b.amount - a.amount),
      rows: rowsRes.rows.map((r) => ({
        id: String(r.id),
        transactionId: String(r.transaction_id),
        businessName: String(r.business_name),
        customerName: r.customer_name ? String(r.customer_name) : null,
        invoiceNumber: r.invoice_numbers ? String(r.invoice_numbers) : null,
        paymentDate: toIso(r.payment_date),
        paymentMethod: String(r.payment_method),
        transactionAmount: toNumber(r.transaction_amount),
        paymentStatus: String(r.payment_status),
        referenceId: r.references ? String(r.references) : null,
        currency: String(r.currency || 'INR'),
      })),
      total: toInt(countRes.rows[0]?.total),
    };
  }

  /* ── 5. Subscription Report ───────────────────────────────────────────────── */

  async function getSubscriptionReport(
    filters: ReportFilterDto,
    forExport = false,
  ): Promise<SubscriptionRawResult> {
    const pg = assertPool();
    const { whereSql, params, win } = buildSubscriptionConditions(filters);

    const sortExpr = (filters.sortBy && SUBSCRIPTION_SORT_MAP[filters.sortBy]) || 's.created_at';
    const sortDir = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const rowParams = forExport
      ? [...params, 5000]
      : [...params, filters.limit, (filters.page - 1) * filters.limit];
    const limitClause = forExport
      ? `LIMIT $${rowParams.length}`
      : `LIMIT $${rowParams.length - 1} OFFSET $${rowParams.length}`;

    const growthParams: unknown[] = [
      win.currentStartIso,
      win.currentEndIso,
      win.prevStartIso,
      win.prevEndIso,
    ];
    const extraGrowthClauses: string[] = [];
    if (filters.businessId) {
      growthParams.push(filters.businessId);
      extraGrowthClauses.push(`AND s.business_id = $${growthParams.length}`);
    }
    if (filters.subscriptionScope === 'customer') {
      extraGrowthClauses.push(`AND s.customer_id IS NOT NULL`);
    } else if (filters.subscriptionScope === 'business') {
      extraGrowthClauses.push(`AND s.customer_id IS NULL`);
    }

    const subJoins = `
      JOIN businesses b ON b.id = s.business_id
      JOIN plans pl ON pl.id = s.plan_id
      LEFT JOIN customer_profiles cp ON cp.id = s.customer_id
      LEFT JOIN users cu ON cu.id = cp.user_id
    `;

    const [summaryRes, growthRes, trendRes, statusRes, planRes, countRes, rowsRes] =
      await Promise.all([
        pg.query(
          `
          SELECT
            COUNT(*)::int AS total_subscriptions,
            COUNT(*) FILTER (WHERE s.status = 'ACTIVE')::int AS active_subscriptions,
            COUNT(*) FILTER (
              WHERE s.trial_end_date IS NOT NULL
                AND s.trial_end_date >= NOW()
                AND s.status IN ('ACTIVE', 'PENDING')
            )::int AS trial_subscriptions,
            COUNT(*) FILTER (WHERE s.status = 'EXPIRED')::int AS expired_subscriptions,
            COUNT(*) FILTER (WHERE s.status = 'CANCELLED')::int AS cancelled_subscriptions,
            COUNT(*) FILTER (WHERE s.status = 'PENDING')::int AS pending_subscriptions,
            COUNT(*) FILTER (
              WHERE s.status = 'ACTIVE'
                AND s.next_billing_date IS NOT NULL
                AND s.next_billing_date >= NOW()
                AND s.next_billing_date <= NOW() + INTERVAL '30 days'
            )::int AS upcoming_renewals,
            COUNT(*) FILTER (
              WHERE s.status = 'ACTIVE'
                AND s.next_billing_date IS NOT NULL
                AND DATE_TRUNC('month', s.next_billing_date AT TIME ZONE 'UTC') = DATE_TRUNC('month', NOW() AT TIME ZONE 'UTC')
            )::int AS monthly_renewals,
            COUNT(*) FILTER (WHERE s.customer_id IS NOT NULL)::int AS customer_subscriptions,
            COUNT(*) FILTER (WHERE s.customer_id IS NULL)::int AS business_subscriptions
          FROM subscriptions s
          ${subJoins}
          ${whereSql}
          `,
          params,
        ),
        pg.query(
          `
          SELECT
            COUNT(*) FILTER (WHERE s.start_date >= $1::timestamptz AND s.start_date <= $2::timestamptz)::int AS current_subs,
            COUNT(*) FILTER (WHERE s.start_date >= $3::timestamptz AND s.start_date <= $4::timestamptz)::int AS previous_subs
          FROM subscriptions s
          WHERE TRUE
          ${extraGrowthClauses.join(' ')}
          `,
          growthParams,
        ),
        pg.query(
          `
          SELECT
            TO_CHAR(DATE_TRUNC('month', s.start_date AT TIME ZONE 'UTC'), 'YYYY-MM') AS period,
            COUNT(*)::int AS new_subscriptions,
            COUNT(*) FILTER (WHERE s.status = 'CANCELLED')::int AS cancelled_subscriptions
          FROM subscriptions s
          ${subJoins}
          ${whereSql}
          GROUP BY 1
          ORDER BY 1 ASC
          `,
          params,
        ),
        pg.query(
          `
          SELECT
            s.status,
            COUNT(*)::int AS count,
            COALESCE(SUM(s.amount), 0) AS amount
          FROM subscriptions s
          ${subJoins}
          ${whereSql}
          GROUP BY s.status
          ORDER BY count DESC
          `,
          params,
        ),
        pg.query(
          `
          SELECT
            COALESCE(NULLIF(TRIM(pl.display_name), ''), pl.name) AS plan_name,
            COUNT(*)::int AS count,
            COALESCE(SUM(s.amount), 0) AS revenue_value
          FROM subscriptions s
          ${subJoins}
          ${whereSql}
          GROUP BY 1
          ORDER BY count DESC
          LIMIT 12
          `,
          params,
        ),
        pg.query(
          `
          SELECT COUNT(*)::int AS total
          FROM subscriptions s
          ${subJoins}
          ${whereSql}
          `,
          params,
        ),
        pg.query(
          `
          SELECT
            s.id,
            s.subscription_number,
            cu.full_name AS customer_name,
            cu.email AS customer_email,
            b.name AS business_name,
            COALESCE(NULLIF(TRIM(pl.display_name), ''), pl.name) AS subscription_plan,
            CASE WHEN s.customer_id IS NOT NULL THEN 'CUSTOMER' ELSE 'BUSINESS' END AS scope,
            s.start_date,
            s.end_date,
            s.next_billing_date,
            s.amount,
            s.billing_cycle,
            s.status,
            s.currency
          FROM subscriptions s
          ${subJoins}
          ${whereSql}
          ORDER BY ${sortExpr} ${sortDir}, s.created_at DESC
          ${limitClause}
          `,
          rowParams,
        ),
      ]);

    const s = summaryRes.rows[0] ?? {};
    const g = growthRes.rows[0] ?? {};

    let cumulative = 0;
    const growthTrend: SubscriptionTrendPointDto[] = trendRes.rows.map((r) => {
      const created = toInt(r.new_subscriptions);
      const cancelled = toInt(r.cancelled_subscriptions);
      cumulative += Math.max(created - cancelled, 0);
      return {
        period: String(r.period),
        label: formatPeriodLabel(String(r.period)),
        newSubscriptions: created,
        activeCumulative: cumulative,
        cancelledSubscriptions: cancelled,
      };
    });

    return {
      summary: {
        totalSubscriptions: toInt(s.total_subscriptions),
        activeSubscriptions: toInt(s.active_subscriptions),
        trialSubscriptions: toInt(s.trial_subscriptions),
        expiredSubscriptions: toInt(s.expired_subscriptions),
        cancelledSubscriptions: toInt(s.cancelled_subscriptions),
        pendingSubscriptions: toInt(s.pending_subscriptions),
        upcomingRenewals: toInt(s.upcoming_renewals),
        monthlyRenewals: toInt(s.monthly_renewals),
        subscriptionGrowthPercentage: calculateGrowthPercentage(
          toInt(g.current_subs),
          toInt(g.previous_subs),
        ),
        customerSubscriptions: toInt(s.customer_subscriptions),
        businessSubscriptions: toInt(s.business_subscriptions),
        currency: 'INR',
      },
      growthTrend,
      statusDistribution: statusRes.rows.map((r) => {
        const status = String(r.status);
        return {
          status,
          label: formatStatusLabel(status),
          count: toInt(r.count),
          amount: toNumber(r.amount),
        };
      }),
      planDistribution: planRes.rows.map((r) => ({
        planName: String(r.plan_name),
        count: toInt(r.count),
        revenueValue: toNumber(r.revenue_value),
      })),
      rows: rowsRes.rows.map((r) => ({
        id: String(r.id),
        subscriptionNumber: String(r.subscription_number),
        customerName: r.customer_name ? String(r.customer_name) : null,
        customerEmail: r.customer_email ? String(r.customer_email) : null,
        businessName: String(r.business_name),
        subscriptionPlan: String(r.subscription_plan),
        scope: String(r.scope) as 'CUSTOMER' | 'BUSINESS',
        startDate: toIso(r.start_date),
        endDate: toNullableIso(r.end_date),
        nextRenewalDate: toNullableIso(r.next_billing_date),
        subscriptionAmount: toNumber(r.amount),
        billingCycle: String(r.billing_cycle),
        subscriptionStatus: String(r.status),
        currency: String(r.currency || 'INR'),
      })),
      total: toInt(countRes.rows[0]?.total),
    };
  }

  return {
    listBusinessOptions,
    getBusinessNameById,
    getSalesReport,
    getRevenueReport,
    getInvoiceReport,
    getPaymentReport,
    getSubscriptionReport,
  };
}

export type ReportRepository = ReturnType<typeof createReportRepository>;
