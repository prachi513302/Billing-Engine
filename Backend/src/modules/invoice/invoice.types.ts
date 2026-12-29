export type InvoiceStatus =
  | 'DRAFT'
  | 'ISSUED'
  | 'PAID'
  | 'UNPAID'
  | 'PARTIALLY_PAID'
  | 'OVERDUE'
  | 'CANCELLED';

export type TaxType = 'CGST_SGST' | 'IGST' | 'NONE';

export type CreditNoteStatus = 'DRAFT' | 'ISSUED' | 'APPLIED' | 'VOID';

export type InvoiceHistoryEventType =
  | 'CREATED'
  | 'UPDATED'
  | 'ISSUED'
  | 'PDF_GENERATED'
  | 'PDF_DOWNLOADED'
  | 'EMAILED'
  | 'RESENT'
  | 'REMINDER_SENT'
  | 'PAYMENT_RECORDED'
  | 'PARTIALLY_PAID'
  | 'FULLY_PAID'
  | 'OVERDUE'
  | 'CANCELLED'
  | 'CREDIT_NOTE_CREATED'
  | 'CREDIT_NOTE_ISSUED';

export interface PaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface InvoiceSettingsDto {
  id: string;
  platformBusinessName: string;
  companyAddress: string;
  companyEmail: string;
  companyPhone: string;
  companyGstin: string | null;
  companyState: string;
  companyLogoUrl: string | null;
  invoicePrefix: string;
  creditNotePrefix: string;
  nextInvoiceSequence: number;
  nextCreditNoteSequence: number;
  defaultCurrency: string;
  defaultPaymentTermsDays: number;
  defaultTaxRate: number;
  bankDetails: string | null;
  paymentInstructions: string | null;
  invoiceFooter: string;
  termsAndConditions: string;
  authorizedSignatory: string;
  templateAccentColor: string;
  updatedAt: string;
}

export interface InvoiceBusinessSnapshot {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  gstin: string | null;
}

export interface InvoiceSnapshot {
  platform: {
    businessName: string;
    address: string;
    email: string;
    phone: string;
    gstin: string | null;
    state: string;
    logoUrl: string | null;
    bankDetails: string | null;
    paymentInstructions: string | null;
    footer: string;
    termsAndConditions: string;
    authorizedSignatory: string;
    accentColor: string;
  };
  business: InvoiceBusinessSnapshot;
  capturedAt: string;
}

export interface InvoiceItemDto {
  id: string;
  invoiceId: string;
  name: string;
  description: string | null;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  sortOrder: number;
}

export interface InvoiceHistoryDto {
  id: string;
  invoiceId: string;
  invoiceNumber?: string;
  businessName?: string;
  eventType: InvoiceHistoryEventType;
  description: string;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  performedBy: string | null;
  performedByEmail: string | null;
  createdAt: string;
}

export interface InvoicePaymentDto {
  id: string;
  invoiceId: string;
  paymentId: string;
  transactionId: string;
  allocatedAmount: number;
  paymentMethod: string | null;
  reference: string | null;
  paymentStatus: string;
  paidAt: string | null;
  recordedByEmail: string | null;
  notes: string | null;
  createdAt: string;
}

export interface InvoiceReminderDto {
  id: string;
  invoiceId: string;
  invoiceNumber?: string;
  businessName?: string;
  recipientEmail: string;
  subject: string;
  message: string | null;
  deliveryStatus: string;
  sentByEmail: string | null;
  sentAt: string;
}

export interface CreditNoteItemDto {
  id: string;
  creditNoteId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
}

export interface CreditNoteDto {
  id: string;
  creditNoteNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  businessId: string;
  businessName: string;
  reason: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  status: CreditNoteStatus;
  issuedAt: string | null;
  createdByEmail: string | null;
  items?: CreditNoteItemDto[];
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceSummaryDto {
  id: string;
  invoiceNumber: string;
  businessId: string;
  businessName: string;
  businessEmail: string;
  businessState: string;
  businessGstin: string | null;
  subscriptionId: string | null;
  subscriptionNumber: string | null;
  status: InvoiceStatus;
  effectiveStatus: InvoiceStatus;
  currency: string;
  invoiceDate: string;
  dueDate: string;
  billingPeriodStart: string | null;
  billingPeriodEnd: string | null;
  taxType: TaxType;
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
  creditedAmount: number;
  paidAmount: number;
  balanceDue: number;
  daysUntilDue: number;
  daysOverdue: number;
  notes: string | null;
  termsAndConditions: string | null;
  pdfUrl: string | null;
  pdfGeneratedAt: string | null;
  issuedAt: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  cancelledByEmail: string | null;
  lastEmailedAt: string | null;
  emailSentCount: number;
  reminderCount: number;
  lastReminderAt: string | null;
  paymentReference: string | null;
  createdByEmail: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceDetailsDto {
  invoice: InvoiceSummaryDto;
  business: InvoiceBusinessSnapshot;
  snapshot: InvoiceSnapshot | null;
  items: InvoiceItemDto[];
  payments: InvoicePaymentDto[];
  history: InvoiceHistoryDto[];
  reminders: InvoiceReminderDto[];
  creditNotes: CreditNoteDto[];
}

export interface InvoicePaymentSummaryDto {
  invoiceId: string;
  invoiceNumber: string;
  currency: string;
  totalAmount: number;
  creditedAmount: number;
  netPayable: number;
  paidAmount: number;
  balanceDue: number;
  paymentCount: number;
  status: InvoiceStatus;
  lastPaymentAt: string | null;
}

export interface InvoiceDashboardStatsDto {
  totalInvoices: number;
  totalInvoiceAmount: number;
  paidAmount: number;
  unpaidAmount: number;
  overdueAmount: number;
  draftInvoices: number;
  issuedInvoices: number;
  paidInvoices: number;
  unpaidInvoices: number;
  partiallyPaidInvoices: number;
  overdueInvoices: number;
  cancelledInvoices: number;
  currency: string;
  statusDistribution: Array<{
    status: InvoiceStatus;
    label: string;
    count: number;
    amount: number;
    percentage: number;
  }>;
}

export interface InvoiceRevenuePointDto {
  label: string;
  month: string;
  invoiced: number;
  collected: number;
  overdue: number;
}

export interface InvoiceDashboardRecentDto {
  recentInvoices: InvoiceSummaryDto[];
  upcomingDueDates: InvoiceSummaryDto[];
  overdueSummary: InvoiceSummaryDto[];
  recentActivities: InvoiceHistoryDto[];
}

export interface InvoiceListResponseDto {
  invoices: InvoiceSummaryDto[];
  pagination: PaginationDto;
}

export interface CreditNoteListResponseDto {
  creditNotes: CreditNoteDto[];
  pagination: PaginationDto;
}

export interface InvoiceHistoryListResponseDto {
  history: InvoiceHistoryDto[];
  pagination: PaginationDto;
}

export interface InvoiceReminderListResponseDto {
  reminders: InvoiceReminderDto[];
  pagination: PaginationDto;
}
