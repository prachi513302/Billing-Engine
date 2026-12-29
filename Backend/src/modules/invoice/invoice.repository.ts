import crypto from 'crypto';
import type { Pool, PoolClient, QueryResultRow } from 'pg';
import type {
  CreditNoteDto,
  CreditNoteItemDto,
  CreditNoteStatus,
  InvoiceBusinessSnapshot,
  InvoiceHistoryDto,
  InvoiceHistoryEventType,
  InvoiceItemDto,
  InvoicePaymentDto,
  InvoiceReminderDto,
  InvoiceRevenuePointDto,
  InvoiceSettingsDto,
  InvoiceSnapshot,
  InvoiceStatus,
  InvoiceSummaryDto,
  TaxType,
} from './invoice.types';
import {
  computeEffectiveStatus,
  deriveDaysDue,
  roundMoney,
  toIso,
  toNullableIso,
  toNumber,
} from './invoice.utils';
import type {
  ListCreditNotesQuery,
  ListHistoryQuery,
  ListInvoicesQuery,
  ListRemindersQuery,
} from './invoice.validation';

export type QueryExecutor = Pick<Pool | PoolClient, 'query'>;

const SORT_MAP: Record<ListInvoicesQuery['sortBy'], string> = {
  createdAt: 'i.created_at',
  invoiceDate: 'i.invoice_date',
  dueDate: 'i.due_date',
  totalAmount: 'i.total_amount',
  balanceDue: 'i.balance_due',
  invoiceNumber: 'i.invoice_number',
};

const INVOICE_BASE_SELECT = `
  SELECT
    i.*,
    b.name AS business_name,
    b.email AS business_email,
    b.state AS business_state,
    b.gstin AS business_gstin,
    s.subscription_number,
    (
      SELECT p.transaction_id
      FROM invoice_payments ip
      JOIN payments p ON p.id = ip.payment_id
      WHERE ip.invoice_id = i.id
      ORDER BY ip.created_at DESC
      LIMIT 1
    ) AS payment_reference
  FROM invoices i
  JOIN businesses b ON b.id = i.business_id
  LEFT JOIN subscriptions s ON s.id = i.subscription_id
`;

function mapSettingsRow(row: QueryResultRow): InvoiceSettingsDto {
  return {
    id: String(row.id),
    platformBusinessName: String(row.platform_business_name),
    companyAddress: String(row.company_address),
    companyEmail: String(row.company_email),
    companyPhone: String(row.company_phone),
    companyGstin: row.company_gstin ? String(row.company_gstin) : null,
    companyState: String(row.company_state ?? 'Maharashtra'),
    companyLogoUrl: row.company_logo_url ? String(row.company_logo_url) : null,
    invoicePrefix: String(row.invoice_prefix),
    creditNotePrefix: String(row.credit_note_prefix),
    nextInvoiceSequence: Number(row.next_invoice_sequence ?? 1),
    nextCreditNoteSequence: Number(row.next_credit_note_sequence ?? 1),
    defaultCurrency: String(row.default_currency ?? 'INR'),
    defaultPaymentTermsDays: Number(row.default_payment_terms_days ?? 15),
    defaultTaxRate: toNumber(row.default_tax_rate ?? 18),
    bankDetails: row.bank_details ? String(row.bank_details) : null,
    paymentInstructions: row.payment_instructions ? String(row.payment_instructions) : null,
    invoiceFooter: String(row.invoice_footer ?? ''),
    termsAndConditions: String(row.terms_and_conditions ?? ''),
    authorizedSignatory: String(row.authorized_signatory ?? 'Authorized Signatory'),
    templateAccentColor: String(row.template_accent_color ?? '#2563EB'),
    updatedAt: toIso(row.updated_at),
  };
}

