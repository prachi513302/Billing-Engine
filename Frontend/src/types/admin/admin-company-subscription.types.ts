export interface CompanySubscriptionMetrics {
  plansOffered: number;
  totalCustomers: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  customerPurchases: number;
  revenue: number;
}

export interface CompanySubscriptionRow extends CompanySubscriptionMetrics {
  businessId: string;
  companyName: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';
}

export interface CompanySubscriptionOverview {
  summary: {
    totalCompanies: number;
    totalActiveSubscriptions: number;
    totalCustomerPurchases: number;
    totalCustomerRevenue: number;
  };
  companies: CompanySubscriptionRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface CompanyPlan {
  offeringId: string;
  name: string;
  type: 'SUBSCRIPTION' | 'ONE_TIME';
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
  price: number;
  billingIntervalUnit: 'MONTH' | 'YEAR' | null;
  billingIntervalCount: number | null;
  totalCustomers: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  customerPurchases: number;
  revenue: number;
}

export interface CompanySubscriptionDetails {
  company: CompanySubscriptionRow;
  plans: CompanyPlan[];
}

export interface CompanySubscriptionQueryParams {
  page?: number;
  limit?: number;
  search?: string;
}
