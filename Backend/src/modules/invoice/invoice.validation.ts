import { z } from 'zod';

export const INVOICE_STATUS_VALUES = [
  'DRAFT',
  'ISSUED',
  'PAID',
  'UNPAID',
  'PARTIALLY_PAID',
  'OVERDUE',
  'CANCELLED',
] as const;

export const TAX_TYPE_VALUES = ['CGST_SGST', 'IGST', 'NONE'] as const;

export const INVOICE_EVENT_VALUES = [
  'CREATED',
  'UPDATED',
  'ISSUED',
  'PDF_GENERATED',
  'PDF_DOWNLOADED',
  'EMAILED',
  'RESENT',
  'REMINDER_SENT',
  'PAYMENT_RECORDED',
  'PARTIALLY_PAID',
  'FULLY_PAID',
  'OVERDUE',
  'CANCELLED',
  'CREDIT_NOTE_CREATED',
  'CREDIT_NOTE_ISSUED',
] as const;

export const CREDIT_NOTE_STATUS_VALUES = ['DRAFT', 'ISSUED', 'APPLIED', 'VOID'] as const;

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => v === undefined || !Number.isNaN(new Date(v).getTime()), {
    message: 'Invalid date format.',
  });

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => v === undefined || z.string().uuid().safeParse(v).success, {
    message: 'Invalid UUID format.',
  });

export const invoiceIdParamsSchema = z.object({
  id: z.string().uuid('Invalid invoice ID format.'),
});

export const creditNoteIdParamsSchema = z.object({
  id: z.string().uuid('Invalid credit note ID format.'),
});

export const invoiceItemInputSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required.').max(160),
  description: z.string().trim().max(500).optional().default(''),
  quantity: z.coerce.number().positive('Quantity must be greater than 0.').max(1_000_000),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative.').max(100_000_000),
  discountAmount: z.coerce.number().min(0, 'Discount cannot be negative.').max(100_000_000).optional().default(0),
  taxRate: z.coerce.number().min(0, 'Tax rate cannot be negative.').max(100, 'Tax rate cannot exceed 100%.').optional().default(18),
});

export const createInvoiceSchema = z.object({
  businessId: z.string().uuid('Valid business ID is required.'),
  subscriptionId: z.string().uuid('Invalid subscription ID format.').nullable().optional(),
  billingEventKey: z.string().trim().max(160).optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  invoiceDate: optionalDateString,
  dueDate: optionalDateString,
  billingPeriodStart: optionalDateString,
  billingPeriodEnd: optionalDateString,
  taxType: z.enum(TAX_TYPE_VALUES).optional(),
  invoiceDiscountAmount: z.coerce.number().min(0).max(100_000_000).optional().default(0),
  notes: z.string().trim().max(1500).optional(),
  termsAndConditions: z.string().trim().max(2500).optional(),
  issueImmediately: z.boolean().optional().default(false),
  items: z.array(invoiceItemInputSchema).min(1, 'At least one invoice item is required.').max(100),
});

export const updateInvoiceSchema = z
  .object({
    dueDate: optionalDateString,
    billingPeriodStart: optionalDateString,
    billingPeriodEnd: optionalDateString,
    taxType: z.enum(TAX_TYPE_VALUES).optional(),
    invoiceDiscountAmount: z.coerce.number().min(0).max(100_000_000).optional(),
    notes: z.string().trim().max(1500).nullable().optional(),
    termsAndConditions: z.string().trim().max(2500).nullable().optional(),
    items: z.array(invoiceItemInputSchema).min(1).max(100).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field must be provided to update the draft invoice.',
  });

export const cancelInvoiceSchema = z.object({
  reason: z.string().trim().min(3, 'Cancellation reason must be at least 3 characters.').max(500),
});

export const sendInvoiceEmailSchema = z.object({
  recipientEmail: z.string().trim().email('Valid recipient email is required.').optional(),
  subject: z.string().trim().min(2).max(200).optional(),
  message: z.string().trim().max(2000).optional(),
});

export const sendReminderSchema = z.object({
  recipientEmail: z.string().trim().email('Valid recipient email is required.').optional(),
  subject: z.string().trim().min(2).max(200).optional(),
  message: z.string().trim().max(2000).optional(),
});

