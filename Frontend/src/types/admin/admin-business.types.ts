export type ManagedBusinessStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';
export type BusinessStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export type BusinessUpdateStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export type BusinessSortField = 'createdAt' | 'name' | 'email' | 'status';
export type SortOrder = 'asc' | 'desc';

export interface BusinessStats {
  total: number;
  active: number;
  inactive: number;
  suspended: number;
}

export interface BusinessListItem {
  id: string;
  companyName: string;
  email: string;
  phone: string;
  businessType: string;
  subscriptionPlan: string | null;
  subscriptionStatus: string | null;
  registrationDate: string;
  status: ManagedBusinessStatus;
}

export interface BusinessListPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BusinessListResponse {
  businesses: BusinessListItem[];
  pagination: BusinessListPagination;
  stats: BusinessStats;
}

export interface BusinessListQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: BusinessStatusFilter;
  startDate?: string;
  endDate?: string;
  sortBy?: BusinessSortField;
  sortOrder?: SortOrder;
}

export interface BusinessDetails {
  id: string;
  companyName: string;
  email: string;
  phone: string;
  businessType: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string | null;
  gstin: string | null;
  status: ManagedBusinessStatus;
  registrationDate: string;
  updatedAt: string;
  owner: {
    id: string;
    fullName: string;
    email: string;
    phoneNumber: string;
    createdAt: string;
  } | null;
}

export interface BusinessSubscription {
  id: string;
  planName: string;
  status: 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED';
  billingCycle: 'MONTHLY' | 'YEARLY';
  startDate: string;
  endDate: string | null;
  nextRenewalDate: string | null;
  amount: number;
  currency: 'INR';
}

export type BusinessActivityType =
  | 'BUSINESS_REGISTERED'
  | 'SUBSCRIPTION_CREATED'
  | 'SUBSCRIPTION_RENEWED'
  | 'PAYMENT_SUCCESSFUL'
  | 'PAYMENT_FAILED'
  | 'BUSINESS_SUSPENDED'
  | 'BUSINESS_ACTIVATED'
  | 'BUSINESS_DEACTIVATED';

export interface BusinessActivityItem {
  id: string;
  type: BusinessActivityType;
  description: string;
  reason: string | null;
  performedBy: string | null;
  occurredAt: string;
}

export interface BusinessRegistrationHistory {
  businessId: string;
  companyName: string;
  businessRegistrationDate: string;
  accountCreationDate: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
  authProvider: string | null;
  isEmailVerified: boolean;
  events: BusinessActivityItem[];
}

export interface UpdateBusinessStatusPayload {
  status: BusinessUpdateStatus;
  reason?: string;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortId(id: string): string {
  if (id.length <= 12) return id;
  return `${id.slice(0, 8)}…`;
}
