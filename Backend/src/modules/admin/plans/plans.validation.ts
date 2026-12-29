import { z } from 'zod';

export const PLAN_STATUS_VALUES = ['ACTIVE', 'INACTIVE'] as const;

export const BUSINESS_CATEGORY_VALUES = [
  'ALL',
  'IT_SERVICES',
  'CONSULTING',
  'MARKETING_AGENCY',
  'SOFTWARE_DEVELOPMENT',
  'RETAIL',
  'OTHER_SERVICES',
] as const;

export const PLAN_FEATURE_KEYS = [
  'subscriptionManagement',
  'recurringBilling',
  'invoiceGeneration',
  'paymentProcessing',
  'paymentGatewayIntegration',
  'automatedPaymentCollection',
  'taxCalculationServices',
  'creditNoteManagement',
  'debitNoteManagement',
  'usageBasedBilling',
  'meteredBilling',
  'prorationManagement',
  'dunningManagement',
  'refundManagement',
  'revenueManagement',
  'billingAnalyticsReports',
  'customerBillingPortal',
  'planPricingManagement',
  'multiCurrencyBilling',
  'financialReconciliation',
  'invoiceReminderServices',
  'contractBasedBilling',
  'oneTimeBilling',
  'subscriptionCancellationManagement',
  'billingAutomation',
] as const;

export type PlanFeatureKey = (typeof PLAN_FEATURE_KEYS)[number];
export type PlanFeatures = Record<PlanFeatureKey, boolean>;

export const planFeaturesSchema = z.object({
  subscriptionManagement: z.boolean().default(false),
  recurringBilling: z.boolean().default(false),
  invoiceGeneration: z.boolean().default(false),
  paymentProcessing: z.boolean().default(false),
  paymentGatewayIntegration: z.boolean().default(false),
  automatedPaymentCollection: z.boolean().default(false),
  taxCalculationServices: z.boolean().default(false),
  creditNoteManagement: z.boolean().default(false),
  debitNoteManagement: z.boolean().default(false),
  usageBasedBilling: z.boolean().default(false),
  meteredBilling: z.boolean().default(false),
  prorationManagement: z.boolean().default(false),
  dunningManagement: z.boolean().default(false),
  refundManagement: z.boolean().default(false),
  revenueManagement: z.boolean().default(false),
  billingAnalyticsReports: z.boolean().default(false),
  customerBillingPortal: z.boolean().default(false),
  planPricingManagement: z.boolean().default(false),
  multiCurrencyBilling: z.boolean().default(false),
  financialReconciliation: z.boolean().default(false),
  invoiceReminderServices: z.boolean().default(false),
  contractBasedBilling: z.boolean().default(false),
  oneTimeBilling: z.boolean().default(false),
  subscriptionCancellationManagement: z.boolean().default(false),
  billingAutomation: z.boolean().default(false),
});

export const planIdParamsSchema = z.object({
  planId: z.string().uuid('Invalid plan ID format.'),
});

const nullableLimitSchema = z
  .union([
    z.null(),
    z.coerce
      .number()
      .int('Limit must be a whole number.')
      .min(1, 'Limit must be at least 1, or set to Unlimited.')
      .max(10_000_000, 'Limit is too large.'),
  ])
  .optional()
  .default(null);

