import { z } from 'zod';
import { PHONE_REGEX, strongPasswordSchema } from '../../auth/validations/auth.validation';

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must not exceed 120 characters.'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Please enter a valid email address.')
    .max(255, 'Email address is too long.')
    .transform((v) => v.toLowerCase()),
  phoneNumber: z
    .string()
    .trim()
    .max(32, 'Mobile number is too long.')
    .refine((v) => v === '' || (v.length >= 7 && PHONE_REGEX.test(v)), {
      message: 'Please enter a valid mobile number (7–15 digits).',
    }),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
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

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
