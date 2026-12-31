import { ApiClientError, ApiFieldError } from '@/lib/api-client';
import type { AccountType, BusinessType } from '../types/auth.types';

export function getDashboardPathForAccountType(accountType: AccountType): string {
  switch (accountType) {
    case 'SUPER_ADMIN':
      return '/dashboard/admin';
    case 'BUSINESS':
      return '/dashboard/business';
    case 'CUSTOMER':
      return '/dashboard/customer';
    default:
      return '/login';
  }
}

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const PHONE_REGEX = /^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/;
export const PINCODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9\s-]{1,10}[A-Za-z0-9]$/;

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
  dialCode: string;
}

export const COUNTRY_OPTIONS: CountryOption[] = [
  { code: 'IN', name: 'India', flag: '🇮🇳', dialCode: '+91' },
  { code: 'US', name: 'United States', flag: '🇺🇸', dialCode: '+1' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', dialCode: '+44' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', dialCode: '+971' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', dialCode: '+65' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', dialCode: '+1' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', dialCode: '+61' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪', dialCode: '+49' },
  { code: 'FR', name: 'France', flag: '🇫🇷', dialCode: '+33' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵', dialCode: '+81' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱', dialCode: '+31' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦', dialCode: '+966' },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾', dialCode: '+60' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿', dialCode: '+64' },
];

export const BUSINESS_TYPE_OPTIONS: Array<{ value: BusinessType; label: string }> = [
  { value: 'PRIVATE_LIMITED', label: 'Private Limited Company' },
  { value: 'LLP', label: 'Limited Liability Partnership (LLP)' },
  { value: 'SOLE_PROPRIETORSHIP', label: 'Sole Proprietorship' },
  { value: 'PARTNERSHIP', label: 'Partnership Firm' },
  { value: 'PUBLIC_LIMITED', label: 'Public Limited Company' },
  { value: 'INDIVIDUAL', label: 'Individual / Freelancer' },
  { value: 'NON_PROFIT', label: 'Non-Profit / NGO' },
  { value: 'OTHER', label: 'Other' },
];

export interface PasswordStrength {
  score: number; // 0..4
  label: 'Too weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  colorClass: string;
  checks: {
    minLength: boolean;
    uppercase: boolean;
    lowercase: boolean;
    number: boolean;
    special: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    minLength: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  const passed = Object.values(checks).filter(Boolean).length;
  if (!password || passed <= 1) {
    return { score: 0, label: 'Too weak', colorClass: 'bg-red-500', checks };
  }
  if (passed === 2) {
    return { score: 1, label: 'Weak', colorClass: 'bg-orange-500', checks };
  }
  if (passed === 3) {
    return { score: 2, label: 'Fair', colorClass: 'bg-amber-500', checks };
  }
  if (passed === 4) {
    return { score: 3, label: 'Strong', colorClass: 'bg-brand-500', checks };
  }
  return { score: 4, label: 'Very strong', colorClass: 'bg-emerald-500', checks };
}

export function mapFieldErrors(errors?: ApiFieldError[]): Record<string, string> {
  if (!errors?.length) return {};
  const map: Record<string, string> = {};
  for (const err of errors) {
    if (!map[err.field]) {
      map[err.field] = err.message;
    }
  }
  return map;
}

export function extractAuthError(err: unknown): {
  message: string;
  fieldErrors: Record<string, string>;
} {
  if (err instanceof ApiClientError) {
    return {
      message: err.message,
      fieldErrors: mapFieldErrors(err.errors),
    };
  }
  if (err instanceof Error) {
    return { message: err.message, fieldErrors: {} };
  }
  return {
    message: 'An unexpected error occurred. Please try again.',
    fieldErrors: {},
  };
}
