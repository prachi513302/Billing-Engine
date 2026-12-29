import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalIsoDateSchema = z
  .string()
  .regex(isoDateRegex, 'Date must be in YYYY-MM-DD format.')
  .refine((val) => !Number.isNaN(new Date(`${val}T00:00:00.000Z`).getTime()), {
    message: 'Invalid calendar date.',
  })
  .optional();

export const analyticsQuerySchema = z
  .object({
    period: z.enum(['7days', '30days', '6months', '1year', 'custom']).default('6months'),
    startDate: optionalIsoDateSchema,
    endDate: optionalIsoDateSchema,
  })
  .superRefine((data, ctx) => {
    if (data.period === 'custom') {
      if (!data.startDate || !data.endDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['startDate'],
          message: 'Both startDate and endDate are required for custom date ranges.',
        });
        return;
      }
      const start = new Date(`${data.startDate}T00:00:00.000Z`).getTime();
      const end = new Date(`${data.endDate}T23:59:59.999Z`).getTime();
      if (end < start) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endDate'],
          message: 'endDate must be on or after startDate.',
        });
      }
      const diffDays = (end - start) / (1000 * 60 * 60 * 24);
      if (diffDays > 367) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endDate'],
          message: 'Custom date range cannot exceed 366 days.',
        });
      }
    }
  });

export const limitQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(25).default(8),
});

export const notificationIdParamSchema = z.object({
  id: z.string().uuid('Invalid notification ID.'),
});

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
export type LimitQuery = z.infer<typeof limitQuerySchema>;
