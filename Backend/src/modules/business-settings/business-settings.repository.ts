import type { Pool } from 'pg';
import { ServiceUnavailableError } from '../../utils/app-error';
import type { UpdateBusinessSettingsInput } from './business-settings.validator';

export interface BusinessSettingsRecord {
  businessName: string;
  businessEmail: string;
  ownerUserId: string;
  ownerName: string;
}

export function createBusinessSettingsRepository(pool: Pool | null) {
  function requirePool(): Pool {
    if (!pool) {
      throw new ServiceUnavailableError('Business settings require a database connection.');
    }
    return pool;
  }

  /** The requester's active membership role in this business, or null. */
  async function findMemberRole(businessId: string, userId: string): Promise<string | null> {
    const res = await requirePool().query<{ role: string }>(
      `SELECT role FROM business_members
       WHERE business_id = $1 AND user_id = $2 AND is_active = TRUE
       LIMIT 1`,
      [businessId, userId],
    );
    return res.rows[0]?.role ?? null;
  }

  async function findSettings(businessId: string): Promise<BusinessSettingsRecord | null> {
    const res = await requirePool().query(
      `
      SELECT b.name, b.email, u.id AS owner_id, u.full_name AS owner_name
      FROM businesses b
      JOIN business_members m ON m.business_id = b.id AND m.role = 'OWNER' AND m.is_active = TRUE
      JOIN users u ON u.id = m.user_id
      WHERE b.id = $1
      ORDER BY m.created_at ASC
      LIMIT 1
      `,
      [businessId],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      businessName: row.name,
      businessEmail: row.email,
      ownerUserId: row.owner_id,
      ownerName: row.owner_name,
    };
  }

  /** Same matching rule as registration: ignores case and extra spaces. */
  async function isNameOrEmailTaken(
    businessId: string,
    name: string,
    email: string,
  ): Promise<boolean> {
    const res = await requirePool().query(
      `
      SELECT 1 FROM businesses
      WHERE id <> $1
        AND (LOWER(REGEXP_REPLACE(TRIM(name), '\\s+', ' ', 'g')) = $2 OR LOWER(TRIM(email)) = $3)
      LIMIT 1
      `,
      [businessId, name.replace(/\s+/g, ' ').toLowerCase(), email.toLowerCase()],
    );
    return res.rows.length > 0;
  }

  async function updateSettings(
    businessId: string,
    ownerUserId: string,
    input: UpdateBusinessSettingsInput,
  ): Promise<void> {
    const client = await requirePool().connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE businesses SET name = $1, email = $2, updated_at = NOW() WHERE id = $3`,
        [input.businessName, input.businessEmail, businessId],
      );
      await client.query(`UPDATE users SET full_name = $1, updated_at = NOW() WHERE id = $2`, [
        input.ownerName,
        ownerUserId,
      ]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  return { findMemberRole, findSettings, isNameOrEmailTaken, updateSettings };
}

export type BusinessSettingsRepository = ReturnType<typeof createBusinessSettingsRepository>;
