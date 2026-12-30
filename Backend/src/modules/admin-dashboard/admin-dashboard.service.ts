
import type { Pool } from 'pg';
import { getCache, setCache } from '../../config/redis-cache';
import { DASHBOARD_CACHE_KEYS } from './admin-dashboard.cache';
import type {
  BusinessStatus,
  DashboardOverviewDto,
  PaymentStatus,
  RecentBusinessDto,
  RecentTransactionDto,
  RevenuePeriod,
  RevenuePointDto,
  RevenueSeriesDto,
  SubscriptionDistributionDto,
  SubscriptionStatus,
} from './admin-dashboard.types';

const SUBSCRIPTION_LABELS: Record<SubscriptionStatus, string> = {
  ACTIVE: 'Active',
  PENDING: 'Pending',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
};

const SUBSCRIPTION_ORDER: SubscriptionStatus[] = [
  'ACTIVE',
  'PENDING',
  'EXPIRED',
  'CANCELLED',
];

function toNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

function toIsoString(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.length > 0) {
    return new Date(val).toISOString();
  }
  return new Date().toISOString();
}

function buildEmptyRevenuePoints(period: RevenuePeriod): RevenuePointDto[] {
  const now = new Date();
  const points: RevenuePointDto[] = [];

  if (period === '7days' || period === '30days') {
    const days = period === '7days' ? 7 : 30;

    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate() - i,
        ),
      );

      points.push({
        label: d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          timeZone: 'UTC',
        }),
        date: d.toISOString().slice(0, 10),
        revenue: 0,
      });
    }

    return points;
  }

  const months = period === '6months' ? 6 : 12;

  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1),
    );

    points.push({
      label: d.toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      }),
      date: d.toISOString().slice(0, 10),
      revenue: 0,
    });
  }

  return points;
}

// Redis cache helper
async function withCache<T>(
  key: string,
  ttlSeconds: number,
  fetchData: () => Promise<T>,
): Promise<T> {
  const cached = await getCache<T>(key);

  if (cached !== null) {
    return cached;
  }

  const data = await fetchData();

  await setCache(key, data, ttlSeconds);

  return data;
}

