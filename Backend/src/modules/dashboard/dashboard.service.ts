import { getCache, setCache } from '../../config/redis-cache';
import { NotFoundError } from '../../utils/app-error';
import type { BusinessDashboardRepository } from './dashboard.repository';
import type {
  BusinessNotificationsDto,
  BusinessSubscriptionDto,
  DashboardAnalyticsDto,
  DashboardOverviewDto,
  DashboardPeriod,
  DateRangeFilter,
  InvoiceStatusBucket,
  PaymentStatus,
  RecentActivityDto,
} from './dashboard.types';

const INVOICE_STATUS_ORDER: InvoiceStatusBucket[] = [
  'PAID',
  'PENDING',
  'OVERDUE',
  'DRAFT',
  'CANCELLED',
];

const INVOICE_STATUS_LABELS: Record<InvoiceStatusBucket, string> = {
  PAID: 'Paid',
  PENDING: 'Pending',
  OVERDUE: 'Overdue',
  DRAFT: 'Draft',
  CANCELLED: 'Cancelled',
};

const PAYMENT_STATUS_ORDER: PaymentStatus[] = ['SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'];

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  SUCCESS: 'Successful',
  PENDING: 'Pending',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
};

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatBucketLabel(date: Date, granularity: 'day' | 'month'): string {
  if (granularity === 'day') {
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    });
  }
  return date.toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

function resolveDateRange(filter: DateRangeFilter): {
  period: DashboardPeriod;
  startUtc: Date;
  endUtc: Date;
  granularity: 'day' | 'month';
} {
  const now = new Date();
  const endTodayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
  );

  if (filter.period === 'custom' && filter.startDate && filter.endDate) {
    const startUtc = new Date(`${filter.startDate}T00:00:00.000Z`);
    const endUtc = new Date(`${filter.endDate}T23:59:59.999Z`);
    const diffDays = (endUtc.getTime() - startUtc.getTime()) / MS_PER_DAY;
    return {
      period: 'custom',
      startUtc,
      endUtc,
      granularity: diffDays <= 62 ? 'day' : 'month',
    };
  }

  if (filter.period === '7days') {
    const startUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6, 0, 0, 0, 0),
    );
    return { period: '7days', startUtc, endUtc: endTodayUtc, granularity: 'day' };
  }

  if (filter.period === '30days') {
    const startUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29, 0, 0, 0, 0),
    );
    return { period: '30days', startUtc, endUtc: endTodayUtc, granularity: 'day' };
  }

  const months = filter.period === '1year' ? 12 : 6;
  const startUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1, 0, 0, 0, 0),
  );
  return {
    period: filter.period === '1year' ? '1year' : '6months',
    startUtc,
    endUtc: endTodayUtc,
    granularity: 'month',
  };
}

async function withCache<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
): Promise<T> {
  const cached = await getCache<T>(key);
  if (cached !== null) {
    return cached;
  }
  const fresh = await fetcher();
  await setCache(key, fresh, ttlSeconds);
  return fresh;
}

