import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const REFUND_STATUS_VALUES = [
  'REQUESTED',
  'APPROVED',
  'PROCESSING',
  'COMPLETED',
  'REJECTED',
  'FAILED',
] as const;

export const refundListQuerySchema = z
  .object({
    search: z.string().trim().max(120).optional(),
    status: z
      .enum(['ALL', ...REFUND_STATUS_VALUES])
      .optional()
      .default('ALL'),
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

export const refundIdParamSchema = z.object({
  id: z.string().uuid('Invalid refund ID format.'),
});

export const approveRefundSchema = z.object({
  adminRemarks: z.string().trim().max(1000).optional(),
});

export const rejectRefundSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(5, 'Rejection reason must be at least 5 characters.')
    .max(1000, 'Rejection reason must not exceed 1000 characters.'),
  adminRemarks: z.string().trim().max(1000).optional(),
});

export const processRefundSchema = z.object({
  adminRemarks: z.string().trim().max(1000).optional(),
});

export type RefundStatus = (typeof REFUND_STATUS_VALUES)[number];
export type RefundListQuery = z.infer<typeof refundListQuerySchema>;
export type ApproveRefundInput = z.infer<typeof approveRefundSchema>;
export type RejectRefundInput = z.infer<typeof rejectRefundSchema>;
export type ProcessRefundInput = z.infer<typeof processRefundSchema>;
