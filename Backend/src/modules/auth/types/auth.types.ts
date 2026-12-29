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

export type BusinessStatus = 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';

export type BusinessMemberRole = 'OWNER' | 'ADMIN' | 'MEMBER';

export type CustomerStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  accountType: AccountType;
  role: UserRole;
  businessId: string | null;
  type: 'access';
  iss?: string;
  aud?: string;
  iat?: number;
  exp?: number;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  familyId: string;
  rememberMe: boolean;
  type: 'refresh';
  iss?: string;
  aud?: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedContext {
  userId: string;
  email: string;
  accountType: AccountType;
  role: UserRole;
  businessId: string | null;
}

export interface PublicBusinessDto {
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
  status: BusinessStatus;
  memberRole: BusinessMemberRole;
}

export interface PublicCustomerProfileDto {
  id: string;
  businessId: string | null;
  businessName: string | null;
  country: string | null;
  pincode: string | null;
  status: CustomerStatus;
}

export interface PublicUserDto {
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
  business: PublicBusinessDto | null;
  customerProfile: PublicCustomerProfileDto | null;
}

export interface AuthSessionResult {
  user: PublicUserDto;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  rememberMe: boolean;
}

export interface InvitationValidationDto {
  valid: boolean;
  email: string;
  fullName: string | null;
  businessName: string;
  expiresAt: string;
}

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface GoogleProfile {
  googleId: string;
  email: string;
  fullName: string;
  isEmailVerified: boolean;
  avatarUrl?: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthenticatedContext;
    }
  }
}
