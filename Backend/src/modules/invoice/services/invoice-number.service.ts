import type { PoolClient } from 'pg';
import { formatSequenceNumber } from '../invoice.utils';

/**
 * Generates collision-free sequential invoice & credit-note numbers
 * inside the active PostgreSQL transaction using row-level locking.
 */
export async function allocateInvoiceNumber(client: PoolClient): Promise<string> {
  const res = await client.query(
    `SELECT invoice_prefix, next_invoice_sequence FROM invoice_settings WHERE id = 'default' FOR UPDATE`,
  );
  const row = res.rows[0] ?? { invoice_prefix: 'INV', next_invoice_sequence: 1 };
  const prefix = String(row.invoice_prefix || 'INV');
  const seq = Number(row.next_invoice_sequence || 1);

  await client.query(
    `UPDATE invoice_settings SET next_invoice_sequence = $1, updated_at = NOW() WHERE id = 'default'`,
    [seq + 1],
  );

  return formatSequenceNumber(prefix, seq);
}

export async function allocateCreditNoteNumber(client: PoolClient): Promise<string> {
  const res = await client.query(
    `SELECT credit_note_prefix, next_credit_note_sequence FROM invoice_settings WHERE id = 'default' FOR UPDATE`,
  );
  const row = res.rows[0] ?? { credit_note_prefix: 'CN', next_credit_note_sequence: 1 };
  const prefix = String(row.credit_note_prefix || 'CN');
  const seq = Number(row.next_credit_note_sequence || 1);

  await client.query(
    `UPDATE invoice_settings SET next_credit_note_sequence = $1, updated_at = NOW() WHERE id = 'default'`,
    [seq + 1],
  );

  return formatSequenceNumber(prefix, seq);
}
