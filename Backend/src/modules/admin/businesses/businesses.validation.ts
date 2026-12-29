import { z } from 'zod';

export const BUSINESS_FILTER_STATUSES = [
  'ALL',
  'ACTIVE',
  'INACTIVE',
  'SUSPENDED',
  'PENDING_VERIFICATION',
] as const;

export const BUSINESS_UPDATE_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'] as const;

export const businessIdParamsSchema = z.object({
  businessId: z.string().uuid('Invalid business ID format.'),
});

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const listBusinessesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z
      .string()
      .trim()
      .max(160)
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
    status: z.enum(BUSINESS_FILTER_STATUSES).optional().default('ALL'),
    startDate: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined))
      .refine((val) => !val || isoDateRegex.test(val), {
        message: 'startDate must be in YYYY-MM-DD format.',
      }),
    endDate: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined))
      .refine((val) => !val || isoDateRegex.test(val), {
        message: 'endDate must be in YYYY-MM-DD format.',
      }),
    sortBy: z.enum(['createdAt', 'name', 'email', 'status']).optional().default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true;
      return data.startDate <= data.endDate;
    },
    {
      message: 'startDate cannot be after endDate.',
      path: ['endDate'],
    },
  );

export const updateBusinessStatusSchema = z
  .object({
    status: z.enum(BUSINESS_UPDATE_STATUSES, {
      errorMap: () => ({ message: 'Status must be ACTIVE, INACTIVE, or SUSPENDED.' }),
    }),
    reason: z
      .string()
      .trim()
      .max(500, 'Reason must not exceed 500 characters.')
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
  })
  .refine(
    (data) => {
      if (data.status === 'SUSPENDED') {
        return Boolean(data.reason && data.reason.trim().length >= 3);
      }
      return true;
    },
    {
      message: 'Please provide a suspension reason (at least 3 characters).',
      path: ['reason'],
    },
  );

export type ListBusinessesQuery = z.infer<typeof listBusinessesQuerySchema>;
export type UpdateBusinessStatusInput = z.infer<typeof updateBusinessStatusSchema>;
