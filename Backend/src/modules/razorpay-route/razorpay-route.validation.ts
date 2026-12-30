
import { z } from 'zod';

const BUSINESS_TYPES = [
  'llp',
  'ngo',
  'other',
  'individual',
  'partnership',
  'proprietorship',
  'public_limited',
  'private_limited',
  'trust',
  'society',
  'not_yet_registered',
  'educational_institutes',
] as const;

const BUSINESS_CATEGORIES = [
  'financial_services',
  'education',
  'healthcare',
  'utilities',
  'government',
  'logistics',
  'tours_and_travel',
  'transport',
  'ecommerce',
  'food',
  'it_and_software',
  'gaming',
  'media_and_entertainment',
  'services',
  'housing',
  'not_for_profit',
  'social',
  'others',
] as const;

export const createLinkedAccountSchema = z.object({
  legalBusinessName: z
    .string()
    .trim()
    .min(4)
    .max(200),

  contactName: z
    .string()
    .trim()
    .min(4)
    .max(255),

  businessType: z.enum(BUSINESS_TYPES),

  category: z.enum(BUSINESS_CATEGORIES),

  subcategory: z
    .string()
    .trim()
    .min(2, 'Business subcategory is required'),

  street1: z
    .string()
    .trim()
    .min(1)
    .max(100),

  street2: z
    .string()
    .trim()
    .max(100)
    .optional()
    .default(''),

  postalCode: z
    .string()
    .regex(/^\d{6}$/, 'PIN code must contain exactly 6 digits'),

  businessModel: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .optional(),
});

export type CreateLinkedAccountInput = z.infer<
  typeof createLinkedAccountSchema
>;
