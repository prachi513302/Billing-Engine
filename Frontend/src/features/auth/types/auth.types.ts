export type AccountType = 'BUSINESS' | 'CUSTOMER' | 'SUPER_ADMIN';

export type UserRole =
  | 'BUSINESS_OWNER'
  | 'BUSINESS_MEMBER'
  | 'CUSTOMER'
  | 'SUPER_ADMIN';

export type UserStatus =
  | 'ACTIVE'
  | 'PENDING_VERIFICATION'
  | 'SUSPENDED'
  | 'DEACTIVATED';

export type BusinessType =
  | 'INDIVIDUAL'
  | 'SOLE_PROPRIETORSHIP'
  | 'PARTNERSHIP'
  | 'LLP'
  | 'PRIVATE_LIMITED'
  | 'PUBLIC_LIMITED'
  | 'NON_PROFIT'
  | 'OTHER';

export type BusinessMemberRole = 'OWNER' | 'ADMIN' | 'MEMBER';

export interface BusinessInfo {
  id: string;
  name: string;
  email: string;
  phone: string;
  businessType: BusinessType;
  country: string;
  state: string;
  city: string;
  address: string;
  gstin: string | null;
  status: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';
  memberRole: BusinessMemberRole;
}

export interface CustomerProfileInfo {
  id: string;
  businessId: string | null;
  businessName: string | null;
  country: string | null;
  pincode: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  accountType: AccountType;
  role: UserRole;
  status: UserStatus;
  isEmailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  business: BusinessInfo | null;
  customerProfile: CustomerProfileInfo | null;
}

export interface AuthSessionResponse {
  user: AuthUser;
  accessToken: string;
}

export interface CurrentUserResponse {
  user: AuthUser;
}

export interface InvitationValidationResult {
  valid: boolean;
  email: string;
  fullName: string | null;
  businessName: string;
  expiresAt: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface BusinessRegisterPayload {
  businessName: string;
  businessEmail: string;
  phoneNumber: string;
  password: string;
  confirmPassword: string;
  fullName?: string;
  email?: string;
  businessPhone?: string;
  businessType?: BusinessType;
  country?: string;
  state?: string;
  city?: string;
  businessAddress?: string;
  gstin?: string;
  acceptTerms?: boolean;
  acceptPrivacyPolicy?: boolean;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ForgotPasswordResponse {
  sent: boolean;
  email: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface VerifyResetOtpPayload {
  email: string;
  otp: string;
}

export interface VerifyResetOtpResponse {
  verified: boolean;
  resetToken: string;
  expiresInSeconds: number;
}

export interface ResetPasswordPayload {
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ResetPasswordResponse {
  reset: boolean;
}