function mapInvoiceSummaryRow(row: QueryResultRow, now = new Date()): InvoiceSummaryDto {
  const storedStatus = (String(row.status) as InvoiceStatus) || 'DRAFT';
  const dueDate = row.due_date instanceof Date ? row.due_date : new Date(String(row.due_date));
  const balanceDue = toNumber(row.balance_due);
  const effectiveStatus = computeEffectiveStatus(storedStatus, balanceDue, dueDate, now);
  const { daysUntilDue, daysOverdue } =
    effectiveStatus === 'PAID' || effectiveStatus === 'CANCELLED' || effectiveStatus === 'DRAFT'
      ? { daysUntilDue: 0, daysOverdue: 0 }
      : deriveDaysDue(dueDate, now);

  return {
    id: String(row.id),
    invoiceNumber: String(row.invoice_number),
    businessId: String(row.business_id),
    businessName: String(row.business_name),
    businessEmail: String(row.business_email),
    businessState: String(row.business_state ?? ''),
    businessGstin: row.business_gstin ? String(row.business_gstin) : null,
    subscriptionId: row.subscription_id ? String(row.subscription_id) : null,
    subscriptionNumber: row.subscription_number ? String(row.subscription_number) : null,
    status: storedStatus,
    effectiveStatus,
    currency: row.currency ? String(row.currency) : 'INR',
    invoiceDate: toIso(row.invoice_date),
    dueDate: dueDate.toISOString(),
    billingPeriodStart: toNullableIso(row.billing_period_start),
    billingPeriodEnd: toNullableIso(row.billing_period_end),
    taxType: (String(row.tax_type) as TaxType) || 'CGST_SGST',
    subtotal: toNumber(row.subtotal),
    discountAmount: toNumber(row.discount_amount),
    taxableAmount: toNumber(row.taxable_amount),
    taxAmount: toNumber(row.tax_amount),
    cgstAmount: toNumber(row.cgst_amount),
    sgstAmount: toNumber(row.sgst_amount),
    igstAmount: toNumber(row.igst_amount),
    totalAmount: toNumber(row.total_amount),
    creditedAmount: toNumber(row.credited_amount),
    paidAmount: toNumber(row.paid_amount),
    balanceDue,
    daysUntilDue,
    daysOverdue,
    notes: row.notes ? String(row.notes) : null,
    termsAndConditions: row.terms_and_conditions ? String(row.terms_and_conditions) : null,
    pdfUrl: row.pdf_url ? String(row.pdf_url) : null,
    pdfGeneratedAt: toNullableIso(row.pdf_generated_at),
    issuedAt: toNullableIso(row.issued_at),
    paidAt: toNullableIso(row.paid_at),
    cancelledAt: toNullableIso(row.cancelled_at),
    cancellationReason: row.cancellation_reason ? String(row.cancellation_reason) : null,
    cancelledByEmail: row.cancelled_by_email ? String(row.cancelled_by_email) : null,
    lastEmailedAt: toNullableIso(row.last_emailed_at),
    emailSentCount: Number(row.email_sent_count ?? 0),
    reminderCount: Number(row.reminder_count ?? 0),
    lastReminderAt: toNullableIso(row.last_reminder_at),
    paymentReference: row.payment_reference ? String(row.payment_reference) : null,
    createdByEmail: row.created_by_email ? String(row.created_by_email) : null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapItemRow(row: QueryResultRow): InvoiceItemDto {
  return {
    id: String(row.id),
    invoiceId: String(row.invoice_id),
    name: String(row.name),
    description: row.description ? String(row.description) : null,
    quantity: toNumber(row.quantity),
    unitPrice: toNumber(row.unit_price),
    discountAmount: toNumber(row.discount_amount),
    taxRate: toNumber(row.tax_rate),
    taxAmount: toNumber(row.tax_amount),
    totalAmount: toNumber(row.total_amount),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function mapHistoryRow(row: QueryResultRow): InvoiceHistoryDto {
  return {
    id: String(row.id),
    invoiceId: String(row.invoice_id),
    ...(row.invoice_number ? { invoiceNumber: String(row.invoice_number) } : {}),
    ...(row.business_name ? { businessName: String(row.business_name) } : {}),
    eventType: String(row.event_type) as InvoiceHistoryEventType,
    description: String(row.description),
    previousValue:
      row.previous_value && typeof row.previous_value === 'object'
        ? (row.previous_value as Record<string, unknown>)
        : null,
    newValue:
      row.new_value && typeof row.new_value === 'object'
        ? (row.new_value as Record<string, unknown>)
        : null,
    performedBy: row.performed_by ? String(row.performed_by) : null,
    performedByEmail: row.performed_by_email ? String(row.performed_by_email) : null,
    createdAt: toIso(row.created_at),
  };
}

function mapPaymentRow(row: QueryResultRow): InvoicePaymentDto {
  return {
    id: String(row.id),
    invoiceId: String(row.invoice_id),
    paymentId: String(row.payment_id),
    transactionId: String(row.transaction_id),
    allocatedAmount: toNumber(row.allocated_amount),
    paymentMethod: row.payment_method ? String(row.payment_method) : null,
    reference: row.reference ? String(row.reference) : null,
    paymentStatus: String(row.payment_status),
    paidAt: toNullableIso(row.paid_at),
    recordedByEmail: row.recorded_by_email ? String(row.recorded_by_email) : null,
    notes: row.notes ? String(row.notes) : null,
    createdAt: toIso(row.created_at),
  };
}

function mapReminderRow(row: QueryResultRow): InvoiceReminderDto {
  return {
    id: String(row.id),
    invoiceId: String(row.invoice_id),
    ...(row.invoice_number ? { invoiceNumber: String(row.invoice_number) } : {}),
    ...(row.business_name ? { businessName: String(row.business_name) } : {}),
    recipientEmail: String(row.recipient_email),
    subject: String(row.subject),
    message: row.message ? String(row.message) : null,
    deliveryStatus: String(row.delivery_status),
    sentByEmail: row.sent_by_email ? String(row.sent_by_email) : null,
    sentAt: toIso(row.sent_at),
  };
}

function mapCreditNoteRow(row: QueryResultRow): CreditNoteDto {
  return {
    id: String(row.id),
    creditNoteNumber: String(row.credit_note_number),
    invoiceId: String(row.invoice_id),
    invoiceNumber: String(row.invoice_number),
    businessId: String(row.business_id),
    businessName: String(row.business_name),
    reason: String(row.reason),
    subtotal: toNumber(row.subtotal),
    taxAmount: toNumber(row.tax_amount),
    totalAmount: toNumber(row.total_amount),
    currency: String(row.currency ?? 'INR'),
    status: String(row.status) as CreditNoteStatus,
    issuedAt: toNullableIso(row.issued_at),
    createdByEmail: row.created_by_email ? String(row.created_by_email) : null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapCreditNoteItemRow(row: QueryResultRow): CreditNoteItemDto {
  return {
    id: String(row.id),
    creditNoteId: String(row.credit_note_id),
    description: String(row.description),
    quantity: toNumber(row.quantity),
    unitPrice: toNumber(row.unit_price),
    taxRate: toNumber(row.tax_rate),
    taxAmount: toNumber(row.tax_amount),
    totalAmount: toNumber(row.total_amount),
  };
}

export function createInvoiceRepository(pool: Pool | null) {
  function assertPool(): Pool {
    if (!pool) {
      throw new Error('PostgreSQL connection pool is required for Invoice Management APIs.');
    }
    return pool;
  }

  async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const pg = assertPool();
    const client = await pg.connect();
    try {
      await client.query('BEGIN');
      const res = await fn(client);
      await client.query('COMMIT');
      return res;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async function getSettings(executor?: QueryExecutor): Promise<InvoiceSettingsDto> {
    const db = executor ?? assertPool();
    const res = await db.query(`SELECT * FROM invoice_settings WHERE id = 'default' LIMIT 1`);
    if (!res.rows[0]) {
      await db.query(`INSERT INTO invoice_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING`);
      const retry = await db.query(`SELECT * FROM invoice_settings WHERE id = 'default' LIMIT 1`);
      return mapSettingsRow(retry.rows[0]);
    }
    return mapSettingsRow(res.rows[0]);
  }

  async function findBusinessSnapshot(
    businessId: string,
    executor?: QueryExecutor,
  ): Promise<InvoiceBusinessSnapshot | null> {
    const db = executor ?? assertPool();
    const res = await db.query(
      `SELECT id, name, email, phone, address, city, state, country, gstin FROM businesses WHERE id = $1 LIMIT 1`,
      [businessId],
    );
    const r = res.rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      name: String(r.name),
      email: String(r.email),
      phone: String(r.phone ?? ''),
      address: String(r.address ?? ''),
      city: String(r.city ?? ''),
      state: String(r.state ?? ''),
      country: String(r.country ?? 'India'),
      gstin: r.gstin ? String(r.gstin) : null,
    };
  }

  async function findInvoiceRow(id: string, executor?: QueryExecutor): Promise<QueryResultRow | null> {
    const db = executor ?? assertPool();
    const res = await db.query(`${INVOICE_BASE_SELECT} WHERE i.id = $1 LIMIT 1`, [id]);
    return res.rows[0] ?? null;
  }

  async function findInvoiceForUpdate(id: string, client: PoolClient): Promise<QueryResultRow | null> {
    const res = await client.query(`SELECT * FROM invoices WHERE id = $1 FOR UPDATE`, [id]);
    return res.rows[0] ?? null;
  }

  async function listInvoices(
    query: ListInvoicesQuery,
    forcedFilter?: 'DRAFT' | 'ISSUED' | 'PAID' | 'UNPAID' | 'PARTIALLY_PAID' | 'OVERDUE' | 'CANCELLED',
  ): Promise<{ invoices: InvoiceSummaryDto[]; total: number }> {
    const pg = assertPool();
    const now = new Date();
    const where: string[] = [];
    const params: unknown[] = [];

    const activeStatus = forcedFilter ?? (query.status !== 'ALL' ? query.status : undefined);
    if (activeStatus === 'DRAFT') {
      where.push(`i.status = 'DRAFT'`);
    } else if (activeStatus === 'CANCELLED') {
      where.push(`i.status = 'CANCELLED'`);
    } else if (activeStatus === 'PAID') {
      where.push(`i.status = 'PAID'`);
    } else if (activeStatus === 'ISSUED') {
      where.push(`i.status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE')`);
    } else if (activeStatus === 'PARTIALLY_PAID') {
      where.push(`i.status = 'PARTIALLY_PAID' AND i.balance_due > 0`);
    } else if (activeStatus === 'UNPAID') {
      where.push(`i.status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE') AND i.balance_due > 0`);
    } else if (activeStatus === 'OVERDUE') {
      params.push(now);
      where.push(
        `i.status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE') AND i.balance_due > 0 AND i.due_date < $${params.length}`,
      );
    }

    if (query.paymentStatus && query.paymentStatus !== 'ALL') {
      if (query.paymentStatus === 'PAID') {
        where.push(`i.status = 'PAID'`);
      } else if (query.paymentStatus === 'PARTIALLY_PAID') {
        where.push(`i.paid_amount > 0 AND i.balance_due > 0`);
      } else if (query.paymentStatus === 'UNPAID') {
        where.push(`i.paid_amount = 0 AND i.status NOT IN ('DRAFT', 'CANCELLED')`);
      }
    }

    if (query.businessId) {
      params.push(query.businessId);
      where.push(`i.business_id = $${params.length}`);
    }

    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      where.push(`(i.invoice_number ILIKE $${idx} OR b.name ILIKE $${idx} OR b.email ILIKE $${idx})`);
    }

    if (query.startDate) {
      params.push(new Date(query.startDate));
      where.push(`i.invoice_date >= $${params.length}`);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setUTCHours(23, 59, 59, 999);
      params.push(end);
      where.push(`i.invoice_date <= $${params.length}`);
    }

    if (query.billingPeriodStart) {
      params.push(new Date(query.billingPeriodStart));
      where.push(`i.billing_period_start >= $${params.length}`);
    }
    if (query.billingPeriodEnd) {
      const end = new Date(query.billingPeriodEnd);
      end.setUTCHours(23, 59, 59, 999);
      params.push(end);
      where.push(`i.billing_period_end <= $${params.length}`);
    }

    if (query.minAmount !== undefined) {
      params.push(query.minAmount);
      where.push(`i.total_amount >= $${params.length}`);
    }
    if (query.maxAmount !== undefined) {
      params.push(query.maxAmount);
      where.push(`i.total_amount <= $${params.length}`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const sortCol = SORT_MAP[query.sortBy] ?? 'i.created_at';
    const sortDir = query.sortOrder === 'asc' ? 'ASC' : 'DESC';
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM invoices i
        JOIN businesses b ON b.id = i.business_id
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        ${INVOICE_BASE_SELECT}
        ${whereSql}
        ORDER BY ${sortCol} ${sortDir}, i.created_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    return {
      invoices: rowsRes.rows.map((r) => mapInvoiceSummaryRow(r, now)),
      total: toNumber(countRes.rows[0]?.total ?? 0),
    };
  }

  async function listItems(invoiceId: string, executor?: QueryExecutor): Promise<InvoiceItemDto[]> {
    const db = executor ?? assertPool();
    const res = await db.query(
      `SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY sort_order ASC, created_at ASC`,
      [invoiceId],
    );
    return res.rows.map(mapItemRow);
  }

  async function listHistory(invoiceId: string): Promise<InvoiceHistoryDto[]> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT h.*, i.invoice_number, b.name AS business_name
      FROM invoice_history h
      JOIN invoices i ON i.id = h.invoice_id
      JOIN businesses b ON b.id = i.business_id
      WHERE h.invoice_id = $1
      ORDER BY h.created_at DESC
      `,
      [invoiceId],
    );
    return res.rows.map(mapHistoryRow);
  }

  async function listGlobalHistory(
    query: ListHistoryQuery,
  ): Promise<{ history: InvoiceHistoryDto[]; total: number }> {
    const pg = assertPool();
    const where: string[] = [];
    const params: unknown[] = [];

    if (query.eventType && query.eventType !== 'ALL') {
      params.push(query.eventType);
      where.push(`h.event_type = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      where.push(`(i.invoice_number ILIKE $${idx} OR b.name ILIKE $${idx} OR h.description ILIKE $${idx})`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM invoice_history h
        JOIN invoices i ON i.id = h.invoice_id
        JOIN businesses b ON b.id = i.business_id
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT h.*, i.invoice_number, b.name AS business_name
        FROM invoice_history h
        JOIN invoices i ON i.id = h.invoice_id
        JOIN businesses b ON b.id = i.business_id
        ${whereSql}
        ORDER BY h.created_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    return {
      history: rowsRes.rows.map(mapHistoryRow),
      total: toNumber(countRes.rows[0]?.total ?? 0),
    };
  }

  async function listPayments(invoiceId: string): Promise<InvoicePaymentDto[]> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT ip.*, p.transaction_id, p.status AS payment_status, p.paid_at
      FROM invoice_payments ip
      JOIN payments p ON p.id = ip.payment_id
      WHERE ip.invoice_id = $1
      ORDER BY ip.created_at DESC
      `,
      [invoiceId],
    );
    return res.rows.map(mapPaymentRow);
  }

  async function listRemindersByInvoice(invoiceId: string): Promise<InvoiceReminderDto[]> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT r.*, i.invoice_number, b.name AS business_name
      FROM invoice_reminders r
      JOIN invoices i ON i.id = r.invoice_id
      JOIN businesses b ON b.id = i.business_id
      WHERE r.invoice_id = $1
      ORDER BY r.sent_at DESC
      `,
      [invoiceId],
    );
    return res.rows.map(mapReminderRow);
  }

  async function listGlobalReminders(
    query: ListRemindersQuery,
  ): Promise<{ reminders: InvoiceReminderDto[]; total: number }> {
    const pg = assertPool();
    const where: string[] = [];
    const params: unknown[] = [];

    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      where.push(`(i.invoice_number ILIKE $${idx} OR b.name ILIKE $${idx} OR r.recipient_email ILIKE $${idx})`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM invoice_reminders r
        JOIN invoices i ON i.id = r.invoice_id
        JOIN businesses b ON b.id = i.business_id
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT r.*, i.invoice_number, b.name AS business_name
        FROM invoice_reminders r
        JOIN invoices i ON i.id = r.invoice_id
        JOIN businesses b ON b.id = i.business_id
        ${whereSql}
        ORDER BY r.sent_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    return {
      reminders: rowsRes.rows.map(mapReminderRow),
      total: toNumber(countRes.rows[0]?.total ?? 0),
    };
  }

  async function insertHistory(
    data: {
      invoiceId: string;
      eventType: InvoiceHistoryEventType;
      description: string;
      previousValue?: Record<string, unknown> | null;
      newValue?: Record<string, unknown> | null;
      performedBy?: string | null;
      performedByEmail?: string | null;
    },
    client: PoolClient | Pool,
  ): Promise<void> {
    await client.query(
      `
      INSERT INTO invoice_history (
        id, invoice_id, event_type, description,
        previous_value, new_value, performed_by, performed_by_email, created_at
      ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, NOW())
      `,
      [
        crypto.randomUUID(),
        data.invoiceId,
        data.eventType,
        data.description,
        data.previousValue ? JSON.stringify(data.previousValue) : null,
        data.newValue ? JSON.stringify(data.newValue) : null,
        data.performedBy ?? null,
        data.performedByEmail ?? null,
      ],
    );
  }

  async function insertAuditLog(
    data: {
      actorUserId: string;
      actorEmail: string;
      entityId: string;
      action: string;
      description: string;
      reason?: string | null;
    },
    client: PoolClient | Pool,
  ): Promise<void> {
    await client.query(
      `
      INSERT INTO audit_logs (
        id, actor_user_id, actor_email, entity_type, entity_id,
        action, description, reason, created_at
      ) VALUES ($1, $2, $3, 'INVOICE', $4, $5, $6, $7, NOW())
      `,
      [
        crypto.randomUUID(),
        data.actorUserId,
        data.actorEmail,
        data.entityId,
        data.action,
        data.description,
        data.reason ?? null,
      ],
    );
  }

  async function listCreditNotesByInvoice(invoiceId: string): Promise<CreditNoteDto[]> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT cn.*, i.invoice_number, b.name AS business_name
      FROM credit_notes cn
      JOIN invoices i ON i.id = cn.invoice_id
      JOIN businesses b ON b.id = cn.business_id
      WHERE cn.invoice_id = $1
      ORDER BY cn.created_at DESC
      `,
      [invoiceId],
    );
    return res.rows.map(mapCreditNoteRow);
  }

  async function findCreditNoteById(id: string): Promise<CreditNoteDto | null> {
    const pg = assertPool();
    const res = await pg.query(
      `
      SELECT cn.*, i.invoice_number, b.name AS business_name
      FROM credit_notes cn
      JOIN invoices i ON i.id = cn.invoice_id
      JOIN businesses b ON b.id = cn.business_id
      WHERE cn.id = $1
      LIMIT 1
      `,
      [id],
    );
    if (!res.rows[0]) return null;
    const itemsRes = await pg.query(
      `SELECT * FROM credit_note_items WHERE credit_note_id = $1 ORDER BY created_at ASC`,
      [id],
    );
    return {
      ...mapCreditNoteRow(res.rows[0]),
      items: itemsRes.rows.map(mapCreditNoteItemRow),
    };
  }

  async function listCreditNotes(
    query: ListCreditNotesQuery,
  ): Promise<{ creditNotes: CreditNoteDto[]; total: number }> {
    const pg = assertPool();
    const where: string[] = [];
    const params: unknown[] = [];

    if (query.status && query.status !== 'ALL') {
      params.push(query.status);
      where.push(`cn.status = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      const idx = params.length;
      where.push(`(cn.credit_note_number ILIKE $${idx} OR i.invoice_number ILIKE $${idx} OR b.name ILIKE $${idx})`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pg.query(
        `
        SELECT COUNT(*)::int AS total
        FROM credit_notes cn
        JOIN invoices i ON i.id = cn.invoice_id
        JOIN businesses b ON b.id = cn.business_id
        ${whereSql}
        `,
        params,
      ),
      pg.query(
        `
        SELECT cn.*, i.invoice_number, b.name AS business_name
        FROM credit_notes cn
        JOIN invoices i ON i.id = cn.invoice_id
        JOIN businesses b ON b.id = cn.business_id
        ${whereSql}
        ORDER BY cn.created_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, query.limit, offset],
      ),
    ]);

    return {
      creditNotes: rowsRes.rows.map(mapCreditNoteRow),
      total: toNumber(countRes.rows[0]?.total ?? 0),
    };
  }

  async function getDashboardStats() {
    const pg = assertPool();
    const now = new Date();
    const res = await pg.query(
      `
      SELECT
        COUNT(*)::int AS total_invoices,
        COALESCE(SUM(total_amount) FILTER (WHERE status <> 'CANCELLED'), 0) AS total_invoice_amount,
        COALESCE(SUM(paid_amount) FILTER (WHERE status <> 'CANCELLED'), 0) AS paid_amount,
        COALESCE(SUM(balance_due) FILTER (WHERE status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE') AND balance_due > 0), 0) AS unpaid_amount,
        COALESCE(SUM(balance_due) FILTER (WHERE status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE') AND balance_due > 0 AND due_date < $1), 0) AS overdue_amount,
        COUNT(*) FILTER (WHERE status = 'DRAFT')::int AS draft_invoices,
        COUNT(*) FILTER (WHERE status = 'ISSUED')::int AS issued_invoices,
        COUNT(*) FILTER (WHERE status = 'PAID')::int AS paid_invoices,
        COUNT(*) FILTER (WHERE status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE') AND balance_due > 0)::int AS unpaid_invoices,
        COUNT(*) FILTER (WHERE status = 'PARTIALLY_PAID' AND balance_due > 0)::int AS partially_paid_invoices,
        COUNT(*) FILTER (WHERE status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE') AND balance_due > 0 AND due_date < $1)::int AS overdue_invoices,
        COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled_invoices,
        COALESCE(SUM(total_amount) FILTER (WHERE status = 'DRAFT'), 0) AS draft_amount,
        COALESCE(SUM(total_amount) FILTER (WHERE status = 'CANCELLED'), 0) AS cancelled_amount,
        COALESCE(SUM(balance_due) FILTER (WHERE status = 'PARTIALLY_PAID' AND balance_due > 0), 0) AS partial_amount
      FROM invoices
      `,
      [now],
    );
    return res.rows[0] ?? {};
  }

  async function getRevenueSeries(months: number): Promise<InvoiceRevenuePointDto[]> {
    const pg = assertPool();
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));

    const res = await pg.query(
      `
      SELECT
        TO_CHAR(DATE_TRUNC('month', invoice_date), 'YYYY-MM') AS ym,
        COALESCE(SUM(total_amount) FILTER (WHERE status <> 'CANCELLED' AND status <> 'DRAFT'), 0) AS invoiced,
        COALESCE(SUM(paid_amount) FILTER (WHERE status <> 'CANCELLED'), 0) AS collected,
        COALESCE(SUM(balance_due) FILTER (WHERE status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE') AND balance_due > 0 AND due_date < NOW()), 0) AS overdue
      FROM invoices
      WHERE invoice_date >= $1
      GROUP BY ym
      ORDER BY ym ASC
      `,
      [start],
    );

    const byMonth = new Map<string, { invoiced: number; collected: number; overdue: number }>();
    for (const r of res.rows) {
      byMonth.set(String(r.ym), {
        invoiced: toNumber(r.invoiced),
        collected: toNumber(r.collected),
        overdue: toNumber(r.overdue),
      });
    }

    const series: InvoiceRevenuePointDto[] = [];
    for (let i = months - 1; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
      const vals = byMonth.get(ym) ?? { invoiced: 0, collected: 0, overdue: 0 };
      series.push({ label, month: ym, ...vals });
    }
    return series;
  }

  async function getDashboardRecent() {
    const pg = assertPool();
    const now = new Date();
    const in15 = new Date(now.getTime() + 15 * 86_400_000);

    const [recentRes, dueRes, overdueRes, actRes] = await Promise.all([
      pg.query(`${INVOICE_BASE_SELECT} ORDER BY i.created_at DESC LIMIT 6`),
      pg.query(
        `${INVOICE_BASE_SELECT}
         WHERE i.status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID') AND i.balance_due > 0
           AND i.due_date >= $1 AND i.due_date <= $2
         ORDER BY i.due_date ASC LIMIT 5`,
        [now, in15],
      ),
      pg.query(
        `${INVOICE_BASE_SELECT}
         WHERE i.status IN ('ISSUED', 'UNPAID', 'PARTIALLY_PAID', 'OVERDUE') AND i.balance_due > 0
           AND i.due_date < $1
         ORDER BY i.due_date ASC LIMIT 5`,
        [now],
      ),
      pg.query(
        `SELECT h.*, i.invoice_number, b.name AS business_name
         FROM invoice_history h
         JOIN invoices i ON i.id = h.invoice_id
         JOIN businesses b ON b.id = i.business_id
         ORDER BY h.created_at DESC LIMIT 8`,
      ),
    ]);

    return {
      recentInvoices: recentRes.rows.map((r) => mapInvoiceSummaryRow(r, now)),
      upcomingDueDates: dueRes.rows.map((r) => mapInvoiceSummaryRow(r, now)),
      overdueSummary: overdueRes.rows.map((r) => mapInvoiceSummaryRow(r, now)),
      recentActivities: actRes.rows.map(mapHistoryRow),
    };
  }

  async function buildSnapshot(
    settings: InvoiceSettingsDto,
    business: InvoiceBusinessSnapshot,
  ): Promise<InvoiceSnapshot> {
    return {
      platform: {
        businessName: settings.platformBusinessName,
        address: settings.companyAddress,
        email: settings.companyEmail,
        phone: settings.companyPhone,
        gstin: settings.companyGstin,
        state: settings.companyState,
        logoUrl: settings.companyLogoUrl,
        bankDetails: settings.bankDetails,
        paymentInstructions: settings.paymentInstructions,
        footer: settings.invoiceFooter,
        termsAndConditions: settings.termsAndConditions,
        authorizedSignatory: settings.authorizedSignatory,
        accentColor: settings.templateAccentColor,
      },
      business,
      capturedAt: new Date().toISOString(),
    };
  }

  async function recalculateInvoiceBalances(
    invoiceId: string,
    client: PoolClient,
  ): Promise<{ paidAmount: number; creditedAmount: number; balanceDue: number; nextStatus: InvoiceStatus }> {
    const invRes = await client.query(`SELECT status, total_amount, due_date FROM invoices WHERE id = $1 FOR UPDATE`, [invoiceId]);
    const inv = invRes.rows[0];
    const total = toNumber(inv.total_amount);

    const [payRes, cnRes] = await Promise.all([
      client.query(`SELECT COALESCE(SUM(allocated_amount), 0) AS paid FROM invoice_payments WHERE invoice_id = $1`, [invoiceId]),
      client.query(
        `SELECT COALESCE(SUM(total_amount), 0) AS credited FROM credit_notes WHERE invoice_id = $1 AND status IN ('ISSUED', 'APPLIED')`,
        [invoiceId],
      ),
    ]);

    const paidAmount = roundMoney(toNumber(payRes.rows[0]?.paid));
    const creditedAmount = roundMoney(toNumber(cnRes.rows[0]?.credited));
    const balanceDue = roundMoney(Math.max(0, total - creditedAmount - paidAmount));

    const currentStatus = String(inv.status) as InvoiceStatus;
    let nextStatus = currentStatus;
    if (currentStatus !== 'DRAFT' && currentStatus !== 'CANCELLED') {
      if (balanceDue <= 0) {
        nextStatus = 'PAID';
      } else if (paidAmount > 0) {
        nextStatus = 'PARTIALLY_PAID';
      } else {
        nextStatus = 'UNPAID';
      }
    }

    await client.query(
      `
      UPDATE invoices SET
        paid_amount = $1,
        credited_amount = $2,
        balance_due = $3,
        status = $4::varchar,
        paid_at = CASE WHEN $4::varchar = 'PAID' AND paid_at IS NULL THEN NOW() ELSE paid_at END,
        updated_at = NOW()
      WHERE id = $5
      `,
      [paidAmount, creditedAmount, balanceDue, nextStatus, invoiceId],
    );

    return { paidAmount, creditedAmount, balanceDue, nextStatus };
  }

  return {
    assertPool,
    withTransaction,
    getSettings,
    findBusinessSnapshot,
    findInvoiceRow,
    findInvoiceForUpdate,
    mapInvoiceSummaryRow,
    listInvoices,
    listItems,
    listHistory,
    listGlobalHistory,
    listPayments,
    listRemindersByInvoice,
    listGlobalReminders,
    insertHistory,
    insertAuditLog,
    listCreditNotesByInvoice,
    findCreditNoteById,
    listCreditNotes,
    getDashboardStats,
    getRevenueSeries,
    getDashboardRecent,
    buildSnapshot,
    recalculateInvoiceBalances,
  };
}
