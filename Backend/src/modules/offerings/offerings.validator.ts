import { z } from 'zod';

export const OFFERING_TYPES = ['FREE_TRIAL', 'SUBSCRIPTION', 'ONE_TIME'] as const;
export type OfferingType = (typeof OFFERING_TYPES)[number];

export const TRIAL_DAYS = 14;

const name = z.string().trim().min(2, 'Name must be at least 2 characters.').max(160);
const description = z.string().trim().max(2000, 'Keep the description under 2000 characters.');
const category = z.string().trim().min(2, 'Category is required.').max(80);
const features = z
  .array(z.string().trim().min(1).max(200, 'Keep each feature under 200 characters.'))
  .max(30, 'Add at most 30 features.');
const status = z.enum(['ACTIVE', 'INACTIVE']);
const price = z.coerce
  .number({ invalid_type_error: 'Enter a valid price.' })
  .positive('Price must be greater than 0.')
  .max(10_000_000, 'Price is too large.')
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Use at most 2 decimal places.');
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD format.')
  .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v), 'Invalid date.');

const base = {
  name,
  description: description.default(''),
  features: features.default([]),
  status: status.default('ACTIVE'),
};

// Unknown keys (a client-supplied businessId, for one) are stripped by zod.
const freeTrialSchema = z
  .object({
    ...base,
    category,
    // Fixed by the server; accepted only so that a wrong value is reported.
    trialDurationDays: z
      .literal(TRIAL_DAYS, { errorMap: () => ({ message: 'The free trial is fixed at 14 days.' }) })
      .optional(),
    availableFrom: date.nullable().default(null),
    availableUntil: date.nullable().default(null),
  })
  .refine((v) => !v.availableFrom || !v.availableUntil || v.availableFrom <= v.availableUntil, {
    path: ['availableUntil'],
    message: 'The end date cannot be before the start date.',
  });

const subscriptionSchema = z.object({
  ...base,
  price,
  billingIntervalUnit: z.enum(['MONTH', 'YEAR']),
  billingIntervalCount: z.coerce
    .number()
    .int('Use a whole number.')
    .min(1, 'The interval must be at least 1.')
    .max(36, 'The interval is too long.')
    .default(1),
});

const oneTimeSchema = z
  .object({
    ...base,
    category,
    price,
    accessType: z.enum(['LIFETIME', 'FIXED_DURATION', 'SERVICE_DELIVERY']),
    accessDurationDays: z.coerce.number().int().min(1).max(3650).nullable().default(null),
  })
  .superRefine((v, ctx) => {
    if (v.accessType === 'FIXED_DURATION' && !v.accessDurationDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['accessDurationDays'],
        message: 'Enter how many days access lasts.',
      });
    }
  });

export interface OfferingInput {
  name: string;
  description: string;
  features: string[];
  status: 'ACTIVE' | 'INACTIVE';
  category?: string;
  price?: number;
  billingIntervalUnit?: 'MONTH' | 'YEAR';
  billingIntervalCount?: number;
  availableFrom?: string | null;
  availableUntil?: string | null;
  accessType?: 'LIFETIME' | 'FIXED_DURATION' | 'SERVICE_DELIVERY';
  accessDurationDays?: number | null;
}

export const offeringSchemas: Record<OfferingType, z.ZodType<OfferingInput, z.ZodTypeDef, unknown>> =
  {
    FREE_TRIAL: freeTrialSchema,
    SUBSCRIPTION: subscriptionSchema,
    ONE_TIME: oneTimeSchema,
  };

export const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const statusSchema = z.object({ status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']) });
export const idSchema = z.string().uuid('Invalid identifier.');

export type ListQuery = z.infer<typeof listQuerySchema>;
export type OfferingStatus = z.infer<typeof statusSchema>['status'];
