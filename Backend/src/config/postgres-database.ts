import crypto from 'crypto';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import type { AuthDatabase } from './database';
import { generateUniqueBusinessSlug } from '../modules/storefront/slug.utils';

interface Queryable {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<QueryResult<T>>;
}

function toDate(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value : new Date(String(value));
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

function mapUserRow(row: QueryResultRow) {
  return {
    id: row.id as string,
    fullName: row.full_name as string,
    email: row.email as string,
    phoneNumber: row.phone_number as string,
    passwordHash: row.password_hash as string,
    accountType: row.account_type as 'BUSINESS' | 'CUSTOMER' | 'SUPER_ADMIN',
    role: row.role as 'BUSINESS_OWNER' | 'BUSINESS_MEMBER' | 'CUSTOMER' | 'SUPER_ADMIN',
    status: row.status as 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED' | 'DEACTIVATED',
    isEmailVerified: Boolean(row.is_email_verified),
    emailVerifiedAt: toDate(row.email_verified_at),
    googleId: (row.google_id as string | null) ?? null,
    authProvider: (row.auth_provider as string) ?? 'LOCAL',
    lastLoginAt: toDate(row.last_login_at),
    acceptedTermsAt: toDate(row.accepted_terms_at) ?? new Date(),
    acceptedPrivacyAt: toDate(row.accepted_privacy_at) ?? new Date(),
    createdAt: toDate(row.created_at) ?? new Date(),
    updatedAt: toDate(row.updated_at) ?? new Date(),
  };
}

function mapBusinessRow(row: QueryResultRow) {
  return {
    id: row.id as string,
    slug: (row.slug as string | null) ?? null,
    name: row.name as string,
    email: row.email as string,
    phone: row.phone as string,
    businessType: row.business_type as string,
    country: row.country as string,
    state: row.state as string,
    city: row.city as string,
    address: row.address as string,
    gstin: (row.gstin as string | null) ?? null,
    razorpayAccountId: (row.razorpay_account_id as string | null) ?? null,
    razorpayAccountStatus: (row.razorpay_account_status as string | null) ?? null,
    razorpayOnboardingStatus:
      (row.razorpay_onboarding_status as string | null) ?? 'NOT_STARTED',
    razorpayReferenceId:
    (row.razorpay_reference_id as string | null) ?? null,
    status: row.status as 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED',
    isPublicWebsiteEnabled: row.is_public_website_enabled !== false,
    logoUrl: (row.logo_url as string | null) ?? null,
    bannerUrl: (row.banner_url as string | null) ?? null,
    tagline: (row.tagline as string | null) ?? null,
    description: (row.description as string | null) ?? null,
    mission: (row.mission as string | null) ?? null,
    vision: (row.vision as string | null) ?? null,
    workingHours: (row.working_hours as string | null) ?? null,
    socialLinks: (row.social_links as Record<string, string> | null) ?? {},
    whyChooseUs: Array.isArray(row.why_choose_us) ? row.why_choose_us : [],
    createdAt: toDate(row.created_at) ?? new Date(),
    updatedAt: toDate(row.updated_at) ?? new Date(),
  };
}

function mapBusinessMemberRow(row: QueryResultRow) {
  return {
    id: row.id as string,
    businessId: row.business_id as string,
    userId: row.user_id as string,
    role: row.role as 'OWNER' | 'ADMIN' | 'MEMBER',
    isActive: Boolean(row.is_active),
    createdAt: toDate(row.created_at) ?? new Date(),
    updatedAt: toDate(row.updated_at) ?? new Date(),
  };
}

function mapInvitationRow(row: QueryResultRow) {
  return {
    id: row.id as string,
    businessId: row.business_id as string,
    invitedByUserId: row.invited_by_user_id as string,
    email: row.email as string,
    fullName: (row.full_name as string | null) ?? null,
    tokenHash: row.token_hash as string,
    status: row.status as 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED',
    expiresAt: toDate(row.expires_at) ?? new Date(),
    acceptedAt: toDate(row.accepted_at),
    createdAt: toDate(row.created_at) ?? new Date(),
    updatedAt: toDate(row.updated_at) ?? new Date(),
  };
}

function mapCustomerProfileRow(row: QueryResultRow) {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    businessId: (row.business_id as string | null) ?? null,
    invitationId: (row.invitation_id as string | null) ?? null,
    country: (row.country as string | null) ?? null,
    pincode: (row.pincode as string | null) ?? null,
    status: row.status as 'ACTIVE' | 'INACTIVE' | 'SUSPENDED',
    createdAt: toDate(row.created_at) ?? new Date(),
    updatedAt: toDate(row.updated_at) ?? new Date(),
  };
}

function mapRefreshTokenRow(row: QueryResultRow) {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    tokenHash: row.token_hash as string,
    familyId: row.family_id as string,
    replacedByTokenId: (row.replaced_by_token_id as string | null) ?? null,
    revokedAt: toDate(row.revoked_at),
    revocationReason: (row.revocation_reason as string | null) ?? null,
    expiresAt: toDate(row.expires_at) ?? new Date(),
    isRememberMe: Boolean(row.is_remember_me),
    userAgent: (row.user_agent as string | null) ?? null,
    ipAddress: (row.ip_address as string | null) ?? null,
    createdAt: toDate(row.created_at) ?? new Date(),
    updatedAt: toDate(row.updated_at) ?? new Date(),
  };
}

function mapPasswordResetOtpRow(row: QueryResultRow) {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    email: row.email as string,
    otpHash: row.otp_hash as string,
    resetTokenHash: (row.reset_token_hash as string | null) ?? null,
    resetTokenExpiresAt: toDate(row.reset_token_expires_at),
    attempts: Number(row.attempts ?? 0),
    maxAttempts: Number(row.max_attempts ?? 5),
    status: row.status as 'PENDING' | 'VERIFIED' | 'USED' | 'INVALIDATED' | 'EXPIRED',
    expiresAt: toDate(row.expires_at) ?? new Date(),
    verifiedAt: toDate(row.verified_at),
    usedAt: toDate(row.used_at),
    ipAddress: (row.ip_address as string | null) ?? null,
    userAgent: (row.user_agent as string | null) ?? null,
    createdAt: toDate(row.created_at) ?? new Date(),
    updatedAt: toDate(row.updated_at) ?? new Date(),
  };
}

const USER_COLUMN_MAP: Record<string, string> = {
  fullName: 'full_name',
  email: 'email',
  phoneNumber: 'phone_number',
  passwordHash: 'password_hash',
  accountType: 'account_type',
  role: 'role',
  status: 'status',
  isEmailVerified: 'is_email_verified',
  emailVerifiedAt: 'email_verified_at',
  googleId: 'google_id',
  authProvider: 'auth_provider',
  lastLoginAt: 'last_login_at',
  acceptedTermsAt: 'accepted_terms_at',
  acceptedPrivacyAt: 'accepted_privacy_at',
};

const INVITATION_COLUMN_MAP: Record<string, string> = {
  email: 'email',
  fullName: 'full_name',
  status: 'status',
  expiresAt: 'expires_at',
  acceptedAt: 'accepted_at',
};

const REFRESH_TOKEN_COLUMN_MAP: Record<string, string> = {
  replacedByTokenId: 'replaced_by_token_id',
  revokedAt: 'revoked_at',
  revocationReason: 'revocation_reason',
  expiresAt: 'expires_at',
  isRememberMe: 'is_remember_me',
};

const PASSWORD_RESET_OTP_COLUMN_MAP: Record<string, string> = {
  otpHash: 'otp_hash',
  resetTokenHash: 'reset_token_hash',
  resetTokenExpiresAt: 'reset_token_expires_at',
  attempts: 'attempts',
  maxAttempts: 'max_attempts',
  status: 'status',
  expiresAt: 'expires_at',
  verifiedAt: 'verified_at',
  usedAt: 'used_at',
};