export const recordPaymentLinkSchema = z.object({
  paymentId: z.string().uuid('Valid payment UUID from the Payments module is required.'),
  allocatedAmount: z.coerce.number().positive('Allocated amount must be greater than 0.').optional(),
  paymentMethod: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const creditNoteItemInputSchema = z.object({
  description: z.string().trim().min(2, 'Item description is required.').max(500),
  quantity: z.coerce.number().positive().max(1_000_000),
  unitPrice: z.coerce.number().min(0).max(100_000_000),
  taxRate: z.coerce.number().min(0).max(100).optional().default(0),
});

export const createCreditNoteSchema = z.object({
  invoiceId: z.string().uuid('Valid invoice ID is required.'),
  reason: z.string().trim().min(3, 'Reason is required.').max(500),
  issueImmediately: z.boolean().optional().default(false),
  items: z.array(creditNoteItemInputSchema).min(1, 'At least one credit note item is required.').max(50),
});

export const updateInvoiceSettingsSchema = z.object({
  platformBusinessName: z.string().trim().min(2).max(160).optional(),
  companyAddress: z.string().trim().min(4).max(1000).optional(),
  companyEmail: z.string().trim().email().max(255).optional(),
  companyPhone: z.string().trim().min(4).max(40).optional(),
  companyGstin: z.string().trim().max(32).nullable().optional(),
  companyState: z.string().trim().min(2).max(100).optional(),
  companyLogoUrl: z.string().trim().max(500).nullable().optional(),
  invoicePrefix: z.string().trim().min(2).max(20).optional(),
  creditNotePrefix: z.string().trim().min(2).max(20).optional(),
  nextInvoiceSequence: z.coerce.number().int().min(1).max(99_999_999).optional(),
  nextCreditNoteSequence: z.coerce.number().int().min(1).max(99_999_999).optional(),
  defaultCurrency: z.string().trim().min(3).max(10).transform((v) => v.toUpperCase()).optional(),
  defaultPaymentTermsDays: z.coerce.number().int().min(0).max(365).optional(),
  defaultTaxRate: z.coerce.number().min(0).max(100).optional(),
  bankDetails: z.string().trim().max(1000).nullable().optional(),
  paymentInstructions: z.string().trim().max(1000).nullable().optional(),
  invoiceFooter: z.string().trim().max(500).optional(),
  termsAndConditions: z.string().trim().max(3000).optional(),
  authorizedSignatory: z.string().trim().max(120).optional(),
  templateAccentColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid hex color.').optional(),
});

export const listInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  status: z.enum(['ALL', ...INVOICE_STATUS_VALUES]).optional().default('ALL'),
  paymentStatus: z.enum(['ALL', 'PAID', 'UNPAID', 'PARTIALLY_PAID']).optional().default('ALL'),
  businessId: optionalUuid,
  startDate: optionalDateString,
  endDate: optionalDateString,
  billingPeriodStart: optionalDateString,
  billingPeriodEnd: optionalDateString,
  minAmount: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v !== '' ? Number(v) : undefined))
    .refine((v) => v === undefined || (Number.isFinite(v) && v >= 0), 'minAmount must be non-negative.'),
  maxAmount: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v !== '' ? Number(v) : undefined))
    .refine((v) => v === undefined || (Number.isFinite(v) && v >= 0), 'maxAmount must be non-negative.'),
  sortBy: z
    .enum(['createdAt', 'invoiceDate', 'dueDate', 'totalAmount', 'balanceDue', 'invoiceNumber'])
    .optional()
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

export const listCreditNotesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(['ALL', ...CREDIT_NOTE_STATUS_VALUES]).optional().default('ALL'),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const listHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  eventType: z.enum(['ALL', ...INVOICE_EVENT_VALUES]).optional().default('ALL'),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const listRemindersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const revenueQuerySchema = z.object({
  months: z.coerce.number().int().min(3).max(24).optional().default(12),
});

export type InvoiceItemInput = z.infer<typeof invoiceItemInputSchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;
export type CancelInvoiceInput = z.infer<typeof cancelInvoiceSchema>;
export type SendInvoiceEmailInput = z.infer<typeof sendInvoiceEmailSchema>;
export type SendReminderInput = z.infer<typeof sendReminderSchema>;
export type RecordPaymentLinkInput = z.infer<typeof recordPaymentLinkSchema>;
export type CreateCreditNoteInput = z.infer<typeof createCreditNoteSchema>;
export type UpdateInvoiceSettingsInput = z.infer<typeof updateInvoiceSettingsSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
export type ListCreditNotesQuery = z.infer<typeof listCreditNotesQuerySchema>;
export type ListHistoryQuery = z.infer<typeof listHistoryQuerySchema>;
export type ListRemindersQuery = z.infer<typeof listRemindersQuerySchema>;
