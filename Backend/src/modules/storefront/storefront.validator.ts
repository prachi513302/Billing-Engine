import { z } from 'zod';
import {
  PHONE_REGEX,
  PINCODE_REGEX,
  strongPasswordSchema,
} from '../auth/validations/auth.validation';

export const slugParamSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Business slug is required.')
  .max(120, 'Business slug is invalid.')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Business slug format is invalid.');

export const offeringIdParamSchema = z.string().uuid('Invalid offering identifier.');

export const listServicesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  type: z.enum(['ALL', 'FREE_TRIAL', 'ONE_TIME']).default('ALL'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const contactSubmissionSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(120, 'Full name is too long.'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Please enter a valid email address.')
    .max(255, 'Email address is too long.')
    .transform((v) => v.toLowerCase()),
  phone: z
    .string()
    .trim()
    .transform((v) => (v === '' ? undefined : v))
    .optional()
    .refine((v) => !v || PHONE_REGEX.test(v), {
      message: 'Please enter a valid phone number (7–15 digits).',
    }),
  subject: z
    .string()
    .trim()
    .max(160, 'Subject must be 160 characters or fewer.')
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
  message: z
    .string()
    .trim()
    .min(10, 'Please include a message of at least 10 characters.')
    .max(2000, 'Please keep your message under 2000 characters.'),
  // Hidden honeypot field: real users leave this empty, bots tend to fill it.
  website: z.string().max(256).optional(),
});

export const storeCustomerRegisterSchema = z
  .object({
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
      .min(7, 'Please enter a valid phone number.')
      .max(32, 'Phone number is too long.')
      .regex(PHONE_REGEX, 'Please enter a valid phone number (7–15 digits).'),
    country: z
      .string()
      .trim()
      .transform((v) => (v === '' ? undefined : v))
      .optional()
      .refine((v) => !v || (v.length >= 2 && v.length <= 100), {
        message: 'Country name must be between 2 and 100 characters.',
      }),
    pincode: z
      .string()
      .trim()
      .transform((v) => (v === '' ? undefined : v))
      .optional()
      .refine((v) => !v || (v.length >= 3 && v.length <= 20 && PINCODE_REGEX.test(v)), {
        message: 'Please enter a valid pincode / postal code.',
      }),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: 'You must accept the Terms and Conditions.',
    }),
    acceptPrivacyPolicy: z.boolean().refine((v) => v === true, {
      message: 'You must accept the Privacy Policy.',
    }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export type ListServicesQuery = z.infer<typeof listServicesQuerySchema>;
export type ContactSubmissionInput = z.infer<typeof contactSubmissionSchema>;
export type StoreCustomerRegisterInput = z.infer<typeof storeCustomerRegisterSchema>;
