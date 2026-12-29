import type { Pool } from 'pg';

export interface AdminProfileDto {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  profilePhotoUrl: string | null;
  accountType: string;
  role: string;
  updatedAt: string;
}

export interface AdminProfileWithPasswordRow {
  id: string;
  passwordHash: string;
}

function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.length > 0) return new Date(val).toISOString();
  return new Date().toISOString();
}

export function createSettingsRepository(pool: Pool | null) {
  function assertPool(): Pool {
    if (!pool) {
      throw new Error('PostgreSQL connection pool is required for Settings APIs.');
    }
    return pool;
  }

  async function getAdminProfile(userId: string): Promise<AdminProfileDto | null> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT
        id,
        full_name,
        email,
        phone_number,
        profile_photo_url,
        account_type,
        role,
        updated_at
      FROM users
      WHERE id = $1
      LIMIT 1
      `,
      [userId],
    );

    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    return {
      id: String(row.id),
      fullName: String(row.full_name),
      email: String(row.email),
      phoneNumber: String(row.phone_number ?? ''),
      profilePhotoUrl: row.profile_photo_url ? String(row.profile_photo_url) : null,
      accountType: String(row.account_type),
      role: String(row.role),
      updatedAt: toIso(row.updated_at),
    };
  }

  async function findUserIdByEmailExcluding(email: string, excludeUserId: string): Promise<string | null> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT id
      FROM users
      WHERE LOWER(email) = LOWER($1) AND id <> $2
      LIMIT 1
      `,
      [email, excludeUserId],
    );
    return res.rows[0]?.id ? String(res.rows[0].id) : null;
  }

  async function updateAdminProfile(params: {
    userId: string;
    fullName: string;
    email: string;
    phoneNumber: string;
    profilePhotoUrl?: string | null;
    updatePhoto: boolean;
  }): Promise<AdminProfileDto | null> {
    const pg = assertPool();

    const res = params.updatePhoto
      ? await pg.query(
          `
          UPDATE users
          SET
            full_name = $1,
            email = $2,
            phone_number = $3,
            profile_photo_url = $4,
            updated_at = NOW()
          WHERE id = $5
          RETURNING id, full_name, email, phone_number, profile_photo_url, account_type, role, updated_at
          `,
          [
            params.fullName,
            params.email,
            params.phoneNumber,
            params.profilePhotoUrl ?? null,
            params.userId,
          ],
        )
      : await pg.query(
          `
          UPDATE users
          SET
            full_name = $1,
            email = $2,
            phone_number = $3,
            updated_at = NOW()
          WHERE id = $4
          RETURNING id, full_name, email, phone_number, profile_photo_url, account_type, role, updated_at
          `,
          [params.fullName, params.email, params.phoneNumber, params.userId],
        );

    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    return {
      id: String(row.id),
      fullName: String(row.full_name),
      email: String(row.email),
      phoneNumber: String(row.phone_number ?? ''),
      profilePhotoUrl: row.profile_photo_url ? String(row.profile_photo_url) : null,
      accountType: String(row.account_type),
      role: String(row.role),
      updatedAt: toIso(row.updated_at),
    };
  }

  async function getAdminPasswordHash(userId: string): Promise<AdminProfileWithPasswordRow | null> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT id, password_hash
      FROM users
      WHERE id = $1
      LIMIT 1
      `,
      [userId],
    );
    if (res.rows.length === 0) return null;
    return {
      id: String(res.rows[0].id),
      passwordHash: String(res.rows[0].password_hash),
    };
  }

  async function updateAdminPassword(userId: string, passwordHash: string): Promise<void> {
    const pg = assertPool();
    await pg.query(
      `
      UPDATE users
      SET password_hash = $1, updated_at = NOW()
      WHERE id = $2
      `,
      [passwordHash, userId],
    );
  }

  return {
    getAdminProfile,
    findUserIdByEmailExcluding,
    updateAdminProfile,
    getAdminPasswordHash,
    updateAdminPassword,
  };
}

export type SettingsRepository = ReturnType<typeof createSettingsRepository>;
