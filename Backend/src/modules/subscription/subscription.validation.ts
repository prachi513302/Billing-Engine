import { z } from 'zod';

export const SUBSCRIPTION_STATUS_VALUES = ['ACTIVE', 'PENDING', 'EXPIRED', 'CANCELLED'] as const;
export const BILLING_CYCLE_VALUES = ['MONTHLY', 'YEARLY'] as const;
export const CHANGE_MODE_VALUES = ['IMMEDIATE', 'NEXT_BILLING_CYCLE'] as const;
export const CHANGE_TYPE_VALUES = ['UPGRADE', 'DOWNGRADE', 'SWITCH'] as const;
export const CHANGE_STATUS_VALUES = [
  'PENDING',
  'AWAITING_PAYMENT',
  'APPLIED',
  'CANCELLED',
  'NEEDS_RECONCILIATION',
  'RESOLVED',
] as const;
export const CANCELLATION_TYPE_VALUES = ['IMMEDIATE', 'END_OF_PERIOD'] as const;
export const CANCELLATION_STATUS_VALUES = ['REQUESTED', 'SCHEDULED', 'COMPLETED', 'WITHDRAWN'] as const;
export const RENEWAL_RANGE_VALUES = ['7d', '15d', '30d', 'custom'] as const;
export const HISTORY_EVENT_VALUES = [
  'CREATED',
  'ACTIVATED',
  'RENEWED',
  'UPGRADED',
  'DOWNGRADED',
  'CANCELLED',
  'CANCELLATION_REQUESTED',
  'EXPIRED',
  'AUTO_RENEW_UPDATED',
  'UPDATED',
] as const;

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => v === undefined || !Number.isNaN(new Date(v).getTime()), {
    message: 'Invalid date format.',
  });

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => v === undefined || z.string().uuid().safeParse(v).success, {
    message: 'Invalid UUID format.',
  });

export const subscriptionIdParamsSchema = z.object({
  id: z.string().uuid('Invalid subscription ID format.'),
});

export const listSubscriptionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  status: z.enum(['ALL', ...SUBSCRIPTION_STATUS_VALUES]).optional().default('ALL'),
  planId: optionalUuid,
  billingCycle: z.enum(['ALL', ...BILLING_CYCLE_VALUES]).optional().default('ALL'),
  startDate: optionalDateString,
  endDate: optionalDateString,
  sortBy: z
    .enum(['createdAt', 'startDate', 'nextBillingDate', 'amount', 'status'])
    .optional()
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

export const createSubscriptionSchema = z.object({
  businessId: z.string().uuid('Valid business ID is required.'),
  customerId: z.string().uuid('Invalid customer ID format.').nullable().optional(),
  planId: z.string().uuid('Valid plan ID is required.'),
  billingCycle: z.enum(BILLING_CYCLE_VALUES).default('MONTHLY'),
  startDate: optionalDateString,
  autoRenew: z.boolean().default(true),
  status: z.enum(['PENDING', 'ACTIVE']).default('PENDING'),
  paymentId: z.string().uuid('Invalid payment ID format.').nullable().optional(),
  startTrial: z.boolean().default(false),
  notes: z.string().trim().max(500).optional(),
});

export const updateSubscriptionSchema = z
  .object({
    status: z.enum(SUBSCRIPTION_STATUS_VALUES).optional(),
    autoRenew: z.boolean().optional(),
    endDate: z
      .union([z.null(), z.string().trim().refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid end date.')])
      .optional(),
    nextBillingDate: z
      .union([
        z.null(),
        z.string().trim().refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid next billing date.'),
      ])
      .optional(),
    paymentId: z.string().uuid('Invalid payment ID format.').nullable().optional(),
    isRenewal: z.boolean().optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

export const updateAutoRenewSchema = z.object({
  autoRenew: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

export const planChangeSchema = z.object({
  newPlanId: z.string().uuid('Valid target plan ID is required.'),
  billingCycle: z.enum(BILLING_CYCLE_VALUES).optional(),
  effectiveMode: z.enum(CHANGE_MODE_VALUES).default('IMMEDIATE'),
  effectiveDate: optionalDateString,
  reason: z.string().trim().max(500).optional(),
});

export const cancelSubscriptionSchema = z.object({
  cancellationType: z.enum(CANCELLATION_TYPE_VALUES).default('END_OF_PERIOD'),
  reason: z
    .string()
    .trim()
    .min(3, 'Cancellation reason must be at least 3 characters.')
    .max(500, 'Cancellation reason must not exceed 500 characters.'),
  notes: z.string().trim().max(1000).optional(),
});

export const listRenewalsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  range: z.enum(RENEWAL_RANGE_VALUES).optional().default('30d'),
  startDate: optionalDateString,
  endDate: optionalDateString,
  autoRenew: z
    .enum(['ALL', 'true', 'false'])
    .optional()
    .default('ALL'),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const listHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  eventType: z.enum(['ALL', ...HISTORY_EVENT_VALUES]).optional().default('ALL'),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  startDate: optionalDateString,
  endDate: optionalDateString,
});

export const listChangesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  changeType: z.enum(['ALL', ...CHANGE_TYPE_VALUES]).optional().default('ALL'),
  status: z.enum(['ALL', ...CHANGE_STATUS_VALUES]).optional().default('ALL'),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const listCancellationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(['ALL', ...CANCELLATION_STATUS_VALUES]).optional().default('ALL'),
  cancellationType: z.enum(['ALL', ...CANCELLATION_TYPE_VALUES]).optional().default('ALL'),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const listCustomerOptionsQuerySchema = z.object({
  businessId: optionalUuid,
});

export type ListSubscriptionsQuery = z.infer<typeof listSubscriptionsQuerySchema>;
export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;
export type UpdateAutoRenewInput = z.infer<typeof updateAutoRenewSchema>;
export type PlanChangeInput = z.infer<typeof planChangeSchema>;
export type CancelSubscriptionInput = z.infer<typeof cancelSubscriptionSchema>;
export type ListRenewalsQuery = z.infer<typeof listRenewalsQuerySchema>;
export type ListHistoryQuery = z.infer<typeof listHistoryQuerySchema>;
export type ListChangesQuery = z.infer<typeof listChangesQuerySchema>;
export type ListCancellationsQuery = z.infer<typeof listCancellationsQuerySchema>;
