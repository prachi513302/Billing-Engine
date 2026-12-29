import { z } from 'zod';
import { strongPasswordSchema } from '../auth/validations/auth.validation';

// Only these three fields are accepted; anything else (including businessId) is dropped.
export const updateBusinessSettingsSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, 'Business name must be at least 2 characters.')
    .max(160, 'Business name must not exceed 160 characters.'),
  businessEmail: z
    .string()
    .trim()
    .min(1, 'Business email is required.')
    .email('Please enter a valid email address.')
    .max(255, 'Email address is too long.')
    .transform((v) => v.toLowerCase()),
  ownerName: z
    .string()
    .trim()
    .min(2, 'Owner name must be at least 2 characters.')
    .max(120, 'Owner name must not exceed 120 characters.'),
});

export const changeBusinessPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.').max(72, 'Password is too long.'),
    newPassword: strongPasswordSchema,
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

export type UpdateBusinessSettingsInput = z.infer<typeof updateBusinessSettingsSchema>;
export type ChangeBusinessPasswordInput = z.infer<typeof changeBusinessPasswordSchema>;
