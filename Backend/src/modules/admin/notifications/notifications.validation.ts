import { z } from 'zod';

export const NOTIFICATION_STATUS_FILTER_VALUES = ['ALL', 'PENDING', 'SENT', 'FAILED'] as const;

export const notificationIdParamsSchema = z.object({
  id: z.string().uuid('Invalid notification ID format.'),
});

export const listAdminNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  status: z.enum(NOTIFICATION_STATUS_FILTER_VALUES).default('ALL'),
  type: z.string().trim().max(64).optional(),
  search: z.string().trim().max(200).optional(),
});

export const listInboxQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type ListInboxQuery = z.infer<typeof listInboxQuerySchema>;

export const sendAdminTestEmailSchema = z.object({
  toEmail: z
    .string()
    .trim()
    .min(1, 'Recipient email address is required.')
    .email('Please enter a valid recipient email address.')
    .max(255)
    .transform((v) => v.toLowerCase()),
  toName: z.string().trim().max(120).optional(),
  subject: z.string().trim().min(2).max(200).optional(),
  message: z.string().trim().min(2).max(2000).optional(),
});

export type ListAdminNotificationsQuery = z.infer<typeof listAdminNotificationsQuerySchema>;
export type SendAdminTestEmailInput = z.infer<typeof sendAdminTestEmailSchema>;
