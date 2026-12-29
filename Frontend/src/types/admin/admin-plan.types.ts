export type PlanStatus = 'ACTIVE' | 'INACTIVE';

export type BusinessCategory =
  | 'ALL'
  | 'IT_SERVICES'
  | 'CONSULTING'
  | 'MARKETING_AGENCY'
  | 'SOFTWARE_DEVELOPMENT'
  | 'RETAIL'
  | 'OTHER_SERVICES';

export type PlanFeatureKey =
  | 'subscriptionManagement'
  | 'recurringBilling'
  | 'invoiceGeneration'
  | 'paymentProcessing'
  | 'paymentGatewayIntegration'
  | 'automatedPaymentCollection'
  | 'taxCalculationServices'
  | 'creditNoteManagement'
  | 'debitNoteManagement'
  | 'usageBasedBilling'
  | 'meteredBilling'
  | 'prorationManagement'
  | 'dunningManagement'
  | 'refundManagement'
  | 'revenueManagement'
  | 'billingAnalyticsReports'
  | 'customerBillingPortal'
  | 'planPricingManagement'
  | 'multiCurrencyBilling'
  | 'financialReconciliation'
  | 'invoiceReminderServices'
  | 'contractBasedBilling'
  | 'oneTimeBilling'
  | 'subscriptionCancellationManagement'
  | 'billingAutomation';

export type PlanFeatures = Record<PlanFeatureKey, boolean>;

export const BUSINESS_CATEGORY_OPTIONS: Array<{ value: BusinessCategory; label: string }> = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'IT_SERVICES', label: 'IT Services' },
  { value: 'CONSULTING', label: 'Consulting' },
  { value: 'MARKETING_AGENCY', label: 'Marketing Agency' },
  { value: 'SOFTWARE_DEVELOPMENT', label: 'Software Development' },
  { value: 'RETAIL', label: 'Retail' },
  { value: 'OTHER_SERVICES', label: 'Other Services' },
];

export const PLAN_FEATURE_DEFINITIONS: Array<{
  number: number;
  key: PlanFeatureKey;
  label: string;
  description: string;
  tier: 'basic' | 'pro' | 'enterprise';
}> = [
  {
    number: 1,
    key: 'subscriptionManagement',
    label: 'Subscription Management',
    description: 'Manage basic subscriptions',
    tier: 'basic',
  },
  {
    number: 2,
    key: 'recurringBilling',
    label: 'Recurring Billing',
    description: 'Monthly and yearly billing',
    tier: 'basic',
  },
  {
    number: 3,
    key: 'invoiceGeneration',
    label: 'Invoice Generation',
    description: 'Create customer invoices',
    tier: 'basic',
  },
  {
    number: 4,
    key: 'paymentProcessing',
    label: 'Payment Processing',
    description: 'Accept customer payments',
    tier: 'basic',
  },
  {
    number: 5,
    key: 'paymentGatewayIntegration',
    label: 'Payment Gateway Integration',
    description: 'Connect payment gateways',
    tier: 'basic',
  },
  {
    number: 6,
    key: 'automatedPaymentCollection',
    label: 'Automated Payment Collection',
    description: 'Automate recurring collections',
    tier: 'pro',
  },
  {
    number: 7,
    key: 'taxCalculationServices',
    label: 'Tax Calculation Services',
    description: 'Calculate applicable GST',
    tier: 'basic',
  },
  {
    number: 8,
    key: 'creditNoteManagement',
    label: 'Credit Note Management',
    description: 'Issue credit notes',
    tier: 'pro',
  },
  {
    number: 9,
    key: 'debitNoteManagement',
    label: 'Debit Note Management',
    description: 'Issue debit notes',
    tier: 'pro',
  },
  {
    number: 10,
    key: 'usageBasedBilling',
    label: 'Usage-Based Billing',
    description: 'Charge based on usage',
    tier: 'pro',
  },
  {
    number: 11,
    key: 'meteredBilling',
    label: 'Metered Billing',
    description: 'Track consumption metrics',
    tier: 'pro',
  },
  {
    number: 12,
    key: 'prorationManagement',
    label: 'Proration Management',
    description: 'Calculate partial charges',
    tier: 'pro',
  },
  {
    number: 13,
    key: 'dunningManagement',
    label: 'Dunning Management',
    description: 'Retry failed payments',
    tier: 'pro',
  },
  {
    number: 14,
    key: 'refundManagement',
    label: 'Refund Management',
    description: 'Manage customer refunds',
    tier: 'pro',
  },
  {
    number: 15,
    key: 'revenueManagement',
    label: 'Revenue Management',
    description: 'Track business revenue',
    tier: 'pro',
  },
  {
    number: 16,
    key: 'billingAnalyticsReports',
    label: 'Billing Analytics & Reports',
    description: 'Advanced billing reports',
    tier: 'pro',
  },
  {
    number: 17,
    key: 'customerBillingPortal',
    label: 'Customer Billing Portal',
    description: 'Customer self-service portal',
    tier: 'pro',
  },
  {
    number: 18,
    key: 'planPricingManagement',
    label: 'Plan & Pricing Management',
    description: 'Create billing plans',
    tier: 'basic',
  },
  {
    number: 19,
    key: 'multiCurrencyBilling',
    label: 'Multi-Currency Billing',
    description: 'Support international currencies',
    tier: 'enterprise',
  },
  {
    number: 20,
    key: 'financialReconciliation',
    label: 'Financial Reconciliation',
    description: 'Match payments and invoices',
    tier: 'enterprise',
  },
  {
    number: 21,
    key: 'invoiceReminderServices',
    label: 'Invoice Reminder Services',
    description: 'Send payment reminders',
    tier: 'basic',
  },
  {
    number: 22,
    key: 'contractBasedBilling',
    label: 'Contract-Based Billing',
    description: 'Automate contract-based charges',
    tier: 'enterprise',
  },
  {
    number: 23,
    key: 'oneTimeBilling',
    label: 'One-Time Billing',
    description: 'Charge one-time payments',
    tier: 'basic',
  },
  {
    number: 24,
    key: 'subscriptionCancellationManagement',
    label: 'Subscription Cancellation Management',
    description: 'Manage cancellations',
    tier: 'pro',
  },
  {
    number: 25,
    key: 'billingAutomation',
    label: 'Billing Automation',
    description: 'Advanced end-to-end automation',
    tier: 'enterprise',
  },
];