const basePlanFields = {
  name: z
    .string()
    .trim()
    .min(2, 'Plan name must be at least 2 characters.')
    .max(100, 'Plan name must not exceed 100 characters.'),
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(120, 'Display name must not exceed 120 characters.'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must not exceed 1000 characters.')
    .optional()
    .default(''),
  businessCategory: z.enum(BUSINESS_CATEGORY_VALUES).default('ALL'),
  status: z.enum(PLAN_STATUS_VALUES).default('ACTIVE'),
  monthlyPrice: z.coerce
    .number()
    .min(0, 'Monthly price cannot be negative.')
    .max(100_000_000, 'Monthly price is too large.'),
  annualPrice: z.coerce
    .number()
    .min(0, 'Annual price cannot be negative.')
    .max(1_000_000_000, 'Annual price is too large.'),
  currency: z.string().trim().min(3).max(10).default('INR').transform((v) => v.toUpperCase()),
  allowMonthly: z.boolean().default(true),
  allowAnnual: z.boolean().default(true),
  trialDays: z.coerce
    .number()
    .int('Trial period must be a whole number of days.')
    .min(0, 'Trial period cannot be negative.')
    .max(365, 'Trial period cannot exceed 365 days.')
    .default(0),
  maxUsers: nullableLimitSchema,
  maxClients: nullableLimitSchema,
  maxInvoices: nullableLimitSchema,
  maxStorageMb: nullableLimitSchema,
  features: planFeaturesSchema.default({}),
};

export const createPlanSchema = z
  .object(basePlanFields)
  .refine((data) => data.allowMonthly || data.allowAnnual, {
    message: 'Enable at least one billing cycle (Monthly or Annual).',
    path: ['allowMonthly'],
  });

export const updatePlanSchema = z
  .object({
    name: basePlanFields.name.optional(),
    displayName: basePlanFields.displayName.optional(),
    description: z.string().trim().max(1000).optional(),
    businessCategory: z.enum(BUSINESS_CATEGORY_VALUES).optional(),
    status: z.enum(PLAN_STATUS_VALUES).optional(),
    monthlyPrice: basePlanFields.monthlyPrice.optional(),
    annualPrice: basePlanFields.annualPrice.optional(),
    currency: z.string().trim().min(3).max(10).transform((v) => v.toUpperCase()).optional(),
    allowMonthly: z.boolean().optional(),
    allowAnnual: z.boolean().optional(),
    trialDays: basePlanFields.trialDays.optional(),
    maxUsers: z
      .union([z.null(), z.coerce.number().int().min(1).max(10_000_000)])
      .optional(),
    maxClients: z
      .union([z.null(), z.coerce.number().int().min(1).max(10_000_000)])
      .optional(),
    maxInvoices: z
      .union([z.null(), z.coerce.number().int().min(1).max(10_000_000)])
      .optional(),
    maxStorageMb: z
      .union([z.null(), z.coerce.number().int().min(1).max(10_000_000)])
      .optional(),
    features: planFeaturesSchema.partial().optional(),
  })
  .refine(
    (data) => {
      if (data.allowMonthly === false && data.allowAnnual === false) {
        return false;
      }
      return true;
    },
    {
      message: 'Enable at least one billing cycle (Monthly or Annual).',
      path: ['allowMonthly'],
    },
  );

export const updatePlanStatusSchema = z.object({
  status: z.enum(PLAN_STATUS_VALUES),
  reason: z.string().trim().max(500).optional(),
});

export const listPlansQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
    category: z.enum(['ALL_CATEGORIES', ...BUSINESS_CATEGORY_VALUES]).optional().default('ALL_CATEGORIES'),
    status: z.enum(['ALL', ...PLAN_STATUS_VALUES]).optional().default('ALL'),
    minPrice: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val && val !== '' ? Number(val) : undefined))
      .refine((val) => val === undefined || (Number.isFinite(val) && val >= 0), {
        message: 'minPrice must be a non-negative number.',
      }),
    maxPrice: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val && val !== '' ? Number(val) : undefined))
      .refine((val) => val === undefined || (Number.isFinite(val) && val >= 0), {
        message: 'maxPrice must be a non-negative number.',
      }),
    sortBy: z.enum(['createdAt', 'monthlyPrice', 'annualPrice', 'name']).optional().default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  })
  .refine(
    (data) => {
      if (data.minPrice === undefined || data.maxPrice === undefined) return true;
      return data.minPrice <= data.maxPrice;
    },
    {
      message: 'minPrice cannot exceed maxPrice.',
      path: ['maxPrice'],
    },
  );

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
export type UpdatePlanStatusInput = z.infer<typeof updatePlanStatusSchema>;
export type ListPlansQuery = z.infer<typeof listPlansQuerySchema>;
