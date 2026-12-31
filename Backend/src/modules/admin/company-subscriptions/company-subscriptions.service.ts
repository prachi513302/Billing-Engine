/**
 * Super Admin: what each company sells to its own customers
 * (`business_offerings` / `customer_purchases`). The platform's own plans, which
 * companies buy from BillSphere, are not counted here.
 */
import type { Pool } from 'pg';
import { NotFoundError, ServiceUnavailableError } from '../../../utils/app-error';
import type { ListCompanySubscriptionsQuery } from './company-subscriptions.validation';

export interface CompanyMetricsDto {
  plansOffered: number;
  totalCustomers: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  customerPurchases: number;
  revenue: number;
}

export interface CompanySubscriptionRowDto extends CompanyMetricsDto {
  businessId: string;
  companyName: string;
  email: string;
  status: string;
}

export interface CompanySubscriptionSummaryDto {
  totalCompanies: number;
  totalActiveSubscriptions: number;
  totalCustomerPurchases: number;
  totalCustomerRevenue: number;
}

export interface CompanyPlanDto {
  offeringId: string;
  name: string;
  type: 'SUBSCRIPTION' | 'ONE_TIME';
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
  price: number;
  billingIntervalUnit: 'MONTH' | 'YEAR' | null;
  billingIntervalCount: number | null;
  totalCustomers: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  customerPurchases: number;
  revenue: number;
}

/**
 * `sales` is every successful customer payment. A held payment was captured for a
 * plan change that could not be applied, so it gave no subscription; it stops
 * counting as revenue once it is resolved with a refund.
 *
 * `customer_subscriptions` is one row per customer and plan, so renewing a plan
 * does not leave an extra "expired" subscription behind. Plans a customer has
 * switched away from are neither active nor expired.
 */
const SALES_CTE = `
  WITH sales AS (
    SELECT p.business_id, p.customer_id, p.offering_id, p.offering_type, p.amount,
           p.access_ends_at, p.replaced_by_purchase_id,
           COALESCE(c.status IN ('NEEDS_RECONCILIATION', 'RESOLVED'), FALSE) AS held,
           COALESCE(c.status = 'RESOLVED' AND c.refund_reference IS NOT NULL, FALSE) AS refunded
    FROM customer_purchases p
    LEFT JOIN customer_plan_changes c ON c.payment_purchase_id = p.id
    WHERE p.status = 'SUCCESS'
  ),
  customer_subscriptions AS (
    SELECT business_id, customer_id, offering_id,
           BOOL_OR(access_ends_at IS NULL OR access_ends_at > NOW()) AS is_active
    FROM sales
    WHERE offering_type = 'SUBSCRIPTION' AND NOT held AND replaced_by_purchase_id IS NULL
    GROUP BY business_id, customer_id, offering_id
  )
`;

/** Aggregates of `sales`, shared by the company and plan queries. */
const SALES_COLUMNS = `
  COUNT(DISTINCT customer_id) FILTER (WHERE NOT held) AS total_customers,
  COUNT(*) FILTER (WHERE NOT held AND amount > 0) AS customer_purchases,
  COALESCE(SUM(amount) FILTER (WHERE NOT refunded), 0) AS revenue
`;

/**
 * One row per company. Customers and purchases cover subscription plans only;
 * revenue covers every successful payment, one-time services included.
 */
const COMPANY_METRICS_CTE = `${SALES_CTE},
  plan_counts AS (
    SELECT business_id, COUNT(*) AS plans_offered
    FROM business_offerings
    WHERE offering_type = 'SUBSCRIPTION' AND status = 'ACTIVE'
    GROUP BY business_id
  ),
  buyer_counts AS (
    SELECT business_id,
           COUNT(DISTINCT customer_id) FILTER (WHERE NOT held) AS total_customers,
           COUNT(*) FILTER (WHERE NOT held AND amount > 0) AS customer_purchases
    FROM sales
    WHERE offering_type = 'SUBSCRIPTION'
    GROUP BY business_id
  ),
  revenue_totals AS (
    SELECT business_id, SUM(amount) AS revenue
    FROM sales
    WHERE NOT refunded
    GROUP BY business_id
  ),
  subscription_counts AS (
    SELECT business_id,
           COUNT(*) FILTER (WHERE is_active) AS active_subscriptions,
           COUNT(*) FILTER (WHERE NOT is_active) AS expired_subscriptions
    FROM customer_subscriptions
    GROUP BY business_id
  ),
  company_metrics AS (
    SELECT b.id AS business_id, b.name, b.email, b.status,
           COALESCE(pc.plans_offered, 0) AS plans_offered,
           COALESCE(bc.total_customers, 0) AS total_customers,
           COALESCE(sc.active_subscriptions, 0) AS active_subscriptions,
           COALESCE(sc.expired_subscriptions, 0) AS expired_subscriptions,
           COALESCE(bc.customer_purchases, 0) AS customer_purchases,
           COALESCE(rt.revenue, 0) AS revenue
    FROM businesses b
    LEFT JOIN plan_counts pc ON pc.business_id = b.id
    LEFT JOIN buyer_counts bc ON bc.business_id = b.id
    LEFT JOIN revenue_totals rt ON rt.business_id = b.id
    LEFT JOIN subscription_counts sc ON sc.business_id = b.id
  )
`;