export function createAdminDashboardService(pool: Pool | null) {

  // =====================================================
  // 1. DATABASE FUNCTIONS (PostgreSQL)
  // =====================================================

  async function fetchOverview(): Promise<DashboardOverviewDto> {
    if (!pool) {
      return {
        totalBusinesses: 0,
        activeBusinesses: 0,
        totalSubscriptions: 0,
        activeSubscriptions: 0,
        monthlyRecurringRevenue: 0,
        totalRevenue: 0,
        pendingPayments: 0,
        failedPayments: 0,
        currency: 'INR',
      };
    }

    const [bizRes, subRes, payRes] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_businesses,
          COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active_businesses
        FROM businesses
      `),

      pool.query(`
        SELECT
          COUNT(*)::int AS total_subscriptions,
          COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active_subscriptions,
          COALESCE(
            SUM(
              CASE
                WHEN status = 'ACTIVE' AND billing_cycle = 'YEARLY'
                  THEN amount / 12.0
                WHEN status = 'ACTIVE'
                  THEN amount
                ELSE 0
              END
            ),
            0
          ) AS mrr
        FROM subscriptions
      `),

      pool.query(`
        SELECT
          COALESCE(
            SUM(amount - COALESCE(refunded_amount, 0)) FILTER (WHERE status = 'SUCCESS'),
            0
          ) AS total_revenue,
          COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending_payments,
          COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed_payments
        FROM payments
      `),
    ]);

    const biz = bizRes.rows[0] ?? {};
    const sub = subRes.rows[0] ?? {};
    const pay = payRes.rows[0] ?? {};

    return {
      totalBusinesses: toNumber(biz.total_businesses),
      activeBusinesses: toNumber(biz.active_businesses),
      totalSubscriptions: toNumber(sub.total_subscriptions),
      activeSubscriptions: toNumber(sub.active_subscriptions),
      monthlyRecurringRevenue: toNumber(sub.mrr),
      totalRevenue: toNumber(pay.total_revenue),
      pendingPayments: toNumber(pay.pending_payments),
      failedPayments: toNumber(pay.failed_payments),
      currency: 'INR',
    };
  }

  async function fetchRevenue(
    period: RevenuePeriod,
  ): Promise<RevenueSeriesDto> {
    if (!pool) {
      return {
        period,
        currency: 'INR',
        totalRevenue: 0,
        points: buildEmptyRevenuePoints(period),
      };
    }

    let query: string;
    let formatter: (d: Date) => string;

    if (period === '7days' || period === '30days') {
      const days = period === '7days' ? 7 : 30;

      query = `
        WITH buckets AS (
          SELECT generate_series(
            DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC')
              - (($1::int - 1) * INTERVAL '1 day'),
            DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC'),
            INTERVAL '1 day'
          ) AS bucket_date
        )
        SELECT
          b.bucket_date,
          COALESCE(SUM(p.amount - COALESCE(p.refunded_amount, 0)), 0) AS revenue
        FROM buckets b
        LEFT JOIN payments p
          ON p.status = 'SUCCESS'
          AND DATE_TRUNC(
            'day',
            COALESCE(p.paid_at, p.created_at) AT TIME ZONE 'UTC'
          ) = b.bucket_date
        GROUP BY b.bucket_date
        ORDER BY b.bucket_date ASC
      `;

      formatter = (d: Date) =>
        d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          timeZone: 'UTC',
        });

      const res = await pool.query(query, [days]);

      const points: RevenuePointDto[] = res.rows.map((row) => {
        const dt =
          row.bucket_date instanceof Date
            ? row.bucket_date
            : new Date(String(row.bucket_date));

        return {
          label: formatter(dt),
          date: dt.toISOString().slice(0, 10),
          revenue: toNumber(row.revenue),
        };
      });

      const totalRevenue = toNumber(
        points.reduce((sum, p) => sum + p.revenue, 0),
      );

      return {
        period,
        currency: 'INR',
        totalRevenue,
        points,
      };
    }

    const months = period === '6months' ? 6 : 12;

    query = `
      WITH buckets AS (
        SELECT generate_series(
          DATE_TRUNC('month', NOW() AT TIME ZONE 'UTC')
            - (($1::int - 1) * INTERVAL '1 month'),
          DATE_TRUNC('month', NOW() AT TIME ZONE 'UTC'),
          INTERVAL '1 month'
        ) AS bucket_date
      )
      SELECT
        b.bucket_date,
        COALESCE(SUM(p.amount - COALESCE(p.refunded_amount, 0)), 0) AS revenue
      FROM buckets b
      LEFT JOIN payments p
        ON p.status = 'SUCCESS'
        AND DATE_TRUNC(
          'month',
          COALESCE(p.paid_at, p.created_at) AT TIME ZONE 'UTC'
        ) = b.bucket_date
      GROUP BY b.bucket_date
      ORDER BY b.bucket_date ASC
    `;

    formatter = (d: Date) =>
      d.toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      });

    const res = await pool.query(query, [months]);

    const points: RevenuePointDto[] = res.rows.map((row) => {
      const dt =
        row.bucket_date instanceof Date
          ? row.bucket_date
          : new Date(String(row.bucket_date));

      return {
        label: formatter(dt),
        date: dt.toISOString().slice(0, 10),
        revenue: toNumber(row.revenue),
      };
    });

    const totalRevenue = toNumber(
      points.reduce((sum, p) => sum + p.revenue, 0),
    );

    return {
      period,
      currency: 'INR',
      totalRevenue,
      points,
    };
  }

  async function fetchSubscriptionDistribution(): Promise<SubscriptionDistributionDto> {
    if (!pool) {
      return {
        total: 0,
        distribution: SUBSCRIPTION_ORDER.map((status) => ({
          status,
          label: SUBSCRIPTION_LABELS[status],
          count: 0,
        })),
      };
    }

    const res = await pool.query(`
      SELECT status, COUNT(*)::int AS count
      FROM subscriptions
      GROUP BY status
    `);

    const countMap = new Map<SubscriptionStatus, number>();

    for (const row of res.rows) {
      const status = String(row.status).toUpperCase() as SubscriptionStatus;

      if (SUBSCRIPTION_ORDER.includes(status)) {
        countMap.set(status, toNumber(row.count));
      }
    }

    const distribution = SUBSCRIPTION_ORDER.map((status) => ({
      status,
      label: SUBSCRIPTION_LABELS[status],
      count: countMap.get(status) ?? 0,
    }));

    const total = distribution.reduce(
      (sum, item) => sum + item.count,
      0,
    );

    return { total, distribution };
  }

  async function fetchRecentBusinesses(
    limit = 10,
  ): Promise<RecentBusinessDto[]> {
    if (!pool) return [];

    const safeLimit = Math.min(
      Math.max(Math.trunc(limit) || 10, 1),
      50,
    );

    const res = await pool.query(
      `
        SELECT
          b.id,
          b.name,
          b.email,
          b.status,
          b.created_at,
          latest_sub.plan_name AS subscription_plan
        FROM businesses b
        LEFT JOIN LATERAL (
          SELECT p.name AS plan_name
          FROM subscriptions s
          JOIN plans p ON p.id = s.plan_id
          WHERE s.business_id = b.id
          ORDER BY s.created_at DESC
          LIMIT 1
        ) latest_sub ON TRUE
        ORDER BY b.created_at DESC
        LIMIT $1
      `,
      [safeLimit],
    );

    return res.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      email: String(row.email),
      registeredAt: toIsoString(row.created_at),
      subscriptionPlan: row.subscription_plan
        ? String(row.subscription_plan)
        : null,
      status: String(row.status) as BusinessStatus,
    }));
  }

  async function fetchRecentTransactions(
    limit = 10,
  ): Promise<RecentTransactionDto[]> {
    if (!pool) return [];

    const safeLimit = Math.min(
      Math.max(Math.trunc(limit) || 10, 1),
      50,
    );

    const res = await pool.query(
      `
        SELECT
          p.id,
          p.transaction_id,
          b.name AS business_name,
          p.plan_name,
          p.amount,
          p.currency,
          COALESCE(p.paid_at, p.created_at) AS payment_date,
          p.status
        FROM payments p
        JOIN businesses b ON b.id = p.business_id
        ORDER BY COALESCE(p.paid_at, p.created_at) DESC
        LIMIT $1
      `,
      [safeLimit],
    );

    return res.rows.map((row) => ({
      id: String(row.id),
      transactionId: String(row.transaction_id),
      businessName: String(row.business_name),
      subscriptionPlan: String(row.plan_name),
      amount: toNumber(row.amount),
      currency: String(row.currency || 'INR'),
      paymentDate: toIsoString(row.payment_date),
      status: String(row.status) as PaymentStatus,
    }));
  }

  // =====================================================
  // 2. REDIS CACHE WRAPPERS
  // =====================================================

  async function getOverview(): Promise<DashboardOverviewDto> {
    return withCache(
      DASHBOARD_CACHE_KEYS.overview,
      60,
      fetchOverview,
    );
  }

  async function getRevenue(
    period: RevenuePeriod,
  ): Promise<RevenueSeriesDto> {
    return withCache(
      DASHBOARD_CACHE_KEYS.revenue(period),
      300,
      () => fetchRevenue(period),
    );
  }

  async function getSubscriptionDistribution(): Promise<SubscriptionDistributionDto> {
    return withCache(
      DASHBOARD_CACHE_KEYS.subscriptions,
      120,
      fetchSubscriptionDistribution,
    );
  }

  async function getRecentBusinesses(
    limit = 10,
  ): Promise<RecentBusinessDto[]> {
    const safeLimit = Math.min(
      Math.max(Math.trunc(limit) || 10, 1),
      50,
    );

    return withCache(
      DASHBOARD_CACHE_KEYS.recentBusinesses(safeLimit),
      60,
      () => fetchRecentBusinesses(safeLimit),
    );
  }

  async function getRecentTransactions(
    limit = 10,
  ): Promise<RecentTransactionDto[]> {
    const safeLimit = Math.min(
      Math.max(Math.trunc(limit) || 10, 1),
      50,
    );

    return withCache(
      DASHBOARD_CACHE_KEYS.recentTransactions(safeLimit),
      60,
      () => fetchRecentTransactions(safeLimit),
    );
  }

  // =====================================================
  // 3. EXPORTED SERVICE METHODS
  // =====================================================

  return {
    getOverview,
    getRevenue,
    getSubscriptionDistribution,
    getRecentBusinesses,
    getRecentTransactions,
  };
}

export type AdminDashboardService = ReturnType<
  typeof createAdminDashboardService
>;