export function createBusinessDashboardService(repository: BusinessDashboardRepository) {
  async function getOverview(businessId: string): Promise<DashboardOverviewDto> {
    const cacheKey = `business:dashboard:${businessId}:overview`;
    return withCache(cacheKey, 60, async () => {
      const raw = await repository.getOverview(businessId);
      return {
        totalRevenue: raw.totalRevenue,
        totalInvoices: raw.totalInvoices,
        paidInvoices: raw.paidInvoices,
        pendingInvoices: raw.pendingInvoices,
        overdueInvoices: raw.overdueInvoices,
        draftInvoices: raw.draftInvoices,
        cancelledInvoices: raw.cancelledInvoices,
        totalCustomers: raw.totalCustomers,
        currency: raw.currency,
        business: raw.business,
      };
    });
  }

  async function getAnalytics(
    businessId: string,
    filter: DateRangeFilter,
  ): Promise<DashboardAnalyticsDto> {
    const { period, startUtc, endUtc, granularity } = resolveDateRange(filter);
    const startKey = startUtc.toISOString().slice(0, 10);
    const endKey = endUtc.toISOString().slice(0, 10);
    const cacheKey = `business:dashboard:${businessId}:analytics:${period}:${startKey}:${endKey}`;

    return withCache(cacheKey, 120, async () => {
      const [
        currency,
        revenueRows,
        invoiceStatusRows,
        invoiceGenRows,
        paymentStatusRows,
        paymentTrendRows,
      ] = await Promise.all([
        repository.getConfiguredCurrency(),
        repository.getRevenueSeries(businessId, startUtc, endUtc, granularity),
        repository.getInvoiceStatusBreakdown(businessId, startUtc, endUtc),
        repository.getInvoiceGenerationSeries(businessId, startUtc, endUtc, granularity),
        repository.getPaymentStatusBreakdown(businessId, startUtc, endUtc),
        repository.getPaymentTrendSeries(businessId, startUtc, endUtc, granularity),
      ]);

      const revenueTrend = revenueRows.map((row) => ({
        label: formatBucketLabel(row.bucketDate, granularity),
        date: row.bucketDate.toISOString().slice(0, 10),
        revenue: row.revenue,
      }));
      const totalRevenueInPeriod = roundMoney(
        revenueTrend.reduce((sum, pt) => sum + pt.revenue, 0),
      );

      const invoiceStatusMap = new Map<InvoiceStatusBucket, { count: number; amount: number }>();
      for (const row of invoiceStatusRows) {
        invoiceStatusMap.set(row.status, { count: row.count, amount: row.amount });
      }
      const invoiceStatusItems = INVOICE_STATUS_ORDER.map((status) => ({
        status,
        label: INVOICE_STATUS_LABELS[status],
        count: invoiceStatusMap.get(status)?.count ?? 0,
        amount: invoiceStatusMap.get(status)?.amount ?? 0,
      }));
      const invoiceStatusTotal = invoiceStatusItems.reduce((sum, item) => sum + item.count, 0);

      const invoiceGeneration = invoiceGenRows.map((row) => ({
        label: formatBucketLabel(row.bucketDate, granularity),
        date: row.bucketDate.toISOString().slice(0, 10),
        total: row.total,
        paid: row.paid,
        pending: row.pending,
        overdue: row.overdue,
      }));

      const paymentStatusMap = new Map<PaymentStatus, { count: number; amount: number }>();
      for (const row of paymentStatusRows) {
        paymentStatusMap.set(row.status, { count: row.count, amount: row.amount });
      }
      const paymentStatusBreakdown = PAYMENT_STATUS_ORDER.map((status) => ({
        status,
        label: PAYMENT_STATUS_LABELS[status],
        count: paymentStatusMap.get(status)?.count ?? 0,
        amount: paymentStatusMap.get(status)?.amount ?? 0,
      }));
      const totalTransactions = paymentStatusBreakdown.reduce((sum, item) => sum + item.count, 0);
      const totalCollected = paymentStatusMap.get('SUCCESS')?.amount ?? 0;

      const paymentTrend = paymentTrendRows.map((row) => ({
        label: formatBucketLabel(row.bucketDate, granularity),
        date: row.bucketDate.toISOString().slice(0, 10),
        successful: row.successful,
        pending: row.pending,
        failed: row.failed,
        refunded: row.refunded,
      }));

      return {
        period,
        startDate: startKey,
        endDate: endKey,
        granularity,
        currency,
        totalRevenueInPeriod,
        revenueTrend,
        invoiceStatus: {
          total: invoiceStatusTotal,
          items: invoiceStatusItems,
        },
        invoiceGeneration,
        paymentOverview: {
          totalTransactions,
          totalCollected,
          statusBreakdown: paymentStatusBreakdown,
          trend: paymentTrend,
        },
      };
    });
  }

  async function getRecentActivity(businessId: string, limit = 8): Promise<RecentActivityDto> {
    const safeLimit = Math.min(Math.max(Math.trunc(limit) || 8, 1), 25);
    const cacheKey = `business:dashboard:${businessId}:recent:${safeLimit}`;

    return withCache(cacheKey, 60, async () => {
      const [currency, recentInvoices, recentPayments, recentCustomerActivity] = await Promise.all([
        repository.getConfiguredCurrency(),
        repository.getRecentInvoices(businessId, safeLimit),
        repository.getRecentPayments(businessId, safeLimit),
        repository.getRecentCustomerActivity(businessId, safeLimit),
      ]);

      return {
        currency,
        recentInvoices,
        recentPayments,
        recentCustomerActivity,
      };
    });
  }

  async function getSubscription(businessId: string): Promise<BusinessSubscriptionDto | null> {
    const cacheKey = `business:dashboard:${businessId}:subscription`;

    return withCache(cacheKey, 60, async () => {
      const sub = await repository.getCurrentSubscription(businessId);
      if (!sub) return null;

      const nowMs = Date.now();
      const effectiveEndDate = sub.endDate ?? sub.nextBillingDate;

      let remainingDays: number | null = null;
      let totalDays: number | null = null;

      if (effectiveEndDate) {
        const diffMs = effectiveEndDate.getTime() - nowMs;
        remainingDays = Math.max(0, Math.ceil(diffMs / MS_PER_DAY));
        const spanMs = effectiveEndDate.getTime() - sub.startDate.getTime();
        totalDays = spanMs > 0 ? Math.max(1, Math.ceil(spanMs / MS_PER_DAY)) : null;
      }

      const isExpiringSoon =
        sub.status === 'ACTIVE' && remainingDays !== null && remainingDays <= 14;

      return {
        id: sub.id,
        subscriptionNumber: sub.subscriptionNumber,
        planId: sub.planId,
        planName: sub.planName,
        planDisplayName: sub.planDisplayName,
        billingCycle: sub.billingCycle,
        amount: sub.amount,
        currency: sub.currency,
        status: sub.status,
        startDate: sub.startDate.toISOString(),
        endDate: sub.endDate ? sub.endDate.toISOString() : null,
        nextBillingDate: sub.nextBillingDate ? sub.nextBillingDate.toISOString() : null,
        autoRenew: sub.autoRenew,
        remainingDays,
        totalDays,
        isExpiringSoon,
      };
    });
  }

  async function getNotifications(
    businessId: string,
    userEmail: string,
    limit = 10,
  ): Promise<BusinessNotificationsDto> {
    return repository.getAuthorizedNotifications(businessId, userEmail, limit);
  }

  async function markNotificationRead(
    businessId: string,
    userEmail: string,
    notificationId: string,
  ): Promise<void> {
    const updated = await repository.markNotificationRead(businessId, userEmail, notificationId);
    if (!updated) {
      throw new NotFoundError('Notification not found.', 'NOTIFICATION_NOT_FOUND');
    }
  }

  async function markAllNotificationsRead(
    businessId: string,
    userEmail: string,
  ): Promise<{ markedCount: number }> {
    const markedCount = await repository.markAllNotificationsRead(businessId, userEmail);
    return { markedCount };
  }

  return {
    getOverview,
    getAnalytics,
    getRecentActivity,
    getSubscription,
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  };
}

export type BusinessDashboardService = ReturnType<typeof createBusinessDashboardService>;
