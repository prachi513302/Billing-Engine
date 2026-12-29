import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const reportQuerySchema = z
  .object({
    startDate: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || isoDateRegex.test(v), {
        message: 'startDate must be formatted as YYYY-MM-DD.',
      }),
    endDate: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || isoDateRegex.test(v), {
        message: 'endDate must be formatted as YYYY-MM-DD.',
      }),
    businessId: z.string().uuid('Invalid businessId format.').optional(),
    status: z.string().trim().max(40).optional(),
    paymentMethod: z.string().trim().max(50).optional(),
    search: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    sortBy: z.string().trim().max(50).optional(),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
    subscriptionScope: z.enum(['all', 'customer', 'business']).default('all'),
  })
  .refine(
    (data) => !data.startDate || !data.endDate || data.startDate <= data.endDate,
    {
      message: 'startDate cannot be after endDate.',
      path: ['startDate'],
    },
  );

export const reportExportQuerySchema = reportQuerySchema.and(
  z.object({
    format: z.enum(['pdf', 'excel', 'csv']).default('csv'),
  }),
);

export type ReportQueryInput = z.infer<typeof reportQuerySchema>;
export type ReportExportQueryInput = z.infer<typeof reportExportQuerySchema>;
