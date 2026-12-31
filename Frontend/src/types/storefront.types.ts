import type { AuthUser } from '@/features/auth/types/auth.types';

export type StoreOfferingType = 'FREE_TRIAL' | 'SUBSCRIPTION' | 'ONE_TIME';

export interface StoreSocialLinks {
  website?: string;
  linkedin?: string;
  twitter?: string;
  instagram?: string;
  facebook?: string;
}

export interface StoreWhyChooseUsItem {
  title: string;
  description: string;
}

export interface PublicBusinessProfile {
  slug: string;
  name: string;
  email: string;
  phone: string;
  businessType: string;
  country: string;
  state: string;
  city: string;
  address: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  tagline: string | null;
  description: string | null;
  mission: string | null;
  vision: string | null;
  workingHours: string | null;
  socialLinks: StoreSocialLinks;
  whyChooseUs: StoreWhyChooseUsItem[];
}

export interface PublicOffering {
  id: string;
  type: StoreOfferingType;
  name: string;
  description: string;
  category: string | null;
  features: string[];
  imageUrl: string | null;
  price: number | null;
  currency: string;
  billingIntervalUnit: 'MONTH' | 'YEAR' | null;
  billingIntervalCount: number | null;
  trialDurationDays: number | null;
  availableFrom: string | null;
  availableUntil: string | null;
  accessType: 'LIFETIME' | 'FIXED_DURATION' | 'SERVICE_DELIVERY' | null;
  accessDurationDays: number | null;
  updatedAt: string;
}

export interface StorefrontHomeData {
  business: PublicBusinessProfile;
  featuredServices: PublicOffering[];
  featuredPlans: PublicOffering[];
  availability: {
    hasServices: boolean;
    hasFreeTrials: boolean;
    hasSubscriptions: boolean;
    hasOneTimeOfferings: boolean;
  };
}

export interface StorefrontServicesData {
  business: PublicBusinessProfile;
  items: PublicOffering[];
  categories: string[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface StorefrontOfferingDetailData {
  business: PublicBusinessProfile;
  offering: PublicOffering;
}

export interface StorefrontPricingData {
  business: PublicBusinessProfile;
  freeTrials: PublicOffering[];
  subscriptionPlans: PublicOffering[];
  oneTimeOfferings: PublicOffering[];
}

export interface CustomerTrialRecord {
  id: string;
  offeringId: string;
  offeringName: string;
  trialDays: number;
  startedAt: string;
  endsAt: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CONVERTED' | 'CANCELLED';
}

export interface StoreContactPayload {
  fullName: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  website?: string;
}

export interface StoreCustomerRegisterPayload {
  fullName: string;
  email: string;
  phoneNumber: string;
  country?: string;
  pincode?: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
  acceptPrivacyPolicy: boolean;
}

export interface StoreCustomerRegisterResponse {
  business: PublicBusinessProfile;
  user: AuthUser;
  accessToken: string;
}

export interface StartTrialResponse {
  business: PublicBusinessProfile;
  offering: PublicOffering;
  trial: CustomerTrialRecord;
}

/** A company on the main website's Companies page. */
export interface DirectoryCompany {
  slug: string;
  name: string;
  city: string;
  logoUrl: string | null;
  tagline: string | null;
  plans: Array<{
    id: string;
    name: string;
    category: string | null;
    type: 'FREE_TRIAL' | 'SUBSCRIPTION' | 'ONE_TIME';
    price: number | null;
    billingIntervalUnit: 'MONTH' | 'YEAR' | null;
    billingIntervalCount: number | null;
  }>;
}
