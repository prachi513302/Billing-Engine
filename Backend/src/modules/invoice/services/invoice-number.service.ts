import type { PoolClient } from 'pg';
import { formatSequenceNumber } from '../invoice.utils';

/**
 * Generates collision-free sequential invoice & credit-note numbers
 * inside the active PostgreSQL transaction using row-level locking.
 * Numbers already in use are skipped, so lowering the sequence in settings
 * cannot make every later document fail with a duplicate number.
 */
async function allocateNumber(
  client: PoolClient,
  prefixColumn: 'invoice_prefix' | 'credit_note_prefix',
  sequenceColumn: 'next_invoice_sequence' | 'next_credit_note_sequence',
  table: 'invoices' | 'credit_notes',
  numberColumn: 'invoice_number' | 'credit_note_number',
  defaultPrefix: string,
): Promise<string> {
  const res = await client.query(
    `SELECT ${prefixColumn} AS prefix, ${sequenceColumn} AS seq FROM invoice_settings WHERE id = 'default' FOR UPDATE`,
  );
  const prefix = String(res.rows[0]?.prefix || defaultPrefix);
  let seq = Number(res.rows[0]?.seq || 1);
  let number = formatSequenceNumber(prefix, seq);

  while ((await client.query(`SELECT 1 FROM ${table} WHERE ${numberColumn} = $1`, [number])).rows.length) {
    seq += 1;
    number = formatSequenceNumber(prefix, seq);
  }

  await client.query(
    `UPDATE invoice_settings SET ${sequenceColumn} = $1, updated_at = NOW() WHERE id = 'default'`,
    [seq + 1],
  );

  return number;
}

export function allocateInvoiceNumber(client: PoolClient): Promise<string> {
  return allocateNumber(client, 'invoice_prefix', 'next_invoice_sequence', 'invoices', 'invoice_number', 'INV');
}

export function allocateCreditNoteNumber(client: PoolClient): Promise<string> {
  return allocateNumber(
    client,
    'credit_note_prefix',
    'next_credit_note_sequence',
    'credit_notes',
    'credit_note_number',
    'CN',
  );
}