type Row = Record<string, unknown>;

function toCompany(row: Row): CompanySubscriptionRowDto {
  return {
    businessId: String(row.business_id),
    companyName: String(row.name),
    email: String(row.email),
    status: String(row.status),
    plansOffered: Number(row.plans_offered),
    totalCustomers: Number(row.total_customers),
    activeSubscriptions: Number(row.active_subscriptions),
    expiredSubscriptions: Number(row.expired_subscriptions),
    customerPurchases: Number(row.customer_purchases),
    revenue: Number(row.revenue),
  };
}

export function createAdminCompanySubscriptionsService(pool: Pool | null) {
  function db(): Pool {
    if (!pool) {
      throw new ServiceUnavailableError('This needs a PostgreSQL database.', 'DATABASE_UNAVAILABLE');
    }
    return pool;
  }

  return {
    /** The summary always covers every company; search and paging only narrow the table. */
    async list(query: ListCompanySubscriptionsQuery) {
      const where = query.search ? 'WHERE name ILIKE $1 OR email ILIKE $1' : '';
      const params: unknown[] = query.search ? [`%${query.search}%`] : [];

      const [summaryRes, countRes, rowsRes] = await Promise.all([
        db().query(
          `${COMPANY_METRICS_CTE}
           SELECT COUNT(*) AS total_companies,
                  COALESCE(SUM(active_subscriptions), 0) AS active_subscriptions,
                  COALESCE(SUM(customer_purchases), 0) AS customer_purchases,
                  COALESCE(SUM(revenue), 0) AS revenue
           FROM company_metrics`,
        ),
        db().query(`SELECT COUNT(*) AS total FROM businesses ${where}`, params),
        db().query(
          `${COMPANY_METRICS_CTE}
           SELECT * FROM company_metrics
           ${where}
           ORDER BY LOWER(name), business_id
           LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, query.limit, (query.page - 1) * query.limit],
        ),
      ]);

      const summary = summaryRes.rows[0];
      const total = Number(countRes.rows[0].total);

      return {
        summary: {
          totalCompanies: Number(summary.total_companies),
          totalActiveSubscriptions: Number(summary.active_subscriptions),
          totalCustomerPurchases: Number(summary.customer_purchases),
          totalCustomerRevenue: Number(summary.revenue),
        } satisfies CompanySubscriptionSummaryDto,
        companies: rowsRes.rows.map(toCompany),
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: Math.max(Math.ceil(total / query.limit), 1),
        },
      };
    },

    /** One company with a row per plan or service. Archived ones show only if they sold. */
    async details(businessId: string) {
      const companyRes = await db().query(
        `${COMPANY_METRICS_CTE} SELECT * FROM company_metrics WHERE business_id = $1`,
        [businessId],
      );
      if (!companyRes.rows[0]) {
        throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
      }

      const plansRes = await db().query(
        `${SALES_CTE},
         plan_sales AS (
           SELECT offering_id, ${SALES_COLUMNS}
           FROM sales WHERE business_id = $1 GROUP BY offering_id
         ),
         plan_subscriptions AS (
           SELECT offering_id,
                  COUNT(*) FILTER (WHERE is_active) AS active_subscriptions,
                  COUNT(*) FILTER (WHERE NOT is_active) AS expired_subscriptions
           FROM customer_subscriptions WHERE business_id = $1 GROUP BY offering_id
         )
         SELECT o.id, o.name, o.offering_type, o.status, o.price,
                o.billing_interval_unit, o.billing_interval_count,
                COALESCE(s.total_customers, 0) AS total_customers,
                COALESCE(cs.active_subscriptions, 0) AS active_subscriptions,
                COALESCE(cs.expired_subscriptions, 0) AS expired_subscriptions,
                COALESCE(s.customer_purchases, 0) AS customer_purchases,
                COALESCE(s.revenue, 0) AS revenue
         FROM business_offerings o
         LEFT JOIN plan_sales s ON s.offering_id = o.id
         LEFT JOIN plan_subscriptions cs ON cs.offering_id = o.id
         WHERE o.business_id = $1 AND o.offering_type IN ('SUBSCRIPTION', 'ONE_TIME')
           AND (o.status <> 'ARCHIVED' OR s.offering_id IS NOT NULL)
         ORDER BY o.offering_type DESC, LOWER(o.name), o.id`,
        [businessId],
      );

      return {
        company: toCompany(companyRes.rows[0]),
        plans: plansRes.rows.map(
          (row): CompanyPlanDto => ({
            offeringId: String(row.id),
            name: String(row.name),
            type: row.offering_type,
            status: row.status,
            price: Number(row.price),
            billingIntervalUnit: row.billing_interval_unit ?? null,
            billingIntervalCount: row.billing_interval_count ?? null,
            totalCustomers: Number(row.total_customers),
            activeSubscriptions: Number(row.active_subscriptions),
            expiredSubscriptions: Number(row.expired_subscriptions),
            customerPurchases: Number(row.customer_purchases),
            revenue: Number(row.revenue),
          }),
        ),
      };
    },
  };
}

export type AdminCompanySubscriptionsService = ReturnType<
  typeof createAdminCompanySubscriptionsService
>;
