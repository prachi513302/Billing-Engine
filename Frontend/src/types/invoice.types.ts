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

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface InvoiceSettings {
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

export interface InvoiceItem {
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

export interface InvoiceHistoryItem {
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

export interface InvoicePaymentItem {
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

export interface InvoiceReminderItem {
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

export interface CreditNoteItem {
  id: string;
  creditNoteId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
}

export interface CreditNote {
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
  items?: CreditNoteItem[];
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceSummary {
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

export interface InvoiceDetailsResponse {
  invoice: InvoiceSummary;
  business: InvoiceBusinessSnapshot;
  snapshot: InvoiceSnapshot | null;
  items: InvoiceItem[];
  payments: InvoicePaymentItem[];
  history: InvoiceHistoryItem[];
  reminders: InvoiceReminderItem[];
  creditNotes: CreditNote[];
}

export interface InvoiceDashboardStats {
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

export interface InvoiceRevenuePoint {
  label: string;
  month: string;
  invoiced: number;
  collected: number;
  overdue: number;
}

export interface InvoiceDashboardRecent {
  recentInvoices: InvoiceSummary[];
  upcomingDueDates: InvoiceSummary[];
  overdueSummary: InvoiceSummary[];
  recentActivities: InvoiceHistoryItem[];
}

export interface InvoiceListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'ALL' | InvoiceStatus;
  paymentStatus?: 'ALL' | 'PAID' | 'UNPAID' | 'PARTIALLY_PAID';
  businessId?: string;
  startDate?: string;
  endDate?: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
  minAmount?: string;
  maxAmount?: string;
  sortBy?: 'createdAt' | 'invoiceDate' | 'dueDate' | 'totalAmount' | 'balanceDue' | 'invoiceNumber';
  sortOrder?: 'asc' | 'desc';
}

export interface InvoiceListResponse {
  invoices: InvoiceSummary[];
  pagination: PaginationMeta;
}

export interface CreditNoteListResponse {
  creditNotes: CreditNote[];
  pagination: PaginationMeta;
}

export interface InvoiceHistoryListResponse {
  history: InvoiceHistoryItem[];
  pagination: PaginationMeta;
}

export interface InvoiceReminderListResponse {
  reminders: InvoiceReminderItem[];
  pagination: PaginationMeta;
}

export interface InvoiceItemPayload {
  name: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  discountAmount?: number;
  taxRate?: number;
}

export interface CreateInvoicePayload {
  businessId: string;
  subscriptionId?: string | null;
  currency?: string;
  invoiceDate?: string;
  dueDate?: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
  taxType?: TaxType;
  invoiceDiscountAmount?: number;
  notes?: string;
  termsAndConditions?: string;
  issueImmediately?: boolean;
  items: InvoiceItemPayload[];
}

export interface UpdateDraftInvoicePayload {
  dueDate?: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
  taxType?: TaxType;
  invoiceDiscountAmount?: number;
  notes?: string | null;
  termsAndConditions?: string | null;
  items?: InvoiceItemPayload[];
}

export interface CreateCreditNotePayload {
  invoiceId: string;
  reason: string;
  issueImmediately?: boolean;
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate?: number;
  }>;
}

export interface SubscriptionOption {
  id: string;
  subscriptionNumber: string;
  businessId: string;
  planName: string;
  amount: number;
  currency: string;
  billingCycle: string;
  status: string;
}

export function formatInvoiceMoney(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatInvoiceDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatInvoiceDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatInvoiceEventLabel(eventType: InvoiceHistoryEventType): string {
  return eventType
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