function buildUpdateSet(
  data: Record<string, unknown>,
  columnMap: Record<string, string>,
  startIndex = 1,
): { clauses: string[]; values: unknown[]; nextIndex: number } {
  const clauses: string[] = [];
  const values: unknown[] = [];
  let idx = startIndex;

  for (const [key, value] of Object.entries(data)) {
    const col = columnMap[key];
    if (!col || value === undefined) continue;
    clauses.push(`${col} = $${idx}`);
    values.push(value);
    idx += 1;
  }

  clauses.push('updated_at = NOW()');
  return { clauses, values, nextIndex: idx };
}

function buildAdapter(executor: Queryable, rootPool: Pool): AuthDatabase {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function hydrateUser(userRow: QueryResultRow, include?: any) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user: Record<string, any> = mapUserRow(userRow);
    if (!include) return user;

    if (include.businessMemberships) {
      const params: unknown[] = [user.id];
      let sql = `
        SELECT bm.*,
               b.id AS b_id, b.slug AS b_slug, b.name AS b_name, b.email AS b_email, b.phone AS b_phone,
               b.business_type AS b_business_type, b.country AS b_country,
               b.state AS b_state, b.city AS b_city, b.address AS b_address,
               b.gstin AS b_gstin, b.status AS b_status,
               b.is_public_website_enabled AS b_is_public_website_enabled,
               b.created_at AS b_created_at, b.updated_at AS b_updated_at
        FROM business_members bm
        JOIN businesses b ON b.id = bm.business_id
        WHERE bm.user_id = $1
      `;
      if (include.businessMemberships.where?.isActive !== undefined) {
        params.push(Boolean(include.businessMemberships.where.isActive));
        sql += ` AND bm.is_active = $${params.length}`;
      }
      sql += ' ORDER BY bm.created_at ASC';
      if (typeof include.businessMemberships.take === 'number') {
        params.push(include.businessMemberships.take);
        sql += ` LIMIT $${params.length}`;
      }

      const memRes = await executor.query(sql, params);
      user.businessMemberships = memRes.rows.map((r) => ({
        ...mapBusinessMemberRow(r),
        ...(include.businessMemberships.include?.business
          ? {
              business: mapBusinessRow({
                id: r.b_id,
                slug: r.b_slug,
                name: r.b_name,
                email: r.b_email,
                phone: r.b_phone,
                business_type: r.b_business_type,
                country: r.b_country,
                state: r.b_state,
                city: r.b_city,
                address: r.b_address,
                gstin: r.b_gstin,
                status: r.b_status,
                is_public_website_enabled: r.b_is_public_website_enabled,
                created_at: r.b_created_at,
                updated_at: r.b_updated_at,
              }),
            }
          : {}),
      }));
    }

    if (include.customerProfile) {
      const cpRes = await executor.query(
        `
        SELECT cp.*,
               b.id AS b_id, b.name AS b_name, b.status AS b_status
        FROM customer_profiles cp
        LEFT JOIN businesses b ON b.id = cp.business_id
        WHERE cp.user_id = $1
        LIMIT 1
        `,
        [user.id],
      );
      if (cpRes.rows.length === 0) {
        user.customerProfile = null;
      } else {
        const row = cpRes.rows[0];
        user.customerProfile = {
          ...mapCustomerProfileRow(row),
          ...(include.customerProfile.include?.business
            ? {
                business: row.b_id
                  ? {
                      id: row.b_id as string,
                      name: row.b_name as string,
                      status: row.b_status as 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED',
                    }
                  : null,
              }
            : {}),
        };
      }
    }

    return user;
  }

  const db: AuthDatabase = {
    $transaction: async <T>(fn: (tx: AuthDatabase) => Promise<T>): Promise<T> => {
      // Reuse current client if already inside a transaction
      if (executor !== rootPool) {
        return fn(db);
      }
      const client: PoolClient = await rootPool.connect();
      try {
        await client.query('BEGIN');
        const txDb = buildAdapter(client, rootPool);
        const result = await fn(txDb);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    user: {
      findUnique: async ({ where, include, select }) => {
        const res = where.id
          ? await executor.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [where.id])
          : await executor.query('SELECT * FROM users WHERE email = $1 LIMIT 1', [where.email]);
        if (res.rows.length === 0) return null;
        if (select) return applySelect(mapUserRow(res.rows[0]), select);
        return hydrateUser(res.rows[0], include);
      },

      findUniqueOrThrow: async ({ where, include }) => {
        const found = await db.user.findUnique({ where, include });
        if (!found) throw new Error('User not found');
        return found;
      },

      create: async ({ data }) => {
        const id = data.id ?? crypto.randomUUID();
        const now = new Date();
        const res = await executor.query(
          `
          INSERT INTO users (
            id, full_name, email, phone_number, password_hash,
            account_type, role, status, is_email_verified, email_verified_at,
            google_id, auth_provider, last_login_at,
            accepted_terms_at, accepted_privacy_at, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10,
            $11, $12, $13,
            $14, $15, $16, $16
          )
          RETURNING *
          `,
          [
            id,
            data.fullName,
            data.email,
            data.phoneNumber ?? '',
            data.passwordHash,
            data.accountType,
            data.role,
            data.status ?? 'ACTIVE',
            Boolean(data.isEmailVerified ?? false),
            data.emailVerifiedAt ?? null,
            data.googleId ?? null,
            data.authProvider ?? 'LOCAL',
            data.lastLoginAt ?? null,
            data.acceptedTermsAt ?? now,
            data.acceptedPrivacyAt ?? now,
            now,
          ],
        );
        return mapUserRow(res.rows[0]);
      },

      update: async ({ where, data }) => {
        const { clauses, values, nextIndex } = buildUpdateSet(data, USER_COLUMN_MAP);
        values.push(where.id);
        const res = await executor.query(
          `UPDATE users SET ${clauses.join(', ')} WHERE id = $${nextIndex} RETURNING *`,
          values,
        );
        if (res.rows.length === 0) throw new Error('User not found');
        return mapUserRow(res.rows[0]);
      },
    },

    business: {
      findUnique: async ({ where }) => {
        const res = await executor.query('SELECT * FROM businesses WHERE id = $1 LIMIT 1', [
          where.id,
        ]);
        if (res.rows.length === 0) return null;
        return mapBusinessRow(res.rows[0]);
      },
            
updateRazorpayRoute: async ({ where, data }) => {
  const res = await executor.query(
    `
    UPDATE businesses
    SET
      razorpay_account_id = $1,
      razorpay_account_status = $2,
      razorpay_onboarding_status = $3,
      razorpay_reference_id = COALESCE($4, razorpay_reference_id),
      updated_at = NOW()
    WHERE id = $5
      AND (razorpay_account_id IS NULL OR razorpay_account_id = $1)
    RETURNING *
    `,
    [
      data.razorpayAccountId,
      data.razorpayAccountStatus,
      data.razorpayOnboardingStatus,
      data.razorpayReferenceId ?? null,
      where.id,
    ],
  );

  if (res.rows.length === 0) {
    throw new Error('Business not found or already linked to another account');
  }

  return mapBusinessRow(res.rows[0]);
},


      // Case and extra spaces are ignored, so "Acme  Ltd" matches "acme ltd".
      findByNameOrEmail: async ({ name, email }) => {
        const res = await executor.query(
          `
          SELECT * FROM businesses
          WHERE LOWER(REGEXP_REPLACE(TRIM(name), '\\s+', ' ', 'g')) = $1
             OR LOWER(TRIM(email)) = $2
          LIMIT 1
          `,
          [
            name.trim().replace(/\s+/g, ' ').toLowerCase(),
            email.trim().toLowerCase(),
          ],
        );
        if (res.rows.length === 0) return null;
        return mapBusinessRow(res.rows[0]);
      },

      create: async ({ data }) => {
        const id = data.id ?? crypto.randomUUID();
        const now = new Date();
        const slug =
          typeof data.slug === 'string' && data.slug.trim()
            ? data.slug.trim().toLowerCase()
            : await generateUniqueBusinessSlug(data.name, async (candidate) => {
                const existing = await executor.query(
                  'SELECT 1 FROM businesses WHERE LOWER(slug) = $1 LIMIT 1',
                  [candidate],
                );
                return existing.rows.length > 0;
              });
        const res = await executor.query(
          `
          INSERT INTO businesses (
            id, slug, name, email, phone, business_type,
            country, state, city, address, gstin,
            status, is_public_website_enabled, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11,
            $12, $13, $14, $14
          )
          RETURNING *
          `,
          [
            id,
            slug,
            data.name,
            data.email,
            data.phone,
            data.businessType,
            data.country,
            data.state,
            data.city,
            data.address,
            data.gstin ?? null,
            data.status ?? 'ACTIVE',
            data.isPublicWebsiteEnabled ?? true,
            now,
          ],
        );
        await copyTemplatePlans(executor, id);
        return mapBusinessRow(res.rows[0]);
      },
      claimRazorpayRouteCreation: async ({ where, data }) => {
  const res = await executor.query(
    `
    UPDATE businesses
    SET
      razorpay_onboarding_status = 'CREATING',
      razorpay_reference_id = $2,
      updated_at = NOW()
    WHERE id = $1
      AND razorpay_account_id IS NULL
      AND (
        razorpay_onboarding_status IS NULL
        OR razorpay_onboarding_status = 'NOT_STARTED'
      )
    RETURNING id
    `,
    [where.id, data.razorpayReferenceId],
  );

  return res.rows.length > 0;
},
    },

    businessMember: {
      create: async ({ data }) => {
        const id = data.id ?? crypto.randomUUID();
        const now = new Date();
        const res = await executor.query(
          `
          INSERT INTO business_members (
            id, business_id, user_id, role, is_active, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $6)
          RETURNING *
          `,
          [id, data.businessId, data.userId, data.role ?? 'MEMBER', data.isActive ?? true, now],
        );
        return mapBusinessMemberRow(res.rows[0]);
      },
    },

    businessInvitation: {
      findUnique: async ({ where, include }) => {
        const res = where.id
          ? await executor.query('SELECT * FROM business_invitations WHERE id = $1 LIMIT 1', [
              where.id,
            ])
          : await executor.query(
              'SELECT * FROM business_invitations WHERE token_hash = $1 LIMIT 1',
              [where.tokenHash],
            );
        if (res.rows.length === 0) return null;
        const inv = mapInvitationRow(res.rows[0]);
        if (include?.business) {
          const bRes = await executor.query('SELECT * FROM businesses WHERE id = $1 LIMIT 1', [
            inv.businessId,
          ]);
          return {
            ...inv,
            business: bRes.rows[0] ? mapBusinessRow(bRes.rows[0]) : null,
          };
        }
        return inv;
      },

      findMany: async ({ where, orderBy, select }) => {
        const params: unknown[] = [];
        let sql = 'SELECT * FROM business_invitations';
        if (where?.businessId) {
          params.push(where.businessId);
          sql += ' WHERE business_id = $1';
        }
        if (orderBy?.createdAt === 'desc') {
          sql += ' ORDER BY created_at DESC';
        }
        const res = await executor.query(sql, params);
        return res.rows.map((r) => applySelect(mapInvitationRow(r), select));
      },

      create: async ({ data, include }) => {
        const id = data.id ?? crypto.randomUUID();
        const now = new Date();
        const res = await executor.query(
          `
          INSERT INTO business_invitations (
            id, business_id, invited_by_user_id, email, full_name,
            token_hash, status, expires_at, accepted_at, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
          RETURNING *
          `,
          [
            id,
            data.businessId,
            data.invitedByUserId,
            data.email,
            data.fullName ?? null,
            data.tokenHash,
            data.status ?? 'PENDING',
            data.expiresAt,
            data.acceptedAt ?? null,
            now,
          ],
        );
        const inv = mapInvitationRow(res.rows[0]);
        if (include?.business) {
          const bRes = await executor.query('SELECT * FROM businesses WHERE id = $1 LIMIT 1', [
            inv.businessId,
          ]);
          return {
            ...inv,
            business: bRes.rows[0] ? mapBusinessRow(bRes.rows[0]) : null,
          };
        }
        return inv;
      },

      update: async ({ where, data }) => {
        const { clauses, values, nextIndex } = buildUpdateSet(data, INVITATION_COLUMN_MAP);
        values.push(where.id);
        const res = await executor.query(
          `UPDATE business_invitations SET ${clauses.join(', ')} WHERE id = $${nextIndex} RETURNING *`,
          values,
        );
        if (res.rows.length === 0) throw new Error('Invitation not found');
        return mapInvitationRow(res.rows[0]);
      },

      updateMany: async ({ where, data }) => {
        const { clauses, values, nextIndex } = buildUpdateSet(data, INVITATION_COLUMN_MAP);
        const whereClauses: string[] = [];
        let idx = nextIndex;

        if (where.id) {
          whereClauses.push(`id = $${idx++}`);
          values.push(where.id);
        }
        if (where.businessId) {
          whereClauses.push(`business_id = $${idx++}`);
          values.push(where.businessId);
        }
        if (where.email) {
          whereClauses.push(`email = $${idx++}`);
          values.push(where.email);
        }
        if (where.status) {
          whereClauses.push(`status = $${idx++}`);
          values.push(where.status);
        }
        if (where.expiresAt?.gt) {
          whereClauses.push(`expires_at > $${idx++}`);
          values.push(where.expiresAt.gt);
        }

        const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
        const res = await executor.query(
          `UPDATE business_invitations SET ${clauses.join(', ')} ${whereSql}`,
          values,
        );
        return { count: res.rowCount ?? 0 };
      },
    },

    customerProfile: {
      create: async ({ data }) => {
        const id = data.id ?? crypto.randomUUID();
        const now = new Date();
        const res = await executor.query(
          `
          INSERT INTO customer_profiles (
            id, user_id, business_id, invitation_id, country,
            pincode, status, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
          RETURNING *
          `,
          [
            id,
            data.userId,
            data.businessId ?? null,
            data.invitationId ?? null,
            data.country ?? null,
            data.pincode ?? null,
            data.status ?? 'ACTIVE',
            now,
          ],
        );
        return mapCustomerProfileRow(res.rows[0]);
      },
    },

    refreshToken: {
      findUnique: async ({ where }) => {
        const res = where.id
          ? await executor.query('SELECT * FROM refresh_tokens WHERE id = $1 LIMIT 1', [where.id])
          : await executor.query('SELECT * FROM refresh_tokens WHERE token_hash = $1 LIMIT 1', [
              where.tokenHash,
            ]);
        if (res.rows.length === 0) return null;
        return mapRefreshTokenRow(res.rows[0]);
      },

      create: async ({ data }) => {
        const id = data.id ?? crypto.randomUUID();
        const now = new Date();
        const res = await executor.query(
          `
          INSERT INTO refresh_tokens (
            id, user_id, token_hash, family_id, replaced_by_token_id,
            revoked_at, revocation_reason, expires_at, is_remember_me,
            user_agent, ip_address, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9,
            $10, $11, $12, $12
          )
          RETURNING *
          `,
          [
            id,
            data.userId,
            data.tokenHash,
            data.familyId,
            data.replacedByTokenId ?? null,
            data.revokedAt ?? null,
            data.revocationReason ?? null,
            data.expiresAt,
            Boolean(data.isRememberMe ?? false),
            data.userAgent ?? null,
            data.ipAddress ?? null,
            now,
          ],
        );
        return mapRefreshTokenRow(res.rows[0]);
      },

      update: async ({ where, data }) => {
        const { clauses, values, nextIndex } = buildUpdateSet(data, REFRESH_TOKEN_COLUMN_MAP);
        values.push(where.id);
        const res = await executor.query(
          `UPDATE refresh_tokens SET ${clauses.join(', ')} WHERE id = $${nextIndex} RETURNING *`,
          values,
        );
        if (res.rows.length === 0) throw new Error('RefreshToken not found');
        return mapRefreshTokenRow(res.rows[0]);
      },

      updateMany: async ({ where, data }) => {
        const { clauses, values, nextIndex } = buildUpdateSet(data, REFRESH_TOKEN_COLUMN_MAP);
        const whereClauses: string[] = [];
        let idx = nextIndex;

        if (where.userId) {
          whereClauses.push(`user_id = $${idx++}`);
          values.push(where.userId);
        }
        if (where.familyId) {
          whereClauses.push(`family_id = $${idx++}`);
          values.push(where.familyId);
        }
        if (where.tokenHash) {
          whereClauses.push(`token_hash = $${idx++}`);
          values.push(where.tokenHash);
        }
        if ('revokedAt' in where) {
          if (where.revokedAt === null) {
            whereClauses.push('revoked_at IS NULL');
          } else {
            whereClauses.push(`revoked_at = $${idx++}`);
            values.push(where.revokedAt);
          }
        }

        const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
        const res = await executor.query(
          `UPDATE refresh_tokens SET ${clauses.join(', ')} ${whereSql}`,
          values,
        );
        return { count: res.rowCount ?? 0 };
      },
    },

    passwordResetOtp: {
      findFirst: async ({ where, orderBy }) => {
        const whereClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (where?.email) {
          whereClauses.push(`email = $${idx++}`);
          values.push(where.email);
        }
        if (where?.userId) {
          whereClauses.push(`user_id = $${idx++}`);
          values.push(where.userId);
        }
        if (where?.status) {
          if (typeof where.status === 'string') {
            whereClauses.push(`status = $${idx++}`);
            values.push(where.status);
          } else if (Array.isArray(where.status?.in) && where.status.in.length > 0) {
            whereClauses.push(`status = ANY($${idx++})`);
            values.push(where.status.in);
          }
        }

        const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
        const orderSql = orderBy?.createdAt === 'desc' ? 'ORDER BY created_at DESC' : '';
        const res = await executor.query(
          `SELECT * FROM password_reset_otps ${whereSql} ${orderSql} LIMIT 1`,
          values,
        );
        if (res.rows.length === 0) return null;
        return mapPasswordResetOtpRow(res.rows[0]);
      },

      findUnique: async ({ where }) => {
        const res = where.id
          ? await executor.query('SELECT * FROM password_reset_otps WHERE id = $1 LIMIT 1', [
              where.id,
            ])
          : await executor.query(
              'SELECT * FROM password_reset_otps WHERE reset_token_hash = $1 LIMIT 1',
              [where.resetTokenHash],
            );
        if (res.rows.length === 0) return null;
        return mapPasswordResetOtpRow(res.rows[0]);
      },

      create: async ({ data }) => {
        const id = data.id ?? crypto.randomUUID();
        const now = new Date();
        const res = await executor.query(
          `
          INSERT INTO password_reset_otps (
            id, user_id, email, otp_hash, reset_token_hash, reset_token_expires_at,
            attempts, max_attempts, status, expires_at, verified_at, used_at,
            ip_address, user_agent, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11, $12,
            $13, $14, $15, $15
          )
          RETURNING *
          `,
          [
            id,
            data.userId,
            data.email,
            data.otpHash,
            data.resetTokenHash ?? null,
            data.resetTokenExpiresAt ?? null,
            Number(data.attempts ?? 0),
            Number(data.maxAttempts ?? 5),
            data.status ?? 'PENDING',
            data.expiresAt,
            data.verifiedAt ?? null,
            data.usedAt ?? null,
            data.ipAddress ?? null,
            data.userAgent ?? null,
            now,
          ],
        );
        return mapPasswordResetOtpRow(res.rows[0]);
      },

      update: async ({ where, data }) => {
        const { clauses, values, nextIndex } = buildUpdateSet(data, PASSWORD_RESET_OTP_COLUMN_MAP);
        values.push(where.id);
        const res = await executor.query(
          `UPDATE password_reset_otps SET ${clauses.join(', ')} WHERE id = $${nextIndex} RETURNING *`,
          values,
        );
        if (res.rows.length === 0) throw new Error('PasswordResetOtp not found');
        return mapPasswordResetOtpRow(res.rows[0]);
      },

      updateMany: async ({ where, data }) => {
        const { clauses, values, nextIndex } = buildUpdateSet(data, PASSWORD_RESET_OTP_COLUMN_MAP);
        const whereClauses: string[] = [];
        let idx = nextIndex;

        if (where.id) {
          whereClauses.push(`id = $${idx++}`);
          values.push(where.id);
        }
        if (where.userId) {
          whereClauses.push(`user_id = $${idx++}`);
          values.push(where.userId);
        }
        if (where.email) {
          whereClauses.push(`email = $${idx++}`);
          values.push(where.email);
        }
        if (where.status) {
          if (typeof where.status === 'string') {
            whereClauses.push(`status = $${idx++}`);
            values.push(where.status);
          } else if (Array.isArray(where.status?.in) && where.status.in.length > 0) {
            whereClauses.push(`status = ANY($${idx++})`);
            values.push(where.status.in);
          }
        }
        if (where.resetTokenExpiresAt?.gt) {
          whereClauses.push(`reset_token_expires_at > $${idx++}`);
          values.push(where.resetTokenExpiresAt.gt);
        }

        const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
        const res = await executor.query(
          `UPDATE password_reset_otps SET ${clauses.join(', ')} ${whereSql}`,
          values,
        );
        return { count: res.rowCount ?? 0 };
      },
    },
  };

  return db;
}

