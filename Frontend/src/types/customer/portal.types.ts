export type CustomerPaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED';

export interface CustomerOverviewStats {
  totalSpent: number;
  currency: string;
  activeSubscriptions: number;
  activeTrials: number;
  totalPayments: number;
  successfulPayments: number;
  totalInvoices: number;
  pendingInvoices: number;
}

export interface CustomerPaymentItem {
  id: string;
  businessId: string;
  businessName: string;
  businessSlug: string | null;
  offeringId: string;
  offeringName: string;
  offeringType: string;
  billingPeriod: string | null;
  amount: number;
  currency: string;
  status: CustomerPaymentStatus;
  settlementStatus: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  accessEndsAt: string | null;
  paidAt: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface CustomerSubscriptionItem {
  id: string;
  source: 'PURCHASE' | 'TRIAL' | 'SUBSCRIPTION';
  businessId: string;
  businessName: string;
  businessSlug: string | null;
  name: string;
  type: 'SUBSCRIPTION' | 'FREE_TRIAL' | 'ONE_TIME';
  status: string;
  amount: number;
  currency: string;
  billingPeriod: string | null;
  startedAt: string;
  endsAt: string | null;
  autoRenew: boolean;
  reference: string | null;
  pendingChange?: { planName: string; status: string; effectiveDate: string | null } | null;
}

export interface CustomerInvoiceItem {
  id: string;
  invoiceNumber: string;
  source: 'INVOICE' | 'RECEIPT';
  businessId: string;
  businessName: string;
  businessSlug: string | null;
  description: string;
  status: string;
  currency: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  issuedAt: string;
  dueDate: string | null;
  paidAt: string | null;
  reference: string | null;
}

export interface CustomerDashboardResponse {
  stats: CustomerOverviewStats;
  recentPayments: CustomerPaymentItem[];
  activeSubscriptions: CustomerSubscriptionItem[];
  recentInvoices: CustomerInvoiceItem[];
}

export interface PaginatedCustomerResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CustomerPaymentsQuery {
  page?: number;
  limit?: number;
  status?: 'ALL' | CustomerPaymentStatus;
  search?: string;
}

export interface CustomerInvoicesQuery {
  page?: number;
  limit?: number;
  status?: 'ALL' | 'PAID' | 'ISSUED' | 'PARTIALLY_PAID' | 'OVERDUE' | 'CANCELLED';
  search?: string;
}

export interface CustomerProfileSettings {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  country: string | null;
  pincode: string | null;
  isEmailVerified: boolean;
  authProvider: string;
  status: string;
  createdAt: string;
  linkedBusinesses: Array<{
    id: string;
    name: string;
    slug: string | null;
    status: string;
  }>;
}

export interface UpdateCustomerProfilePayload {
  fullName: string;
  phoneNumber: string;
  country: string;
  pincode: string;
}

export interface ChangeCustomerPasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}
