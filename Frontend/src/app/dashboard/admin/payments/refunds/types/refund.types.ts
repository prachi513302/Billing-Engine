export type RefundStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'REJECTED'
  | 'FAILED';

export type RefundStatusFilter = 'ALL' | RefundStatus;

export interface RefundStatsData {
  totalRefundRequests: number;
  pendingRefunds: number;
  approvedRefunds: number;
  processingRefunds: number;
  completedRefunds: number;
  rejectedRefunds: number;
  failedRefunds: number;
  totalRefundedAmount: number;
  currency: string;
}

export interface RefundListItem {
  id: string;
  refundNumber: string;
  paymentId: string;
  transactionId: string;
  businessId: string;
  businessName: string;
  businessEmail: string;
  subscriptionId: string | null;
  planName: string;
  originalAmount: number;
  requestedAmount: number;
  currency: string;
  requestDate: string;
  status: RefundStatus;
}

export interface RefundDetailsData extends RefundListItem {
  reason: string;
  adminRemarks: string | null;
  rejectionReason: string | null;
  gatewayName: string | null;
  gatewayPaymentId: string | null;
  gatewayRefundId: string | null;
  failureReason: string | null;
  paymentStatus: string;
  paymentMethod: string;
  paymentDate: string | null;
  alreadyRefundedAmount: number;
  remainingRefundableAmount: number;
  approvedByEmail: string | null;
  rejectedByEmail: string | null;
  processedByEmail: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  processingStartedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  updatedAt: string;
}

export interface RefundPlanOption {
  name: string;
  displayName: string;
}

export interface RefundFilterValues {
  search: string;
  status: RefundStatusFilter;
  plan: string;
  startDate: string;
  endDate: string;
}

export interface RefundPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface RefundToast {
  type: 'success' | 'error';
  message: string;
}

export function formatRefundCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatRefundDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRefundStatusLabel(status: RefundStatus): string {
  switch (status) {
    case 'REQUESTED':
      return 'Pending';
    case 'APPROVED':
      return 'Approved';
    case 'PROCESSING':
      return 'Processing';
    case 'COMPLETED':
      return 'Completed';
    case 'REJECTED':
      return 'Rejected';
    case 'FAILED':
      return 'Failed';
  }
}

export function getRefundStatusBadgeClass(status: RefundStatus): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'REQUESTED':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'APPROVED':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'PROCESSING':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'REJECTED':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'FAILED':
      return 'bg-red-50 text-red-700 border-red-200';
  }
}
