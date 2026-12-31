import { z } from 'zod';

export const customerPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(['ALL', 'PENDING', 'SUCCESS', 'FAILED']).default('ALL'),
  search: z.string().trim().max(120).optional().default(''),
});

export const customerInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(['ALL', 'PAID', 'ISSUED', 'PARTIALLY_PAID', 'OVERDUE', 'CANCELLED']).default('ALL'),
  search: z.string().trim().max(120).optional().default(''),
});

export const updateCustomerProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must be at most 120 characters.'),
  phoneNumber: z
    .string()
    .trim()
    .max(32, 'Phone number is too long.')
    .refine(
      (value) => value === '' || /^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/.test(value),
      'Please enter a valid phone number (7–15 digits).',
    ),
  country: z.string().trim().max(100, 'Country name is too long.').optional().default(''),
  pincode: z
    .string()
    .trim()
    .max(20, 'Postal / Pincode is too long.')
    .refine(
      (value) => value === '' || /^[A-Za-z0-9][A-Za-z0-9\s-]{1,10}[A-Za-z0-9]$/.test(value),
      'Please enter a valid postal code.',
    )
    .optional()
    .default(''),
});

export const changeCustomerPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(72, 'Password must be at most 72 characters long.')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
      .regex(/[0-9]/, 'Password must contain at least one number.')
      .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character.'),
    confirmNewPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New password and confirmation do not match.',
    path: ['confirmNewPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password.',
    path: ['newPassword'],
  });

export type CustomerPaymentsQuery = z.infer<typeof customerPaymentsQuerySchema>;
export type CustomerInvoicesQuery = z.infer<typeof customerInvoicesQuerySchema>;
export type UpdateCustomerProfileInput = z.infer<typeof updateCustomerProfileSchema>;
export type ChangeCustomerPasswordInput = z.infer<typeof changeCustomerPasswordSchema>;