export const DEFAULT_PLAN_FEATURES: PlanFeatures = {
  subscriptionManagement: true,
  recurringBilling: true,
  invoiceGeneration: true,
  paymentProcessing: true,
  paymentGatewayIntegration: true,
  automatedPaymentCollection: false,
  taxCalculationServices: true,
  creditNoteManagement: false,
  debitNoteManagement: false,
  usageBasedBilling: false,
  meteredBilling: false,
  prorationManagement: false,
  dunningManagement: false,
  refundManagement: false,
  revenueManagement: false,
  billingAnalyticsReports: false,
  customerBillingPortal: false,
  planPricingManagement: true,
  multiCurrencyBilling: false,
  financialReconciliation: false,
  invoiceReminderServices: true,
  contractBasedBilling: false,
  oneTimeBilling: true,
  subscriptionCancellationManagement: false,
  billingAutomation: false,
};

export interface Plan {
  id: string;
  name: string;
  displayName: string;
  description: string;
  businessCategory: BusinessCategory;
  status: PlanStatus;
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
  subscribedBusinesses: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlanStats {
  totalPlans: number;
  activePlans: number;
  inactivePlans: number;
  totalSubscribedBusinesses: number;
  mostPopularPlan: {
    id: string;
    name: string;
    subscribedBusinesses: number;
  } | null;
}

export interface PlanListResponse {
  plans: Plan[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: PlanStats;
}

export interface PlanListQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: 'ALL_CATEGORIES' | BusinessCategory;
  status?: 'ALL' | PlanStatus;
  minPrice?: string;
  maxPrice?: string;
  sortBy?: 'createdAt' | 'monthlyPrice' | 'annualPrice' | 'name';
  sortOrder?: 'asc' | 'desc';
}

export interface PlanPayload {
  name: string;
  displayName: string;
  description: string;
  businessCategory: BusinessCategory;
  status: PlanStatus;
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
}

export interface PlanSubscriber {
  businessId: string;
  companyName: string;
  email: string;
  businessStatus: string;
  subscriptionId: string;
  subscriptionStatus: string;
  billingCycle: string;
  agreedAmount: number;
  currency: string;
  startDate: string;
  endDate: string | null;
}

export function getCategoryLabel(category: string): string {
  return BUSINESS_CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label ?? category;
}

export function formatLimit(limit: number | null, suffix = ''): string {
  if (limit === null || limit === undefined) return 'Unlimited';
  return `${limit.toLocaleString('en-IN')}${suffix}`;
}

export function formatStorageLimit(mb: number | null): string {
  if (mb === null || mb === undefined) return 'Unlimited';
  if (mb >= 1024) return `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB`;
  return `${mb.toLocaleString('en-IN')} MB`;
}

export function formatBillingCycles(allowMonthly: boolean, allowAnnual: boolean): string {
  if (allowMonthly && allowAnnual) return 'Monthly & Annual';
  if (allowMonthly) return 'Monthly';
  if (allowAnnual) return 'Annual';
  return 'None';
}
