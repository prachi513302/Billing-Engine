import { apiRequest } from '@/lib/api-client';
import type { PlanFeatures } from '@/types/admin/admin-plan.types';

export interface PublicPlan {
  id: string;
  name: string;
  displayName: string;
  description: string;
  businessCategory: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  allowMonthly: boolean;
  allowAnnual: boolean;
  trialDays: number;
  maxUsers: number | null;
  maxClients: number | null;
  maxInvoices: number | null;
  maxStorageMb: number | null;
  features: PlanFeatures;
  isPopular: boolean;
  updatedAt: string;
}

export function formatPlanPrice(amount: number, currency = 'INR'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const safeCurrency = currency?.trim().toUpperCase() || 'INR';
  const hasDecimals = Math.abs(safeAmount % 1) > 0.001;

  try {
    return new Intl.NumberFormat(safeCurrency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: safeCurrency,
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: hasDecimals ? 2 : 0,
    }).format(safeAmount);
  } catch {
    return `${safeCurrency} ${safeAmount.toLocaleString('en-IN')}`;
  }
}

export function calculateAnnualSavingsPercent(
  monthlyPrice: number,
  annualPrice: number,
): number {
  const yearlyFromMonthly = monthlyPrice * 12;
  if (!Number.isFinite(yearlyFromMonthly) || yearlyFromMonthly <= 0) return 0;
  if (!Number.isFinite(annualPrice) || annualPrice <= 0 || annualPrice >= yearlyFromMonthly) {
    return 0;
  }
  return Math.round(((yearlyFromMonthly - annualPrice) / yearlyFromMonthly) * 100);
}

/**
 * Public plans API client.
 * Uses `skipAuth: true` and `cache: 'no-store'` so unauthenticated visitors always
 * see the latest active plans and prices saved in Admin Plan Management.
 */
export async function fetchPublicPlans(): Promise<PublicPlan[]> {
  const res = await apiRequest<{ plans: PublicPlan[] }>('/plans', {
    method: 'GET',
    skipAuth: true,
    skipRefreshOn401: true,
    cache: 'no-store',
  });
  return Array.isArray(res.data?.plans) ? res.data.plans : [];
}
