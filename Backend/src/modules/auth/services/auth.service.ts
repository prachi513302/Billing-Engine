import crypto from 'crypto';
import type { AuthDatabase } from '../../../config/database';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../../utils/app-error';
import {
  AuthSessionResult,
  GoogleProfile,
  PublicUserDto,
  RequestMeta,
} from '../types/auth.types';
import { hashToken, normalizeEmail } from '../utils/token.utils';
import {
  LoginInput,
  RegisterBusinessInput,
  RegisterCustomerInput,
} from '../validations/auth.validation';
import { PasswordService, defaultPasswordService } from './password.service';
import { TokenService, createTokenService } from './token.service';
import { invalidateBusinessDashboardCache } from '../../admin-dashboard/admin-dashboard.cache';
import { notifyBusinessRegistered } from '../../notifications/notification-events.service';

const GENERIC_LOGIN_ERROR = 'Invalid email or password.';
// Precomputed bcrypt hash (cost 12) used to equalize timing when a login email does not exist.
const DUMMY_PASSWORD_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO7V8h6sF2bA9M7eT8wG1qX5pN2vL0mK6';

const USER_WITH_RELATIONS_INCLUDE = {
  businessMemberships: {
    where: { isActive: true },
    include: {
      business: true,
    },
    orderBy: { createdAt: 'asc' as const },
    take: 1,
  },
  customerProfile: {
    include: {
      business: {
        select: {
          id: true,
          name: true,
          status: true,
        },
      },
    },
  },
};

type UserWithRelations = {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  passwordHash: string;
  accountType: 'BUSINESS' | 'CUSTOMER' | 'SUPER_ADMIN';
  role: 'BUSINESS_OWNER' | 'BUSINESS_MEMBER' | 'CUSTOMER' | 'SUPER_ADMIN';
  status: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED' | 'DEACTIVATED';
  isEmailVerified: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  businessMemberships: Array<{
    role: 'OWNER' | 'ADMIN' | 'MEMBER';
    business: {
      id: string;
      name: string;
      email: string;
      phone: string;
      businessType:
        | 'INDIVIDUAL'
        | 'SOLE_PROPRIETORSHIP'
        | 'PARTNERSHIP'
        | 'LLP'
        | 'PRIVATE_LIMITED'
        | 'PUBLIC_LIMITED'
        | 'NON_PROFIT'
        | 'OTHER';
      country: string;
      state: string;
      city: string;
      address: string;
      gstin: string | null;
      status: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';
    };
  }>;
  customerProfile: {
    id: string;
    businessId: string | null;
    country: string | null;
    pincode: string | null;
    status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
    business: {
      id: string;
      name: string;
      status: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';
    } | null;
  } | null;
};

function mapUserToPublicDto(user: UserWithRelations): PublicUserDto {
  const primaryMembership = user.businessMemberships[0] ?? null;
  const business =
    user.accountType === 'BUSINESS' && primaryMembership
      ? {
          id: primaryMembership.business.id,
          name: primaryMembership.business.name,
          email: primaryMembership.business.email,
          phone: primaryMembership.business.phone,
          businessType: primaryMembership.business.businessType,
          country: primaryMembership.business.country,
          state: primaryMembership.business.state,
          city: primaryMembership.business.city,
          address: primaryMembership.business.address,
          gstin: primaryMembership.business.gstin,
          status: primaryMembership.business.status,
          memberRole: primaryMembership.role,
        }
      : null;

  const customerProfile =
    user.accountType === 'CUSTOMER' && user.customerProfile
      ? {
          id: user.customerProfile.id,
          businessId: user.customerProfile.businessId,
          businessName: user.customerProfile.business?.name ?? null,
          country: user.customerProfile.country ?? null,
          pincode: user.customerProfile.pincode ?? null,
          status: user.customerProfile.status,
        }
      : null;

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    accountType: user.accountType,
    role: user.role,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    business,
    customerProfile,
  };
}

function resolveBusinessIdForClaims(user: UserWithRelations): string | null {
  if (user.accountType === 'BUSINESS') {
    return user.businessMemberships[0]?.business.id ?? null;
  }
  if (user.accountType === 'CUSTOMER') {
    return user.customerProfile?.businessId ?? null;
  }
  return null;
}

