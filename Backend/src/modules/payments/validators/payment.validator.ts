import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const transactionListQuerySchema = z
  .object({
    search: z.string().trim().max(120).optional(),
    status: z
      .enum(['ALL', 'SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'])
      .optional()
      .default('ALL'),
    paymentMethod: z.string().trim().max(60).optional(),
    plan: z.string().trim().max(120).optional(),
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
    sortBy: z.enum(['date', 'amount']).optional().default('date'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  })
  .refine(
    (data) => !data.startDate || !data.endDate || data.startDate <= data.endDate,
    {
      message: 'startDate cannot be after endDate.',
      path: ['startDate'],
    },
  );

export const transactionExportQuerySchema = transactionListQuerySchema.and(
  z.object({
    format: z.enum(['excel', 'csv']).default('csv'),
  }),
);

export const transactionIdParamSchema = z.object({
  id: z.string().uuid('Invalid transaction ID format.'),
});

export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;
export type TransactionExportQuery = z.infer<typeof transactionExportQuerySchema>;
