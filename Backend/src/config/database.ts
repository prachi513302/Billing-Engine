
import crypto from 'crypto';
import { env, isTest } from './env';
import { createPostgresDatabase } from './postgres-database';
import { generateUniqueBusinessSlug } from '../modules/storefront/slug.utils';

/**
 * Database adapter for the BillSphere auth module.
 * Uses PostgreSQL via `DATABASE_URL` in development/production, and falls back
 * to an isolated in-memory adapter in tests (or when `DATABASE_URL` is unset).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface AuthDatabase {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  $transaction: <T>(fn: (tx: any) => Promise<T>) => Promise<T>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  user: Record<string, (...args: any[]) => Promise<any>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  business: Record<string, (...args: any[]) => Promise<any>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  businessMember: Record<string, (...args: any[]) => Promise<any>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  businessInvitation: Record<string, (...args: any[]) => Promise<any>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  customerProfile: Record<string, (...args: any[]) => Promise<any>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  refreshToken: Record<string, (...args: any[]) => Promise<any>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  passwordResetOtp: Record<string, (...args: any[]) => Promise<any>>;
}

export function createInMemoryDatabase(): AuthDatabase {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const users = new Map<string, Record<string, any>>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const businesses = new Map<string, Record<string, any>>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const businessMembers = new Map<string, Record<string, any>>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const invitations = new Map<string, Record<string, any>>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const customerProfiles = new Map<string, Record<string, any>>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const refreshTokens = new Map<string, Record<string, any>>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const passwordResetOtps = new Map<string, Record<string, any>>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function hydrateUser(user: Record<string, any>, include?: any) {
    if (!include) return { ...user };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result: Record<string, any> = { ...user };

    if (include.businessMemberships) {
      const memberships = [...businessMembers.values()]
        .filter(
          (m) =>
            m.userId === user.id &&
            (!include.businessMemberships.where?.isActive || m.isActive),
        )
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map((m) => ({
          ...m,
          ...(include.businessMemberships.include?.business
            ? { business: businesses.get(m.businessId) ?? null }
            : {}),
        }));

      result.businessMemberships =
        typeof include.businessMemberships.take === 'number'
          ? memberships.slice(0, include.businessMemberships.take)
          : memberships;
    }

    if (include.customerProfile) {
      const profile =
        [...customerProfiles.values()].find((p) => p.userId === user.id) ?? null;

      if (profile && include.customerProfile.include?.business) {
        const business = profile.businessId
          ? businesses.get(profile.businessId) ?? null
          : null;

        result.customerProfile = { ...profile, business };
      } else {
        result.customerProfile = profile ? { ...profile } : null;
      }
    }

    return result;
  }

  function applySelect(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    record: Record<string, any>,
    select?: Record<string, boolean>,
  ) {
    if (!select) return record;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out: Record<string, any> = {};

    for (const [k, v] of Object.entries(select)) {
      if (v) out[k] = record[k];
    }

    return out;
  }

  const db: AuthDatabase = {
    $transaction: async (fn) => fn(db),

    user: {
      findUnique: async ({ where, include, select }) => {
        const found = where.id
          ? users.get(where.id)
          : [...users.values()].find((u) => u.email === where.email);

        if (!found) return null;
        if (select) return applySelect(found, select);

        return hydrateUser(found, include);
      },

      findUniqueOrThrow: async ({ where, include }) => {
        const found = await db.user.findUnique({ where, include });

        if (!found) throw new Error('User not found');

        return found;
      },

      create: async ({ data }) => {
        const now = new Date();

        const record = {
          id: data.id ?? crypto.randomUUID(),
          fullName: data.fullName,
          email: data.email,
          phoneNumber: data.phoneNumber,
          passwordHash: data.passwordHash,
          accountType: data.accountType,
          role: data.role,
          status: data.status ?? 'ACTIVE',
          isEmailVerified: data.isEmailVerified ?? false,
          emailVerifiedAt: data.emailVerifiedAt ?? null,
          googleId: data.googleId ?? null,
          authProvider: data.authProvider ?? 'LOCAL',
          lastLoginAt: data.lastLoginAt ?? null,
          acceptedTermsAt: data.acceptedTermsAt ?? now,
          acceptedPrivacyAt: data.acceptedPrivacyAt ?? now,
          createdAt: now,
          updatedAt: now,
        };

        users.set(record.id, record);

        return { ...record };
      },

      update: async ({ where, data }) => {
        const existing = users.get(where.id);

        if (!existing) throw new Error('User not found');

        const updated = { ...existing, ...data, updatedAt: new Date() };

        users.set(existing.id, updated);

        return { ...updated };
      },
    },

    business: {
      findUnique: async ({ where }) => {
        const found = businesses.get(where.id);

        return found ? { ...found } : null;
      },
     updateRazorpayRoute: async ({ where, data }) => {
  const existing = businesses.get(where.id);

  if (
    !existing ||
    (existing.razorpayAccountId &&
      existing.razorpayAccountId !== data.razorpayAccountId)
  ) {
    throw new Error('Business not found or already linked to another account');
  }

  const updated = {
    ...existing,
    razorpayAccountId: data.razorpayAccountId,
    razorpayAccountStatus: data.razorpayAccountStatus,
    razorpayOnboardingStatus: data.razorpayOnboardingStatus,
    razorpayReferenceId:
      data.razorpayReferenceId ?? existing.razorpayReferenceId ?? null,
    updatedAt: new Date(),
  };

  businesses.set(existing.id, updated);

  return { ...updated };
},

     claimRazorpayRouteCreation: async ({ where, data }) => {
  const existing = businesses.get(where.id);

  if (!existing) {
    return false;
  }

  if (
    existing.razorpayAccountId ||
    existing.razorpayOnboardingStatus !== 'NOT_STARTED'
  ) {
    return false;
  }

  businesses.set(existing.id, {
    ...existing,
    razorpayReferenceId: data.razorpayReferenceId,
    razorpayOnboardingStatus: 'CREATING',
    updatedAt: new Date(),
  });

  return true;
},

      findBySlug: async (slug: string) => {
        const normalized = slug.trim().toLowerCase();

        if (!normalized) return null;

        const found = [...businesses.values()].find(
          (b) => typeof b.slug === 'string' && b.slug.toLowerCase() === normalized,
        );

        return found ? { ...found } : null;
      },

      findByNameOrEmail: async ({ name, email }) => {
        const key = (value: string) =>
          value.trim().replace(/\s+/g, ' ').toLowerCase();

        const found = [...businesses.values()].find(
          (b) => key(b.name) === key(name) || key(b.email) === key(email),
        );

        return found ? { ...found } : null;
      },

      create: async ({ data }) => {
        const now = new Date();

        const slug =
          typeof data.slug === 'string' && data.slug.trim()
            ? data.slug.trim().toLowerCase()
            : await generateUniqueBusinessSlug(data.name, async (candidate) =>
                [...businesses.values()].some(
                  (b) =>
                    typeof b.slug === 'string' &&
                    b.slug.toLowerCase() === candidate,
                ),
              );

        const record = {
          id: data.id ?? crypto.randomUUID(),
          slug,
          name: data.name,
          email: data.email,
          phone: data.phone,
          businessType: data.businessType,
          country: data.country,
          state: data.state,
          city: data.city,
          address: data.address,
          gstin: data.gstin ?? null,
          status: data.status ?? 'ACTIVE',

          // Razorpay Route linked-account defaults.
          razorpayAccountId: null,
          razorpayAccountStatus: null,
          razorpayOnboardingStatus: 'NOT_STARTED',
          razorpayReferenceId: null,

          isPublicWebsiteEnabled: data.isPublicWebsiteEnabled ?? true,
          logoUrl: data.logoUrl ?? null,
          bannerUrl: data.bannerUrl ?? null,
          tagline: data.tagline ?? null,
          description: data.description ?? null,
          mission: data.mission ?? null,
          vision: data.vision ?? null,
          workingHours: data.workingHours ?? null,
          socialLinks: data.socialLinks ?? {},
          whyChooseUs: data.whyChooseUs ?? [],
          createdAt: now,
          updatedAt: now,
        };

        businesses.set(record.id, record);

        return { ...record };
      },
    },

    businessMember: {
      create: async ({ data }) => {
        const now = new Date();

        const record = {
          id: data.id ?? crypto.randomUUID(),
          businessId: data.businessId,
          userId: data.userId,
          role: data.role ?? 'MEMBER',
          isActive: data.isActive ?? true,
          createdAt: now,
          updatedAt: now,
        };

        businessMembers.set(record.id, record);

        return { ...record };
      },
    },

    businessInvitation: {
      findUnique: async ({ where, include }) => {
        const found = where.id
          ? invitations.get(where.id)
          : [...invitations.values()].find((i) => i.tokenHash === where.tokenHash);

        if (!found) return null;

        if (include?.business) {
          const business = businesses.get(found.businessId) ?? null;

          return { ...found, business };
        }

        return { ...found };
      },

      findMany: async ({ where, orderBy, select }) => {
        let rows = [...invitations.values()].filter((i) =>
          where?.businessId ? i.businessId === where.businessId : true,
        );

        if (orderBy?.createdAt === 'desc') {
          rows = rows.sort(
            (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
          );
        }

        return rows.map((r) => applySelect(r, select));
      },

      create: async ({ data, include }) => {
        const now = new Date();

        const record = {
          id: data.id ?? crypto.randomUUID(),
          businessId: data.businessId,
          invitedByUserId: data.invitedByUserId,
          email: data.email,
          fullName: data.fullName ?? null,
          tokenHash: data.tokenHash,
          status: data.status ?? 'PENDING',
          expiresAt: data.expiresAt,
          acceptedAt: data.acceptedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };

        invitations.set(record.id, record);

        if (include?.business) {
          return {
            ...record,
            business: businesses.get(record.businessId) ?? null,
          };
        }

        return { ...record };
      },

      update: async ({ where, data }) => {
        const existing = invitations.get(where.id);

        if (!existing) throw new Error('Invitation not found');

        const updated = { ...existing, ...data, updatedAt: new Date() };

        invitations.set(existing.id, updated);

        return { ...updated };
      },

      updateMany: async ({ where, data }) => {
        let count = 0;

        for (const [id, inv] of invitations.entries()) {
          const matchId = !where.id || inv.id === where.id;
          const matchBiz = !where.businessId || inv.businessId === where.businessId;
          const matchEmail = !where.email || inv.email === where.email;
          const matchStatus = !where.status || inv.status === where.status;
          const matchExpiry =
            !where.expiresAt?.gt ||
            inv.expiresAt.getTime() > where.expiresAt.gt.getTime();

          if (matchId && matchBiz && matchEmail && matchStatus && matchExpiry) {
            invitations.set(id, { ...inv, ...data, updatedAt: new Date() });
            count += 1;
          }
        }

        return { count };
      },
    },

    customerProfile: {
      create: async ({ data }) => {
        const now = new Date();

        const record = {
          id: data.id ?? crypto.randomUUID(),
          userId: data.userId,
          businessId: data.businessId ?? null,
          invitationId: data.invitationId ?? null,
          country: data.country ?? null,
          pincode: data.pincode ?? null,
          status: data.status ?? 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        };

        customerProfiles.set(record.id, record);

        return { ...record };
      },
    },

    refreshToken: {
      findUnique: async ({ where }) => {
        const found = where.id
          ? refreshTokens.get(where.id)
          : [...refreshTokens.values()].find(
              (t) => t.tokenHash === where.tokenHash,
            );

        return found ? { ...found } : null;
      },

      create: async ({ data }) => {
        const now = new Date();

        const record = {
          id: data.id ?? crypto.randomUUID(),
          userId: data.userId,
          tokenHash: data.tokenHash,
          familyId: data.familyId,
          replacedByTokenId: data.replacedByTokenId ?? null,
          revokedAt: data.revokedAt ?? null,
          revocationReason: data.revocationReason ?? null,
          expiresAt: data.expiresAt,
          isRememberMe: data.isRememberMe ?? false,
          userAgent: data.userAgent ?? null,
          ipAddress: data.ipAddress ?? null,
          createdAt: now,
          updatedAt: now,
        };

        refreshTokens.set(record.id, record);

        return { ...record };
      },

      update: async ({ where, data }) => {
        const existing = refreshTokens.get(where.id);

        if (!existing) throw new Error('RefreshToken not found');

        const updated = { ...existing, ...data, updatedAt: new Date() };

        refreshTokens.set(existing.id, updated);

        return { ...updated };
      },

      updateMany: async ({ where, data }) => {
        let count = 0;

        for (const [id, tok] of refreshTokens.entries()) {
          const matchUser = !where.userId || tok.userId === where.userId;
          const matchFamily = !where.familyId || tok.familyId === where.familyId;
          const matchHash = !where.tokenHash || tok.tokenHash === where.tokenHash;
          const matchRevoked =
            !('revokedAt' in where) ||
            (where.revokedAt === null
              ? tok.revokedAt === null
              : tok.revokedAt === where.revokedAt);

          if (matchUser && matchFamily && matchHash && matchRevoked) {
            refreshTokens.set(id, { ...tok, ...data, updatedAt: new Date() });
            count += 1;
          }
        }

        return { count };
      },
    },

    passwordResetOtp: {
      findFirst: async ({ where, orderBy }) => {
        let rows = [...passwordResetOtps.values()].filter((row) => {
          const matchEmail = !where?.email || row.email === where.email;
          const matchUser = !where?.userId || row.userId === where.userId;

          const matchStatus =
            !where?.status ||
            (typeof where.status === 'string'
              ? row.status === where.status
              : Array.isArray(where.status?.in)
                ? where.status.in.includes(row.status)
                : true);

          return matchEmail && matchUser && matchStatus;
        });

        if (orderBy?.createdAt === 'desc') {
          rows = rows.sort(
            (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
          );
        }

        return rows[0] ? { ...rows[0] } : null;
      },

      findUnique: async ({ where }) => {
        const found = where.id
          ? passwordResetOtps.get(where.id)
          : [...passwordResetOtps.values()].find(
              (r) => r.resetTokenHash === where.resetTokenHash,
            );

        return found ? { ...found } : null;
      },

      create: async ({ data }) => {
        const now = new Date();

        const record = {
          id: data.id ?? crypto.randomUUID(),
          userId: data.userId,
          email: data.email,
          otpHash: data.otpHash,
          resetTokenHash: data.resetTokenHash ?? null,
          resetTokenExpiresAt: data.resetTokenExpiresAt ?? null,
          attempts: data.attempts ?? 0,
          maxAttempts: data.maxAttempts ?? 5,
          status: data.status ?? 'PENDING',
          expiresAt: data.expiresAt,
          verifiedAt: data.verifiedAt ?? null,
          usedAt: data.usedAt ?? null,
          ipAddress: data.ipAddress ?? null,
          userAgent: data.userAgent ?? null,
          createdAt: now,
          updatedAt: now,
        };

        passwordResetOtps.set(record.id, record);

        return { ...record };
      },

      update: async ({ where, data }) => {
        const existing = passwordResetOtps.get(where.id);

        if (!existing) throw new Error('PasswordResetOtp not found');

        const updated = { ...existing, ...data, updatedAt: new Date() };

        passwordResetOtps.set(existing.id, updated);

        return { ...updated };
      },

      updateMany: async ({ where, data }) => {
        let count = 0;

        for (const [id, row] of passwordResetOtps.entries()) {
          const matchId = !where.id || row.id === where.id;
          const matchUser = !where.userId || row.userId === where.userId;
          const matchEmail = !where.email || row.email === where.email;

          const matchStatus =
            !where.status ||
            (typeof where.status === 'string'
              ? row.status === where.status
              : Array.isArray(where.status?.in)
                ? where.status.in.includes(row.status)
                : true);

          const matchResetExpiry =
            !where.resetTokenExpiresAt?.gt ||
            (row.resetTokenExpiresAt &&
              row.resetTokenExpiresAt.getTime() >
                where.resetTokenExpiresAt.gt.getTime());

          if (matchId && matchUser && matchEmail && matchStatus && matchResetExpiry) {
            passwordResetOtps.set(id, { ...row, ...data, updatedAt: new Date() });
            count += 1;
          }
        }

        return { count };
      },
    },
  };

  return db;
}

const pgConnection =
  !isTest && env.DATABASE_URL
    ? createPostgresDatabase(env.DATABASE_URL)
    : null;

export const isPostgresEnabled = Boolean(pgConnection);

export const postgresPool = pgConnection?.pool ?? null;

export const database: AuthDatabase = pgConnection
  ? pgConnection.db
  : createInMemoryDatabase();

export async function initializeDatabase(): Promise<void> {
  if (pgConnection) {
    await pgConnection.init();
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (pgConnection) {
    await pgConnection.disconnect();
  }
}