export function createAuthService(
  db: AuthDatabase,
  passwordService: PasswordService = defaultPasswordService,
  tokenService: TokenService = createTokenService(db),
) {
  async function loadUserWithRelationsById(userId: string): Promise<UserWithRelations | null> {
    return db.user.findUnique({
      where: { id: userId },
      include: USER_WITH_RELATIONS_INCLUDE,
    }) as Promise<UserWithRelations | null>;
  }

  async function registerBusiness(input: RegisterBusinessInput): Promise<PublicUserDto> {
    const businessEmail = normalizeEmail(input.businessEmail);
    const email = normalizeEmail(input.email ?? input.businessEmail);
    const businessName = input.businessName.trim();
    const fullName = (input.fullName ?? businessName).trim().slice(0, 120);
    const phoneNumber = input.phoneNumber.trim();
    const businessPhone = (input.businessPhone ?? phoneNumber).trim();

    const existingUser = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictError(
        'An account with this email address is already registered.',
        'EMAIL_ALREADY_EXISTS',
      );
    }

    const duplicate = await db.business.findByNameOrEmail({
      name: businessName,
      email: businessEmail,
    });

    if (duplicate) {
      throw new ConflictError(
        'A business with this name or email address is already registered.',
        'BUSINESS_ALREADY_EXISTS',
      );
    }

    const passwordHash = await passwordService.hash(input.password);
    const now = new Date();

    const createdUser = await db.$transaction(async (tx) => {
      // Strictly assign BUSINESS / BUSINESS_OWNER — never SUPER_ADMIN
      const user = await tx.user.create({
        data: {
          fullName,
          email,
          phoneNumber,
          passwordHash,
          accountType: 'BUSINESS',
          role: 'BUSINESS_OWNER',
          status: 'ACTIVE',
          isEmailVerified: false,
          acceptedTermsAt: now,
          acceptedPrivacyAt: now,
        },
      });

      const business = await tx.business.create({
        data: {
          name: businessName,
          email: businessEmail,
          phone: businessPhone,
          businessType: input.businessType ?? 'OTHER',
          country: (input.country ?? '').trim(),
          state: (input.state ?? '').trim(),
          city: (input.city ?? '').trim(),
          address: (input.businessAddress ?? '').trim(),
          gstin: input.gstin ? input.gstin.toUpperCase() : null,
          status: 'ACTIVE',
        },
      });

      await tx.businessMember.create({
        data: {
          businessId: business.id,
          userId: user.id,
          role: 'OWNER',
          isActive: true,
        },
      });

      return tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: USER_WITH_RELATIONS_INCLUDE,
      });
    });

    const userWithRelations = createdUser as unknown as UserWithRelations;

    // Invalidate dashboard cache only after the registration transaction commits
    await invalidateBusinessDashboardCache();

    const publicUser = mapUserToPublicDto(userWithRelations);

    // Non-blocking welcome + Super Admin new business notification
    if (publicUser.business) {
      void notifyBusinessRegistered({
        businessId: publicUser.business.id,
        businessName: publicUser.business.name,
        businessEmail: publicUser.business.email,
        ownerName: publicUser.fullName,
      });
    }

    return publicUser;
  }

  async function registerCustomer(input: RegisterCustomerInput): Promise<PublicUserDto> {
    const email = normalizeEmail(input.email);
    const hasInvitationToken = Boolean(input.invitationToken && input.invitationToken.trim().length > 0);
    let invitation: {
      id: string;
      businessId: string;
      email: string;
      status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
      expiresAt: Date;
      business: { id: string; name: string; status: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED' };
    } | null = null;

    if (hasInvitationToken) {
      const tokenHash = hashToken(input.invitationToken!.trim());
      invitation = await db.businessInvitation.findUnique({
        where: { tokenHash },
        include: {
          business: {
            select: {
              id: true,
              name: true,
              status: true,
            },
          },
        },
      });

      if (!invitation) {
        throw new BadRequestError(
          'Invalid business invitation token.',
          'INVALID_INVITATION',
        );
      }

      if (invitation.status === 'ACCEPTED') {
        throw new BadRequestError(
          'This invitation has already been accepted.',
          'INVITATION_ALREADY_USED',
        );
      }

      if (invitation.status === 'REVOKED') {
        throw new BadRequestError(
          'This invitation has been revoked by the inviting business.',
          'INVITATION_REVOKED',
        );
      }

      if (invitation.status === 'EXPIRED' || invitation.expiresAt.getTime() <= Date.now()) {
        throw new BadRequestError(
          'This invitation has expired. Please request a new invitation.',
          'INVITATION_EXPIRED',
        );
      }

      if (invitation.business.status === 'SUSPENDED') {
        throw new ForbiddenError(
          'The inviting business is currently suspended.',
          'BUSINESS_SUSPENDED',
        );
      }

      if (normalizeEmail(invitation.email) !== email) {
        throw new BadRequestError(
          'The email address must match the email address that received this invitation.',
          'INVITATION_EMAIL_MISMATCH',
        );
      }
    }

    const existingUser = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictError(
        'An account with this email address is already registered.',
        'EMAIL_ALREADY_EXISTS',
      );
    }

    const passwordHash = await passwordService.hash(input.password);
    const now = new Date();

    const createdUser = await db.$transaction(async (tx) => {
      if (invitation) {
        // Atomic conditional update to prevent double-redemption race conditions
        const claimed = await tx.businessInvitation.updateMany({
          where: {
            id: invitation.id,
            status: 'PENDING',
            expiresAt: { gt: now },
          },
          data: {
            status: 'ACCEPTED',
            acceptedAt: now,
          },
        });

        if (claimed.count === 0) {
          throw new BadRequestError(
            'This invitation is no longer valid or has already been used.',
            'INVITATION_ALREADY_USED',
          );
        }
      }

      const user = await tx.user.create({
        data: {
          fullName: input.fullName.trim(),
          email,
          phoneNumber: input.phoneNumber.trim(),
          passwordHash,
          accountType: 'CUSTOMER',
          role: 'CUSTOMER',
          status: 'ACTIVE',
          isEmailVerified: Boolean(invitation),
          emailVerifiedAt: invitation ? now : null,
          acceptedTermsAt: now,
          acceptedPrivacyAt: now,
        },
      });

      await tx.customerProfile.create({
        data: {
          userId: user.id,
          businessId: invitation ? invitation.businessId : null,
          invitationId: invitation ? invitation.id : null,
          country: input.country?.trim() ?? null,
          pincode: input.pincode?.trim() ?? null,
          status: 'ACTIVE',
        },
      });

      return tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: USER_WITH_RELATIONS_INCLUDE,
      });
    });

    const userWithRelations = createdUser as unknown as UserWithRelations;

    return mapUserToPublicDto(userWithRelations);
  }

  async function login(input: LoginInput, meta?: RequestMeta): Promise<AuthSessionResult> {
    const email = normalizeEmail(input.email);

    const user = (await db.user.findUnique({
      where: { email },
      include: USER_WITH_RELATIONS_INCLUDE,
    })) as UserWithRelations | null;

    // Always run a password comparison path and return identical error message to prevent account enumeration
    if (!user) {
      await passwordService.verify(input.password, DUMMY_PASSWORD_HASH);
      throw new UnauthorizedError(GENERIC_LOGIN_ERROR, 'INVALID_CREDENTIALS');
    }

    const passwordMatches = await passwordService.verify(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError(GENERIC_LOGIN_ERROR, 'INVALID_CREDENTIALS');
    }

    if (user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
      throw new ForbiddenError(
        'This account is currently inactive. Please contact support.',
        'ACCOUNT_DISABLED',
      );
    }

    const now = new Date();
    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: now },
    });

    const businessId = resolveBusinessIdForClaims(user);
    const rememberMe = Boolean(input.rememberMe);

    const tokens = await tokenService.issueTokenPair({
      userId: user.id,
      email: user.email,
      accountType: user.accountType,
      role: user.role,
      businessId,
      rememberMe,
      meta,
    });

    return {
      user: mapUserToPublicDto({ ...user, lastLoginAt: now }),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      refreshExpiresAt: tokens.refreshExpiresAt,
      rememberMe,
    };
  }

  async function refreshSession(
    rawRefreshToken: string | undefined,
    meta?: RequestMeta,
  ): Promise<AuthSessionResult> {
    const trimmedToken = rawRefreshToken?.trim();
    if (!trimmedToken) {
      throw new UnauthorizedError('Refresh token is missing.', 'MISSING_REFRESH_TOKEN');
    }

    let resolvedUser: UserWithRelations | null = null;

    const rotated = await tokenService.rotateRefreshToken(
      trimmedToken,
      async (userId) => {
        const user = await loadUserWithRelationsById(userId);
        if (!user || user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
          throw new UnauthorizedError('Account is unavailable.', 'ACCOUNT_DISABLED');
        }
        resolvedUser = user;
        return {
          email: user.email,
          accountType: user.accountType,
          role: user.role,
          businessId: resolveBusinessIdForClaims(user),
        };
      },
      meta,
    );

    if (!resolvedUser) {
      resolvedUser = await loadUserWithRelationsById(rotated.userId);
    }

    if (!resolvedUser) {
      throw new UnauthorizedError('User not found.', 'UNAUTHORIZED');
    }

    return {
      user: mapUserToPublicDto(resolvedUser),
      accessToken: rotated.accessToken,
      refreshToken: rotated.refreshToken,
      refreshExpiresAt: rotated.refreshExpiresAt,
      rememberMe: rotated.rememberMe,
    };
  }

  async function logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    await tokenService.revokeRefreshToken(rawRefreshToken, 'LOGOUT');
  }

  async function getCurrentUser(userId: string): Promise<PublicUserDto> {
    const user = await loadUserWithRelationsById(userId);
    if (!user) {
      throw new NotFoundError('User account not found.', 'USER_NOT_FOUND');
    }
    return mapUserToPublicDto(user);
  }

  async function loginWithGoogle(
    profile: GoogleProfile,
    meta?: RequestMeta,
  ): Promise<AuthSessionResult> {
    const email = normalizeEmail(profile.email);
    const now = new Date();

    let user = (await db.user.findUnique({
      where: { email },
      include: USER_WITH_RELATIONS_INCLUDE,
    })) as UserWithRelations | null;

    if (user) {
      if (user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
        throw new ForbiddenError(
          'This account is currently inactive. Please contact support.',
          'ACCOUNT_DISABLED',
        );
      }

      await db.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: now,
          isEmailVerified: true,
          googleId: profile.googleId,
          ...(user.isEmailVerified ? {} : { emailVerifiedAt: now }),
        },
      });

      user = {
        ...user,
        lastLoginAt: now,
        isEmailVerified: true,
      };
    } else {
      const randomPassword = crypto.randomBytes(32).toString('hex');
      const passwordHash = await passwordService.hash(randomPassword);

      const createdUser = await db.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            fullName: profile.fullName.trim() || email.split('@')[0] || 'Google User',
            email,
            phoneNumber: '',
            passwordHash,
            accountType: 'CUSTOMER',
            role: 'CUSTOMER',
            status: 'ACTIVE',
            isEmailVerified: true,
            emailVerifiedAt: now,
            googleId: profile.googleId,
            authProvider: 'GOOGLE',
            lastLoginAt: now,
            acceptedTermsAt: now,
            acceptedPrivacyAt: now,
          },
        });

        await tx.customerProfile.create({
          data: {
            userId: newUser.id,
            businessId: null,
            invitationId: null,
            country: null,
            pincode: null,
            status: 'ACTIVE',
          },
        });

        return tx.user.findUniqueOrThrow({
          where: { id: newUser.id },
          include: USER_WITH_RELATIONS_INCLUDE,
        });
      });

      user = createdUser as unknown as UserWithRelations;
    }

    const businessId = resolveBusinessIdForClaims(user);
    const rememberMe = true;

    const tokens = await tokenService.issueTokenPair({
      userId: user.id,
      email: user.email,
      accountType: user.accountType,
      role: user.role,
      businessId,
      rememberMe,
      meta,
    });

    return {
      user: mapUserToPublicDto(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      refreshExpiresAt: tokens.refreshExpiresAt,
      rememberMe,
    };
  }

  return {
    registerBusiness,
    registerCustomer,
    login,
    loginWithGoogle,
    refreshSession,
    logout,
    getCurrentUser,
    tokenService,
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
