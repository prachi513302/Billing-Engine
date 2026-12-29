import { z } from 'zod';
import { PHONE_REGEX } from '../utils/auth.utils';

const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email address is required.')
  .email('Please enter a valid email address.');

const phoneSchema = z
  .string()
  .trim()
  .min(7, 'Please enter a valid phone number.')
  .regex(PHONE_REGEX, 'Please enter a valid phone number (7–15 digits).');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(72, 'Password must not exceed 72 characters.')
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/[0-9]/, 'Include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Include at least one special character.');

export const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().default(false),
});

export const businessRegisterFormSchema = z
  .object({
    businessName: z
      .string()
      .trim()
      .min(2, 'Business name must be at least 2 characters.')
      .max(160, 'Business name must not exceed 160 characters.'),
    businessEmail: emailSchema,
    phoneNumber: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const forgotPasswordFormSchema = z.object({
  email: emailSchema,
});

export const verifyResetOtpFormSchema = z.object({
  email: emailSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Please enter the complete 6-digit verification code.'),
});

export const resetPasswordFormSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export function zodErrorsToRecord(
  issues: z.ZodIssue[],
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.join('.');
    if (key && !result[key]) {
      result[key] = issue.message;
    }
  }
  return result;
}
