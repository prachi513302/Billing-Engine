import { z } from 'zod';

// Standard India GSTIN format: 2-digit state code, 5 letters, 4 digits, 1 letter, 1 alphanumeric, 'Z', 1 alphanumeric
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

// Flexible international phone number format (+country code optional, 7–15 digits allowing spaces/dashes)
export const PHONE_REGEX = /^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/;

export const BUSINESS_TYPE_VALUES = [
  'INDIVIDUAL',
  'SOLE_PROPRIETORSHIP',
  'PARTNERSHIP',
  'LLP',
  'PRIVATE_LIMITED',
  'PUBLIC_LIMITED',
  'NON_PROFIT',
  'OTHER',
] as const;

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(72, 'Password must not exceed 72 characters.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character.');

const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email address is required.')
  .email('Please enter a valid email address.')
  .max(255, 'Email address is too long.')
  .transform((val) => val.toLowerCase());

const phoneSchema = z
  .string()
  .trim()
  .min(7, 'Please enter a valid phone number.')
  .max(32, 'Phone number is too long.')
  .regex(PHONE_REGEX, 'Please enter a valid phone number (7–15 digits).');

const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'Full name must be at least 2 characters.')
  .max(120, 'Full name must not exceed 120 characters.');

const mustAcceptTrue = (label: string) =>
  z.boolean().refine((val) => val === true, {
    message: `You must accept the ${label}.`,
  });

export const registerBusinessSchema = z
  .object({
    // Required business registration fields
    businessName: z
      .string()
      .trim()
      .min(2, 'Business name must be at least 2 characters.')
      .max(160, 'Business name must not exceed 160 characters.'),
    businessEmail: emailSchema,
    phoneNumber: phoneSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),

    // Optional legacy / extended fields (defaulted in service when omitted)
    fullName: fullNameSchema.optional(),
    email: emailSchema.optional(),
    businessPhone: phoneSchema.optional(),
    businessType: z
      .enum(BUSINESS_TYPE_VALUES, {
        errorMap: () => ({ message: 'Please select a valid business type.' }),
      })
      .optional(),
    country: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    city: z.string().trim().max(100).optional(),
    businessAddress: z.string().trim().max(500).optional(),
    gstin: z
      .string()
      .trim()
      .transform((val) => (val === '' ? undefined : val.toUpperCase()))
      .optional()
      .refine((val) => !val || GSTIN_REGEX.test(val), {
        message: 'Invalid GSTIN format. Expected 15 characters (e.g., 22AAAAA0000A1Z5).',
      }),
    acceptTerms: mustAcceptTrue('Terms and Conditions').optional(),
    acceptPrivacyPolicy: mustAcceptTrue('Privacy Policy').optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

// Standard postal/pincode format (3–12 letters, digits, spaces, or hyphens)
export const PINCODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9\s-]{1,10}[A-Za-z0-9]$/;

export const registerCustomerSchema = z
  .object({
    invitationToken: z
      .string()
      .trim()
      .transform((val) => (val === '' ? undefined : val))
      .optional()
      .refine((val) => !val || (val.length >= 16 && val.length <= 256), {
        message: 'Invitation token is invalid.',
      }),
    fullName: fullNameSchema,
    email: emailSchema,
    phoneNumber: phoneSchema,
    country: z.string().trim().min(2, 'Country is required.').max(100).optional(),
    pincode: z
      .string()
      .trim()
      .transform((val) => (val === '' ? undefined : val))
      .optional()
      .refine((val) => !val || (val.length >= 3 && val.length <= 20 && PINCODE_REGEX.test(val)), {
        message: 'Please enter a valid pincode / postal code.',
      }),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    acceptTerms: mustAcceptTrue('Terms and Conditions'),
    acceptPrivacyPolicy: mustAcceptTrue('Privacy Policy'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.').max(72, 'Password is too long.'),
  rememberMe: z.boolean().optional().default(false),
});

export const createInvitationSchema = z.object({
  email: emailSchema,
  fullName: z.string().trim().min(2).max(120).optional(),
  expiresInHours: z.coerce.number().int().min(1).max(720).optional(),
});

export const validateInvitationQuerySchema = z.object({
  token: z
    .string()
    .trim()
    .min(16, 'Invitation token is invalid.')
    .max(256, 'Invitation token is invalid.'),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const verifyResetOtpSchema = z.object({
  email: emailSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Please enter the 6-digit verification code.'),
});

export const resetPasswordSchema = z
  .object({
    resetToken: z
      .string()
      .trim()
      .min(16, 'Password reset token is invalid.')
      .max(256, 'Password reset token is invalid.'),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export type RegisterBusinessInput = z.infer<typeof registerBusinessSchema>;
export type RegisterCustomerInput = z.infer<typeof registerCustomerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type VerifyResetOtpInput = z.infer<typeof verifyResetOtpSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
