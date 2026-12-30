export type OfferingSection = 'free-trials' | 'subscription-plans' | 'one-time';
export type OfferingStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
export type AccessType = 'LIFETIME' | 'FIXED_DURATION' | 'SERVICE_DELIVERY';
export type IntervalUnit = 'MONTH' | 'YEAR';

export interface Offering {
  id: string;
  name: string;
  description: string;
  category: string | null;
  features: string[];
  imageUrl: string | null;
  price: number | null;
  currency: string;
  billingIntervalUnit: IntervalUnit | null;
  billingIntervalCount: number | null;
  trialDurationDays: number | null;
  availableFrom: string | null;
  availableUntil: string | null;
  accessType: AccessType | null;
  accessDurationDays: number | null;
  status: OfferingStatus;
  createdAt: string;
}

export interface OfferingList {
  items: Offering[];
  categories: string[];
  canEdit: boolean;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface OfferingListParams {
  search: string;
  status: OfferingStatus | '';
  page: number;
}

export interface OfferingPayload {
  name: string;
  description: string;
  features: string[];
  status: 'ACTIVE' | 'INACTIVE';
  category?: string;
  price?: string;
  billingIntervalUnit?: IntervalUnit;
  billingIntervalCount?: string;
  availableFrom?: string | null;
  availableUntil?: string | null;
  accessType?: AccessType;
  accessDurationDays?: string | null;
}
