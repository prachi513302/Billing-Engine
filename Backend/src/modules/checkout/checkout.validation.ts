import { z } from 'zod';
import { BILLING_CYCLE_VALUES } from '../subscription/subscription.validation';

const razorpayId = (prefix: string) =>
  z.string().trim().max(64).regex(new RegExp(`^${prefix}_[A-Za-z0-9]+$`), `Invalid ${prefix} ID.`);

export const subscriptionOrderSchema = z.object({
  planId: z.string().uuid('Valid plan ID is required.'),
  billingCycle: z.enum(BILLING_CYCLE_VALUES),
});

export const verifyPaymentSchema = z.object({
  razorpayOrderId: razorpayId('order'),
  razorpayPaymentId: razorpayId('pay'),
  razorpaySignature: z.string().trim().min(1).max(256),
});

export const orderParamSchema = z.object({ orderId: razorpayId('order') });

export type SubscriptionOrderInput = z.infer<typeof subscriptionOrderSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;

export const purchaseOrderSchema = z.object({ offeringId: z.string().uuid('Valid offering ID is required.') });

export const businessIdParamSchema = z.object({ businessId: z.string().uuid('Valid business ID is required.') });

export const linkedAccountSchema = z.object({
  linkedAccountId: z
    .string()
    .trim()
    .max(64)
    .regex(/^acc_[A-Za-z0-9]+$/, 'A Linked Account ID starts with acc_.')
    .nullable(),
});

export const routeEnabledSchema = z.object({ enabled: z.boolean() });

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