export async function initializePostgresSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      full_name VARCHAR(120) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      phone_number VARCHAR(32) NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      account_type VARCHAR(32) NOT NULL,
      role VARCHAR(32) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
      is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
      email_verified_at TIMESTAMPTZ,
      google_id VARCHAR(255),
      auth_provider VARCHAR(32) NOT NULL DEFAULT 'LOCAL',
      last_login_at TIMESTAMPTZ,
      accepted_terms_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      accepted_privacy_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS businesses (
      id UUID PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(32) NOT NULL,
      business_type VARCHAR(40) NOT NULL,
      country VARCHAR(100) NOT NULL,
      state VARCHAR(100) NOT NULL,
      city VARCHAR(100) NOT NULL,
      address TEXT NOT NULL,
      gstin VARCHAR(15),
      status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS business_members (
      id UUID PRIMARY KEY,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role VARCHAR(32) NOT NULL DEFAULT 'MEMBER',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_business_members_user_id ON business_members(user_id);

    CREATE TABLE IF NOT EXISTS business_invitations (
      id UUID PRIMARY KEY,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      invited_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email VARCHAR(255) NOT NULL,
      full_name VARCHAR(120),
      token_hash VARCHAR(128) NOT NULL UNIQUE,
      status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
      expires_at TIMESTAMPTZ NOT NULL,
      accepted_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_business_invitations_business_id ON business_invitations(business_id);

    CREATE TABLE IF NOT EXISTS customer_profiles (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
      invitation_id UUID REFERENCES business_invitations(id) ON DELETE SET NULL,
      country VARCHAR(100),
      pincode VARCHAR(20),
      status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash VARCHAR(128) NOT NULL UNIQUE,
      family_id UUID NOT NULL,
      replaced_by_token_id UUID,
      revoked_at TIMESTAMPTZ,
      revocation_reason VARCHAR(64),
      expires_at TIMESTAMPTZ NOT NULL,
      is_remember_me BOOLEAN NOT NULL DEFAULT FALSE,
      user_agent VARCHAR(512),
      ip_address VARCHAR(64),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_id ON refresh_tokens(family_id);

    CREATE TABLE IF NOT EXISTS password_reset_otps (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email VARCHAR(255) NOT NULL,
      otp_hash VARCHAR(128) NOT NULL,
      reset_token_hash VARCHAR(128) UNIQUE,
      reset_token_expires_at TIMESTAMPTZ,
      attempts INT NOT NULL DEFAULT 0,
      max_attempts INT NOT NULL DEFAULT 5,
      status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
      expires_at TIMESTAMPTZ NOT NULL,
      verified_at TIMESTAMPTZ,
      used_at TIMESTAMPTZ,
      ip_address VARCHAR(64),
      user_agent VARCHAR(512),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_password_reset_otps_email_status ON password_reset_otps(email, status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_password_reset_otps_user_id ON password_reset_otps(user_id);

    CREATE TABLE IF NOT EXISTS plans (
      id UUID PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      price NUMERIC(12, 2) NOT NULL DEFAULT 0,
      billing_cycle VARCHAR(20) NOT NULL DEFAULT 'MONTHLY',
      status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE plans ADD COLUMN IF NOT EXISTS display_name VARCHAR(120);
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS description TEXT;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS business_category VARCHAR(64) NOT NULL DEFAULT 'ALL';
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS monthly_price NUMERIC(12, 2) NOT NULL DEFAULT 0;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS annual_price NUMERIC(12, 2) NOT NULL DEFAULT 0;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'INR';
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS allow_monthly BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS allow_annual BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS trial_days INT NOT NULL DEFAULT 0;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS max_users INT;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS max_clients INT;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS max_invoices INT;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS max_storage_mb INT;
    ALTER TABLE plans ADD COLUMN IF NOT EXISTS features JSONB NOT NULL DEFAULT '{}'::jsonb;

    CREATE INDEX IF NOT EXISTS idx_plans_status ON plans(status);
    CREATE INDEX IF NOT EXISTS idx_plans_category ON plans(business_category);

    CREATE TABLE IF NOT EXISTS subscriptions (
      id UUID PRIMARY KEY,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      plan_id UUID NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
      status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
      amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      billing_cycle VARCHAR(20) NOT NULL DEFAULT 'MONTHLY',
      start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      end_date TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS subscription_number VARCHAR(40);
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES customer_profiles(id) ON DELETE SET NULL;
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'INR';
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS next_billing_date TIMESTAMPTZ;
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS trial_start_date TIMESTAMPTZ;
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS trial_end_date TIMESTAMPTZ;
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

    UPDATE subscriptions
    SET subscription_number = 'SUB-' || UPPER(SUBSTRING(REPLACE(id::text, '-', ''), 1, 8))
    WHERE subscription_number IS NULL;

    CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_number ON subscriptions(subscription_number);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_business_id ON subscriptions(business_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_customer_id ON subscriptions(customer_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_id ON subscriptions(plan_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_next_billing_date ON subscriptions(next_billing_date);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_end_date ON subscriptions(end_date);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_created_at ON subscriptions(created_at DESC);

    CREATE TABLE IF NOT EXISTS subscription_history (
      id UUID PRIMARY KEY,
      subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
      event_type VARCHAR(40) NOT NULL,
      previous_values JSONB,
      new_values JSONB,
      description TEXT NOT NULL,
      performed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      performed_by_email VARCHAR(255),
      event_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_subscription_history_sub_id ON subscription_history(subscription_id, event_date DESC);
    CREATE INDEX IF NOT EXISTS idx_subscription_history_event_type ON subscription_history(event_type);
    CREATE INDEX IF NOT EXISTS idx_subscription_history_event_date ON subscription_history(event_date DESC);

    CREATE TABLE IF NOT EXISTS subscription_changes (
      id UUID PRIMARY KEY,
      subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
      change_type VARCHAR(20) NOT NULL,
      from_plan_id UUID NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
      to_plan_id UUID NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
      from_billing_cycle VARCHAR(20) NOT NULL,
      to_billing_cycle VARCHAR(20) NOT NULL,
      previous_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      new_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      price_difference NUMERIC(12, 2) NOT NULL DEFAULT 0,
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      effective_mode VARCHAR(30) NOT NULL DEFAULT 'IMMEDIATE',
      effective_date TIMESTAMPTZ NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'APPLIED',
      reason TEXT,
      requested_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      requested_by_email VARCHAR(255),
      applied_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_subscription_changes_sub_id ON subscription_changes(subscription_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_subscription_changes_status ON subscription_changes(status);
    CREATE INDEX IF NOT EXISTS idx_subscription_changes_type ON subscription_changes(change_type);

    CREATE TABLE IF NOT EXISTS subscription_cancellations (
      id UUID PRIMARY KEY,
      subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      cancellation_type VARCHAR(30) NOT NULL DEFAULT 'END_OF_PERIOD',
      status VARCHAR(20) NOT NULL DEFAULT 'REQUESTED',
      requested_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      effective_date TIMESTAMPTZ NOT NULL,
      processed_at TIMESTAMPTZ,
      requested_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      requested_by_email VARCHAR(255),
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_subscription_cancellations_sub_id ON subscription_cancellations(subscription_id, requested_date DESC);
    CREATE INDEX IF NOT EXISTS idx_subscription_cancellations_status ON subscription_cancellations(status);

    CREATE TABLE IF NOT EXISTS payments (
      id UUID PRIMARY KEY,
      transaction_id VARCHAR(100) NOT NULL UNIQUE,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
      plan_name VARCHAR(100) NOT NULL,
      amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
      paid_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_payments_business_id ON payments(business_id);
    CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
    CREATE INDEX IF NOT EXISTS idx_payments_created_at ON payments(created_at DESC);

    ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50);
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS gateway_reference VARCHAR(160);
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS failure_reason TEXT;
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(12, 2) NOT NULL DEFAULT 0;
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_reason TEXT;
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;

    CREATE TABLE IF NOT EXISTS invoice_settings (
      id VARCHAR(32) PRIMARY KEY,
      platform_business_name VARCHAR(160) NOT NULL DEFAULT 'BillSphere Billing Engine',
      company_address TEXT NOT NULL DEFAULT 'Mumbai, Maharashtra, India',
      company_email VARCHAR(255) NOT NULL DEFAULT 'billing@billsphere.local',
      company_phone VARCHAR(40) NOT NULL DEFAULT '+91 90000 00000',
      company_gstin VARCHAR(32),
      company_state VARCHAR(100) NOT NULL DEFAULT 'Maharashtra',
      company_logo_url TEXT,
      invoice_prefix VARCHAR(20) NOT NULL DEFAULT 'INV',
      credit_note_prefix VARCHAR(20) NOT NULL DEFAULT 'CN',
      next_invoice_sequence INT NOT NULL DEFAULT 1,
      next_credit_note_sequence INT NOT NULL DEFAULT 1,
      default_currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      default_payment_terms_days INT NOT NULL DEFAULT 15,
      default_tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
      bank_details TEXT,
      payment_instructions TEXT,
      invoice_footer TEXT NOT NULL DEFAULT 'Thank you for your business!',
      terms_and_conditions TEXT NOT NULL DEFAULT 'Payment is due within the stated payment terms. Late payments may attract applicable charges.',
      authorized_signatory VARCHAR(120) NOT NULL DEFAULT 'Authorized Signatory',
      template_accent_color VARCHAR(20) NOT NULL DEFAULT '#2563EB',
      updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    INSERT INTO invoice_settings (id) VALUES ('default')
    ON CONFLICT (id) DO NOTHING;

    CREATE TABLE IF NOT EXISTS invoices (
      id UUID PRIMARY KEY,
      invoice_number VARCHAR(50) NOT NULL UNIQUE,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
      subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
      billing_event_key VARCHAR(160) UNIQUE,
      status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      invoice_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      due_date TIMESTAMPTZ NOT NULL,
      billing_period_start TIMESTAMPTZ,
      billing_period_end TIMESTAMPTZ,
      tax_type VARCHAR(20) NOT NULL DEFAULT 'CGST_SGST',
      subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
      discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      taxable_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      cgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      sgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      igst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      credited_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      balance_due NUMERIC(12, 2) NOT NULL DEFAULT 0,
      notes TEXT,
      terms_and_conditions TEXT,
      pdf_url TEXT,
      pdf_generated_at TIMESTAMPTZ,
      snapshot JSONB,
      issued_at TIMESTAMPTZ,
      paid_at TIMESTAMPTZ,
      cancelled_at TIMESTAMPTZ,
      cancellation_reason TEXT,
      cancelled_by UUID REFERENCES users(id) ON DELETE SET NULL,
      cancelled_by_email VARCHAR(255),
      last_emailed_at TIMESTAMPTZ,
      email_sent_count INT NOT NULL DEFAULT 0,
      reminder_count INT NOT NULL DEFAULT 0,
      last_reminder_at TIMESTAMPTZ,
      created_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_by_email VARCHAR(255),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_invoices_business_id ON invoices(business_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_subscription_id ON invoices(subscription_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
    CREATE INDEX IF NOT EXISTS idx_invoices_due_date ON invoices(due_date);
    CREATE INDEX IF NOT EXISTS idx_invoices_invoice_date ON invoices(invoice_date DESC);
    CREATE INDEX IF NOT EXISTS idx_invoices_created_at ON invoices(created_at DESC);

    CREATE TABLE IF NOT EXISTS invoice_items (
      id UUID PRIMARY KEY,
      invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      name VARCHAR(160) NOT NULL,
      description TEXT,
      quantity NUMERIC(12, 2) NOT NULL DEFAULT 1,
      unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
      discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
      tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON invoice_items(invoice_id, sort_order ASC);

    CREATE TABLE IF NOT EXISTS invoice_history (
      id UUID PRIMARY KEY,
      invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      event_type VARCHAR(40) NOT NULL,
      description TEXT NOT NULL,
      previous_value JSONB,
      new_value JSONB,
      performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
      performed_by_email VARCHAR(255),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_invoice_history_invoice_id ON invoice_history(invoice_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_invoice_history_event_type ON invoice_history(event_type);

    CREATE TABLE IF NOT EXISTS invoice_payments (
      id UUID PRIMARY KEY,
      invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
      allocated_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(50),
      reference VARCHAR(120),
      recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
      recorded_by_email VARCHAR(255),
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (invoice_id, payment_id)
    );

    CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice_id ON invoice_payments(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_invoice_payments_payment_id ON invoice_payments(payment_id);

    CREATE TABLE IF NOT EXISTS invoice_reminders (
      id UUID PRIMARY KEY,
      invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      recipient_email VARCHAR(255) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      message TEXT,
      delivery_status VARCHAR(20) NOT NULL DEFAULT 'SENT',
      sent_by UUID REFERENCES users(id) ON DELETE SET NULL,
      sent_by_email VARCHAR(255),
      sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_invoice_reminders_invoice_id ON invoice_reminders(invoice_id, sent_at DESC);

    CREATE TABLE IF NOT EXISTS credit_notes (
      id UUID PRIMARY KEY,
      credit_note_number VARCHAR(50) NOT NULL UNIQUE,
      invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
      reason TEXT NOT NULL,
      subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
      tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
      issued_at TIMESTAMPTZ,
      created_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_by_email VARCHAR(255),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_credit_notes_invoice_id ON credit_notes(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_credit_notes_business_id ON credit_notes(business_id);
    CREATE INDEX IF NOT EXISTS idx_credit_notes_status ON credit_notes(status);

    CREATE TABLE IF NOT EXISTS credit_note_items (
      id UUID PRIMARY KEY,
      credit_note_id UUID NOT NULL REFERENCES credit_notes(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      quantity NUMERIC(12, 2) NOT NULL DEFAULT 1,
      unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
      tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
      tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_credit_note_items_cn_id ON credit_note_items(credit_note_id);

    CREATE TABLE IF NOT EXISTS refunds (
      id UUID PRIMARY KEY,
      refund_number VARCHAR(60) NOT NULL UNIQUE,
      payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
      subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
      plan_name VARCHAR(100) NOT NULL,
      original_amount NUMERIC(12, 2) NOT NULL,
      requested_amount NUMERIC(12, 2) NOT NULL CHECK (requested_amount > 0),
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      status VARCHAR(30) NOT NULL DEFAULT 'REQUESTED',
      reason TEXT NOT NULL,
      admin_remarks TEXT,
      rejection_reason TEXT,
      gateway_name VARCHAR(50),
      gateway_payment_id VARCHAR(160),
      gateway_refund_id VARCHAR(160),
      gateway_response JSONB,
      failure_reason TEXT,
      requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
      approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
      approved_by_email VARCHAR(255),
      rejected_by UUID REFERENCES users(id) ON DELETE SET NULL,
      rejected_by_email VARCHAR(255),
      processed_by UUID REFERENCES users(id) ON DELETE SET NULL,
      processed_by_email VARCHAR(255),
      requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      approved_at TIMESTAMPTZ,
      rejected_at TIMESTAMPTZ,
      processing_started_at TIMESTAMPTZ,
      completed_at TIMESTAMPTZ,
      failed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_refunds_payment_id ON refunds(payment_id);
    CREATE INDEX IF NOT EXISTS idx_refunds_business_id ON refunds(business_id);
    CREATE INDEX IF NOT EXISTS idx_refunds_status ON refunds(status);
    CREATE INDEX IF NOT EXISTS idx_refunds_requested_at ON refunds(requested_at DESC);
    CREATE INDEX IF NOT EXISTS idx_refunds_gateway_refund_id ON refunds(gateway_refund_id);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id UUID PRIMARY KEY,
      actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      actor_email VARCHAR(255),
      entity_type VARCHAR(64) NOT NULL,
      entity_id UUID NOT NULL,
      action VARCHAR(64) NOT NULL,
      description TEXT NOT NULL,
      reason TEXT,
      metadata JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id, created_at DESC);

    ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_photo_url TEXT;

    CREATE TABLE IF NOT EXISTS notifications (
      id UUID PRIMARY KEY,
      type VARCHAR(64) NOT NULL,
      channel VARCHAR(20) NOT NULL DEFAULT 'EMAIL',
      recipient_email VARCHAR(255) NOT NULL,
      recipient_name VARCHAR(160),
      subject VARCHAR(255) NOT NULL,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
      bullmq_job_id VARCHAR(120),
      provider VARCHAR(40),
      provider_message_id VARCHAR(255),
      attempts INT NOT NULL DEFAULT 0,
      last_error TEXT,
      sent_at TIMESTAMPTZ,
      failed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);
    CREATE INDEX IF NOT EXISTS idx_notifications_recipient_email ON notifications(recipient_email);
    CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
    CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);

    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS dedupe_key VARCHAR(160);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe_key
      ON notifications(dedupe_key)
      WHERE dedupe_key IS NOT NULL;

    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;
    CREATE INDEX IF NOT EXISTS idx_notifications_inbox
      ON notifications(recipient_email, created_at DESC)
      WHERE channel = 'IN_APP';

    -- What a business offers to its own customers. Separate from plans/subscriptions,
    -- which are what the platform sells to businesses.
    CREATE TABLE IF NOT EXISTS business_offerings (
      id UUID PRIMARY KEY,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      offering_type VARCHAR(20) NOT NULL CHECK (offering_type IN ('FREE_TRIAL', 'SUBSCRIPTION', 'ONE_TIME')),
      name VARCHAR(160) NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category VARCHAR(80),
      features JSONB NOT NULL DEFAULT '[]'::jsonb,
      image_url TEXT,
      price NUMERIC(12, 2),
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      billing_interval_unit VARCHAR(8) CHECK (billing_interval_unit IN ('MONTH', 'YEAR')),
      billing_interval_count SMALLINT CHECK (billing_interval_count > 0),
      trial_duration_days SMALLINT,
      available_from DATE,
      available_until DATE,
      access_type VARCHAR(20) CHECK (access_type IN ('LIFETIME', 'FIXED_DURATION', 'SERVICE_DELIVERY')),
      access_duration_days INT CHECK (access_duration_days > 0),
      status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'ARCHIVED')),
      created_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (offering_type <> 'FREE_TRIAL'
             OR (price IS NULL AND trial_duration_days IS NOT NULL AND trial_duration_days = 14)),
      CHECK (offering_type <> 'SUBSCRIPTION'
             OR (price IS NOT NULL AND price > 0
                 AND billing_interval_unit IS NOT NULL AND billing_interval_count IS NOT NULL)),
      CHECK (offering_type <> 'ONE_TIME'
             OR (price IS NOT NULL AND price > 0 AND access_type IS NOT NULL))
    );
    CREATE INDEX IF NOT EXISTS idx_business_offerings_list
      ON business_offerings(business_id, offering_type, created_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_business_offerings_name
      ON business_offerings(business_id, offering_type, LOWER(name)) WHERE status <> 'ARCHIVED';

    -- The one business whose plans every other business starts with.
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS is_plan_template BOOLEAN NOT NULL DEFAULT FALSE;

    -- Earlier prices. Customer records added later must store their own agreed price.
    CREATE TABLE IF NOT EXISTS business_offering_price_history (
      id UUID PRIMARY KEY,
      offering_id UUID NOT NULL REFERENCES business_offerings(id) ON DELETE CASCADE,
      price NUMERIC(12, 2) NOT NULL,
      currency VARCHAR(10) NOT NULL,
      billing_interval_unit VARCHAR(8),
      billing_interval_count SMALLINT,
      changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
      replaced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_business_offering_price_history
      ON business_offering_price_history(offering_id, replaced_at DESC);

    -- Public Customer Website profile extensions on existing businesses table
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS slug VARCHAR(120);
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS is_public_website_enabled BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS logo_url TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS banner_url TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS tagline VARCHAR(200);
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS description TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS mission TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS vision TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS working_hours TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS social_links JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS why_choose_us JSONB NOT NULL DEFAULT '[]'::jsonb;

    -- Razorpay Route: Business Linked Account fields
    ALTER TABLE businesses
      ADD COLUMN IF NOT EXISTS razorpay_account_id TEXT;
    ALTER TABLE businesses
      ADD COLUMN IF NOT EXISTS razorpay_account_status VARCHAR(32);

    ALTER TABLE businesses
      ADD COLUMN IF NOT EXISTS razorpay_onboarding_status VARCHAR(32)
      NOT NULL DEFAULT 'NOT_STARTED';

    ALTER TABLE businesses
      ADD COLUMN IF NOT EXISTS razorpay_reference_id VARCHAR(20);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_businesses_razorpay_account_id
      ON businesses(razorpay_account_id)
      WHERE razorpay_account_id IS NOT NULL;

    -- Backfill unique URL slugs for existing businesses without a slug
    WITH normalized AS (
      SELECT
        id,
        COALESCE(
          NULLIF(
            TRIM(BOTH '-' FROM LEFT(REGEXP_REPLACE(LOWER(TRIM(name)), '[^a-z0-9]+', '-', 'g'), 100)),
            ''
          ),
          'business'
        ) AS base_slug,
        created_at
      FROM businesses
      WHERE slug IS NULL OR TRIM(slug) = ''
    ),
    ranked AS (
      SELECT
        n.id,
        n.base_slug,
        ROW_NUMBER() OVER (PARTITION BY n.base_slug ORDER BY n.created_at ASC, n.id ASC) AS rn,
        EXISTS (SELECT 1 FROM businesses b2 WHERE LOWER(b2.slug) = n.base_slug) AS taken
      FROM normalized n
    )
    UPDATE businesses b
    SET slug = CASE
      WHEN r.rn = 1 AND NOT r.taken THEN r.base_slug
      ELSE r.base_slug || '-' || SUBSTRING(REPLACE(r.id::text, '-', ''), 1, 6)
    END
    FROM ranked r
    WHERE b.id = r.id;

    CREATE UNIQUE INDEX IF NOT EXISTS idx_businesses_slug
      ON businesses(LOWER(slug))
      WHERE slug IS NOT NULL;

    -- Per-business storefront customer directory links (keeps users table single-account
    -- per email while allowing a customer to engage with multiple businesses cleanly).
    CREATE TABLE IF NOT EXISTS storefront_customers (
      id UUID PRIMARY KEY,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (business_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_storefront_customers_business_id
      ON storefront_customers(business_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_storefront_customers_user_id
      ON storefront_customers(user_id);

    -- Contact form inquiries submitted via a business's public customer website.
    CREATE TABLE IF NOT EXISTS business_contact_submissions (
      id UUID PRIMARY KEY,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      full_name VARCHAR(120) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(32),
      subject VARCHAR(160),
      message TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'READ', 'ARCHIVED')),
      ip_address VARCHAR(64),
      user_agent VARCHAR(512),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_business_contact_submissions_biz_created
      ON business_contact_submissions(business_id, created_at DESC);

    -- Business-to-customer 14-day free trial activations (strictly separate from
    -- platform subscriptions sold by BillSphere to businesses).
    CREATE TABLE IF NOT EXISTS customer_offering_trials (
      id UUID PRIMARY KEY,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      customer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      offering_id UUID NOT NULL REFERENCES business_offerings(id) ON DELETE RESTRICT,
      offering_name_snapshot VARCHAR(160) NOT NULL,
      trial_days SMALLINT NOT NULL DEFAULT 14 CHECK (trial_days = 14),
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ends_at TIMESTAMPTZ NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'CONVERTED', 'CANCELLED')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (business_id, customer_user_id, offering_id)
    );
    CREATE INDEX IF NOT EXISTS idx_customer_offering_trials_lookup
      ON customer_offering_trials(business_id, customer_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_customer_offering_trials_status_ends
      ON customer_offering_trials(status, ends_at);

    -- Razorpay Checkout: Business -> Admin (platform plan payments).
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS razorpay_order_id VARCHAR(64);
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS razorpay_payment_id VARCHAR(64);
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES plans(id) ON DELETE SET NULL;
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS billing_cycle VARCHAR(20);
    ALTER TABLE payments ADD COLUMN IF NOT EXISTS created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_razorpay_order_id
      ON payments(razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_razorpay_payment_id
      ON payments(razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL;

    -- Razorpay Route: only an admin switches a business on for customer payments.
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS razorpay_route_enabled BOOLEAN NOT NULL DEFAULT FALSE;

    -- Razorpay Checkout: Customer -> Business. Separate from platform billing.
    CREATE TABLE IF NOT EXISTS customer_purchases (
      id UUID PRIMARY KEY,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
      customer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      offering_id UUID NOT NULL REFERENCES business_offerings(id) ON DELETE RESTRICT,
      offering_name VARCHAR(160) NOT NULL,
      offering_type VARCHAR(20) NOT NULL,
      amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      billing_period VARCHAR(20),
      access_ends_at TIMESTAMPTZ,
      status VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED')),
      settlement_status VARCHAR(16) NOT NULL DEFAULT 'NOT_STARTED'
        CHECK (settlement_status IN ('NOT_STARTED', 'PENDING', 'TRANSFERRED', 'FAILED')),
      linked_account_id TEXT,
      razorpay_key_id VARCHAR(64),
      razorpay_order_id VARCHAR(64) NOT NULL UNIQUE,
      razorpay_payment_id VARCHAR(64) UNIQUE,
      razorpay_transfer_id VARCHAR(64) UNIQUE,
      failure_reason TEXT,
      paid_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    -- Orders made without Route have no Linked Account.
    ALTER TABLE customer_purchases ALTER COLUMN linked_account_id DROP NOT NULL;
    ALTER TABLE customer_purchases ADD COLUMN IF NOT EXISTS razorpay_key_id VARCHAR(64);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_purchases_one_pending
      ON customer_purchases(customer_id, offering_id) WHERE status = 'PENDING';
    CREATE INDEX IF NOT EXISTS idx_customer_purchases_business
      ON customer_purchases(business_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_customer_purchases_customer
      ON customer_purchases(customer_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS razorpay_webhook_events (
      event_id VARCHAR(100) PRIMARY KEY,
      event_type VARCHAR(80) NOT NULL,
      status VARCHAR(16) NOT NULL DEFAULT 'PROCESSING'
        CHECK (status IN ('PROCESSING', 'PROCESSED', 'FAILED')),
      attempts INT NOT NULL DEFAULT 1,
      last_error TEXT,
      received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      processed_at TIMESTAMPTZ
    );

    -- Plan changes, Business -> Admin. The start of the running (prepaid) period is
    -- stored because a billing cycle cannot be subtracted back from its end date.
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS current_period_start TIMESTAMPTZ;
    UPDATE subscriptions SET current_period_start = COALESCE(trial_end_date, start_date)
      WHERE current_period_start IS NULL;

    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS timing VARCHAR(10);
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS source_period_end TIMESTAMPTZ;
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS quote_expires_at TIMESTAMPTZ;
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS charge_paise BIGINT;
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS credit_paise BIGINT;
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS payment_id UUID REFERENCES payments(id) ON DELETE SET NULL;
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS review_reason TEXT;
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS resolved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS resolution_note TEXT;
    ALTER TABLE subscription_changes ADD COLUMN IF NOT EXISTS refund_reference VARCHAR(120);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_changes_one_open
      ON subscription_changes(subscription_id) WHERE status IN ('PENDING', 'AWAITING_PAYMENT');

    ALTER TABLE payments ADD COLUMN IF NOT EXISTS change_id UUID REFERENCES subscription_changes(id) ON DELETE SET NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_change_id ON payments(change_id) WHERE change_id IS NOT NULL;

    -- Plan changes, Customer -> Business.
    ALTER TABLE customer_purchases ADD COLUMN IF NOT EXISTS plan_price_paise BIGINT;
    ALTER TABLE customer_purchases ADD COLUMN IF NOT EXISTS period_start_at TIMESTAMPTZ;
    ALTER TABLE customer_purchases ADD COLUMN IF NOT EXISTS replaced_by_purchase_id UUID REFERENCES customer_purchases(id) ON DELETE SET NULL;
    UPDATE customer_purchases SET plan_price_paise = ROUND(amount * 100) WHERE plan_price_paise IS NULL;
    UPDATE customer_purchases SET period_start_at = paid_at
      WHERE period_start_at IS NULL AND paid_at IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_customer_purchases_replaced_by
      ON customer_purchases(replaced_by_purchase_id);
    -- A free plan switch is recorded as a purchase of 0.
    ALTER TABLE customer_purchases DROP CONSTRAINT IF EXISTS customer_purchases_amount_check;
    ALTER TABLE customer_purchases ADD CONSTRAINT customer_purchases_amount_check CHECK (amount >= 0);

    CREATE TABLE IF NOT EXISTS customer_plan_changes (
      id UUID PRIMARY KEY,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      from_purchase_id UUID NOT NULL REFERENCES customer_purchases(id) ON DELETE CASCADE,
      to_offering_id UUID NOT NULL REFERENCES business_offerings(id) ON DELETE RESTRICT,
      to_offering_name VARCHAR(160) NOT NULL,
      change_type VARCHAR(20) NOT NULL,
      timing VARCHAR(10) NOT NULL,
      from_price_paise BIGINT NOT NULL,
      to_price_paise BIGINT NOT NULL,
      to_billing_period VARCHAR(20) NOT NULL,
      credit_paise BIGINT NOT NULL DEFAULT 0,
      charge_paise BIGINT NOT NULL DEFAULT 0,
      source_period_end TIMESTAMPTZ NOT NULL,
      effective_date TIMESTAMPTZ NOT NULL,
      quote_expires_at TIMESTAMPTZ,
      payment_purchase_id UUID UNIQUE REFERENCES customer_purchases(id) ON DELETE SET NULL,
      status VARCHAR(24) NOT NULL,
      applied_at TIMESTAMPTZ,
      review_reason TEXT,
      resolved_at TIMESTAMPTZ,
      resolved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      resolution_note TEXT,
      refund_reference VARCHAR(120),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_plan_changes_one_open
      ON customer_plan_changes(from_purchase_id) WHERE status IN ('PENDING', 'AWAITING_PAYMENT');
    CREATE INDEX IF NOT EXISTS idx_customer_plan_changes_customer
      ON customer_plan_changes(customer_id, created_at DESC);
  `);
}

/**
 * Gives a business its own copy of the template business's active plans. Does
 * nothing when no template is set or the business already has a plan.
 */
export async function copyTemplatePlans(
  executor: Queryable,
  businessId: string,
): Promise<number> {
  const res = await executor.query(
    `INSERT INTO business_offerings (
       id, business_id, offering_type, name, description, category, features, image_url,
       price, currency, billing_interval_unit, billing_interval_count, trial_duration_days,
       available_from, available_until, access_type, access_duration_days, status
     )
     SELECT gen_random_uuid(), $1, o.offering_type, o.name, o.description, o.category, o.features,
            o.image_url, o.price, o.currency, o.billing_interval_unit, o.billing_interval_count,
            o.trial_duration_days, o.available_from, o.available_until, o.access_type,
            o.access_duration_days, o.status
     FROM business_offerings o
     JOIN businesses t ON t.id = o.business_id
     WHERE t.is_plan_template AND t.id <> $1 AND o.status = 'ACTIVE'
       AND NOT EXISTS (SELECT 1 FROM business_offerings mine WHERE mine.business_id = $1)`,
    [businessId],
  );
  return res.rowCount ?? 0;
}

export function createPostgresDatabase(connectionString: string): {
  db: AuthDatabase;
  pool: Pool;
  init: () => Promise<void>;
  disconnect: () => Promise<void>;
} {
  const pool = new Pool({ connectionString });
  const db = buildAdapter(pool, pool);

  return {
    db,
    pool,
    init: () => initializePostgresSchema(pool),
    disconnect: () => pool.end(),
  };
}
