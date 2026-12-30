import crypto from 'crypto';
import type { Pool } from 'pg';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/app-error';
import type { AuthenticatedContext } from '../auth/types/auth.types';
import { createInvoiceRepository } from './invoice.repository';
import {
  notifyInvoiceGenerated,
  notifyPaymentSuccess,
} from '../notifications/notification-events.service';
import type {
  CreditNoteDto,
  CreditNoteListResponseDto,
  InvoiceDashboardRecentDto,
  InvoiceDashboardStatsDto,
  InvoiceDetailsDto,
  InvoiceHistoryDto,
  InvoiceHistoryListResponseDto,
  InvoiceListResponseDto,
  InvoicePaymentDto,
  InvoicePaymentSummaryDto,
  InvoiceReminderDto,
  InvoiceReminderListResponseDto,
  InvoiceRevenuePointDto,
  InvoiceSettingsDto,
  InvoiceSnapshot,
  InvoiceStatus,
} from './invoice.types';
import { formatCurrency, formatShortDate, isPgUniqueViolation, roundMoney, toNumber } from './invoice.utils';
import type {
  CancelInvoiceInput,
  CreateCreditNoteInput,
  CreateInvoiceInput,
  ListCreditNotesQuery,
  ListHistoryQuery,
  ListInvoicesQuery,
  ListRemindersQuery,
  RecordPaymentLinkInput,
  SendInvoiceEmailInput,
  SendReminderInput,
  UpdateInvoiceInput,
  UpdateInvoiceSettingsInput,
} from './invoice.validation';
import {
  calculateCreditNoteTotals,
  calculateInvoiceTotals,
  resolveTaxType,
} from './services/invoice-calculation.service';
import { buildInvoiceEmailHtml, sendInvoiceEmailViaBrevo } from './services/invoice-email.service';
import { syncInvoiceReminders } from '../notifications/reminder-scheduler';
import { allocateCreditNoteNumber, allocateInvoiceNumber } from './services/invoice-number.service';
import { generateAndStoreInvoicePdf } from './services/invoice-pdf.service';
import { dispatchPaymentReminderEmail } from './services/invoice-reminder.service';

/** Compares calendar days, so an invoice may be due on the day it is raised. */
function assertDueDateNotBeforeInvoiceDate(dueDate: Date, invoiceDate: Date): void {
  if (dueDate.toISOString().slice(0, 10) < invoiceDate.toISOString().slice(0, 10)) {
    throw new BadRequestError('Due date cannot be earlier than the invoice date.', 'INVALID_DUE_DATE');
  }
}

function buildPagination(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1),
  };
}

export function createInvoiceService(pool: Pool | null) {
  const repo = createInvoiceRepository(pool);

  async function getDashboardStats(): Promise<InvoiceDashboardStatsDto> {
    const r = await repo.getDashboardStats();
    const totalInvoices = toNumber(r.total_invoices);
    const totalInvoiceAmount = toNumber(r.total_invoice_amount);
    const paidAmount = toNumber(r.paid_amount);
    const unpaidAmount = toNumber(r.unpaid_amount);
    const overdueAmount = toNumber(r.overdue_amount);
    const draftInvoices = toNumber(r.draft_invoices);
    const issuedInvoices = toNumber(r.issued_invoices);
    const paidInvoices = toNumber(r.paid_invoices);
    const unpaidInvoices = toNumber(r.unpaid_invoices);
    const partiallyPaidInvoices = toNumber(r.partially_paid_invoices);
    const overdueInvoices = toNumber(r.overdue_invoices);
    const cancelledInvoices = toNumber(r.cancelled_invoices);

    const statusRows: Array<{ status: InvoiceStatus; label: string; count: number; amount: number }> = [
      { status: 'PAID', label: 'Paid', count: paidInvoices, amount: paidAmount },
      { status: 'UNPAID', label: 'Unpaid', count: unpaidInvoices, amount: unpaidAmount },
      { status: 'PARTIALLY_PAID', label: 'Partially Paid', count: partiallyPaidInvoices, amount: toNumber(r.partial_amount) },
      { status: 'OVERDUE', label: 'Overdue', count: overdueInvoices, amount: overdueAmount },
      { status: 'DRAFT', label: 'Draft', count: draftInvoices, amount: toNumber(r.draft_amount) },
      { status: 'CANCELLED', label: 'Cancelled', count: cancelledInvoices, amount: toNumber(r.cancelled_amount) },
    ];

    const settings = await repo.getSettings();
    return {
      totalInvoices,
      totalInvoiceAmount,
      paidAmount,
      unpaidAmount,
      overdueAmount,
      draftInvoices,
      issuedInvoices,
      paidInvoices,
      unpaidInvoices,
      partiallyPaidInvoices,
      overdueInvoices,
      cancelledInvoices,
      currency: settings.defaultCurrency || 'INR',
      statusDistribution: statusRows.map((row) => ({
        ...row,
        percentage: totalInvoices > 0 ? Math.round((row.count / totalInvoices) * 1000) / 10 : 0,
      })),
    };
  }

  async function getDashboardRevenue(months = 12): Promise<InvoiceRevenuePointDto[]> {
    return repo.getRevenueSeries(months);
  }

  async function getDashboardRecent(): Promise<InvoiceDashboardRecentDto> {
    return repo.getDashboardRecent();
  }

  async function listInvoices(
    query: ListInvoicesQuery,
    forcedFilter?: 'DRAFT' | 'ISSUED' | 'PAID' | 'UNPAID' | 'PARTIALLY_PAID' | 'OVERDUE' | 'CANCELLED',
  ): Promise<InvoiceListResponseDto> {
    const { invoices, total } = await repo.listInvoices(query, forcedFilter);
    return {
      invoices,
      pagination: buildPagination(query.page, query.limit, total),
    };
  }

  async function getInvoiceDetails(id: string): Promise<InvoiceDetailsDto> {
    const row = await repo.findInvoiceRow(id);
    if (!row) {
      throw new NotFoundError('Invoice not found.', 'INVOICE_NOT_FOUND');
    }

    const invoice = repo.mapInvoiceSummaryRow(row);
    const snapshot =
      row.snapshot && typeof row.snapshot === 'object' ? (row.snapshot as InvoiceSnapshot) : null;

    const [business, items, payments, history, reminders, creditNotes] = await Promise.all([
      repo.findBusinessSnapshot(invoice.businessId),
      repo.listItems(id),
      repo.listPayments(id),
      repo.listHistory(id),
      repo.listRemindersByInvoice(id),
      repo.listCreditNotesByInvoice(id),
    ]);

    if (!business) {
      throw new NotFoundError('Associated business not found.', 'BUSINESS_NOT_FOUND');
    }

    return {
      invoice,
      business: snapshot?.business ?? business,
      snapshot,
      items,
      payments,
      history,
      reminders,
      creditNotes,
    };
  }

  async function createInvoice(
    input: CreateInvoiceInput,
    actor: AuthenticatedContext,
  ): Promise<InvoiceDetailsDto> {
    const invoiceId = crypto.randomUUID();

    try {
      await repo.withTransaction(async (client) => {
        const business = await repo.findBusinessSnapshot(input.businessId, client);
        if (!business) {
          throw new NotFoundError('Selected business not found.', 'BUSINESS_NOT_FOUND');
        }

        if (input.subscriptionId) {
          const subRes = await client.query(
            'SELECT id, business_id FROM subscriptions WHERE id = $1 LIMIT 1',
            [input.subscriptionId],
          );
          if (!subRes.rows[0]) {
            throw new NotFoundError('Selected subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
          }
          if (String(subRes.rows[0].business_id) !== input.businessId) {
            throw new BadRequestError(
              'Selected subscription does not belong to the chosen business.',
              'SUBSCRIPTION_BUSINESS_MISMATCH',
            );
          }
        }

        if (input.billingEventKey) {
          const dup = await client.query(
            'SELECT id FROM invoices WHERE billing_event_key = $1 LIMIT 1',
            [input.billingEventKey],
          );
          if (dup.rows[0]) {
            throw new ConflictError(
              'An invoice has already been generated for this billing event.',
              'DUPLICATE_BILLING_EVENT',
            );
          }
        }

        const settings = await repo.getSettings(client);
        const invoiceNumber = await allocateInvoiceNumber(client);
        const taxType = resolveTaxType(settings.companyState, business.state, input.taxType);
        const totals = calculateInvoiceTotals(input.items, taxType, input.invoiceDiscountAmount ?? 0);

        const invoiceDate = input.invoiceDate ? new Date(input.invoiceDate) : new Date();
        const dueDate = input.dueDate
          ? new Date(input.dueDate)
          : new Date(invoiceDate.getTime() + settings.defaultPaymentTermsDays * 86_400_000);
        assertDueDateNotBeforeInvoiceDate(dueDate, invoiceDate);

        const currency = (input.currency || settings.defaultCurrency || 'INR').toUpperCase();
        const status: InvoiceStatus = input.issueImmediately ? 'UNPAID' : 'DRAFT';
        const snapshot = input.issueImmediately ? await repo.buildSnapshot(settings, business) : null;

        await client.query(
          `
          INSERT INTO invoices (
            id, invoice_number, business_id, subscription_id, billing_event_key,
            status, currency, invoice_date, due_date,
            billing_period_start, billing_period_end,
            tax_type, subtotal, discount_amount, taxable_amount,
            tax_amount, cgst_amount, sgst_amount, igst_amount,
            total_amount, credited_amount, paid_amount, balance_due,
            notes, terms_and_conditions, snapshot,
            issued_at, created_by, created_by_email, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9,
            $10, $11,
            $12, $13, $14, $15,
            $16, $17, $18, $19,
            $20, 0, 0, $20,
            $21, $22, $23::jsonb,
            $24, $25, $26, NOW(), NOW()
          )
          `,
          [
            invoiceId,
            invoiceNumber,
            input.businessId,
            input.subscriptionId ?? null,
            input.billingEventKey ?? null,
            status,
            currency,
            invoiceDate,
            dueDate,
            input.billingPeriodStart ? new Date(input.billingPeriodStart) : null,
            input.billingPeriodEnd ? new Date(input.billingPeriodEnd) : null,
            totals.taxType,
            totals.subtotal,
            totals.discountAmount,
            totals.taxableAmount,
            totals.taxAmount,
            totals.cgstAmount,
            totals.sgstAmount,
            totals.igstAmount,
            totals.totalAmount,
            input.notes ?? null,
            input.termsAndConditions ?? settings.termsAndConditions,
            snapshot ? JSON.stringify(snapshot) : null,
            input.issueImmediately ? new Date() : null,
            actor.userId,
            actor.email,
          ],
        );

        for (const item of totals.items) {
          await client.query(
            `
            INSERT INTO invoice_items (
              id, invoice_id, name, description,
              quantity, unit_price, discount_amount,
              tax_rate, tax_amount, total_amount, sort_order, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
            `,
            [
              crypto.randomUUID(),
              invoiceId,
              item.name,
              item.description,
              item.quantity,
              item.unitPrice,
              item.discountAmount,
              item.taxRate,
              item.taxAmount,
              item.totalAmount,
              item.sortOrder,
            ],
          );
        }

        await repo.insertHistory(
          {
            invoiceId,
            eventType: 'CREATED',
            description: `Created platform invoice ${invoiceNumber} for "${business.name}" (${formatCurrency(totals.totalAmount, currency)}).`,
            newValue: {
              invoiceNumber,
              status,
              totalAmount: totals.totalAmount,
              taxType: totals.taxType,
            },
            performedBy: actor.userId,
            performedByEmail: actor.email,
          },
          client,
        );

        if (input.issueImmediately) {
          await repo.insertHistory(
            {
              invoiceId,
              eventType: 'ISSUED',
              description: `Issued invoice ${invoiceNumber} with immutable billing snapshot.`,
              previousValue: { status: 'DRAFT' },
              newValue: { status: 'UNPAID', issuedAt: new Date().toISOString() },
              performedBy: actor.userId,
              performedByEmail: actor.email,
            },
            client,
          );
        }

        await repo.insertAuditLog(
          {
            actorUserId: actor.userId,
            actorEmail: actor.email,
            entityId: invoiceId,
            action: 'INVOICE_CREATED',
            description: `Created invoice ${invoiceNumber} (${status}) for ${business.name}.`,
          },
          client,
        );
      });
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new ConflictError(
          'Invoice number or billing event key already exists.',
          'INVOICE_CONFLICT',
        );
      }
      throw err;
    }

    const created = await getInvoiceDetails(invoiceId);
    if (input.issueImmediately) announceIssuedInvoice(created);
    return created;
  }

  function announceIssuedInvoice(details: InvoiceDetailsDto): void {
    void notifyInvoiceGenerated({
      invoiceId: details.invoice.id,
      invoiceNumber: details.invoice.invoiceNumber,
      businessName: details.business.name,
      businessEmail: details.business.email,
      totalAmount: details.invoice.totalAmount,
      currency: details.invoice.currency,
      dueDate: details.invoice.dueDate,
    });
    void syncInvoiceReminders(details.invoice.id, { pool });
  }

  async function updateDraftInvoice(
    id: string,
    input: UpdateInvoiceInput,
    actor: AuthenticatedContext,
  ): Promise<InvoiceDetailsDto> {
    await repo.withTransaction(async (client) => {
      const existing = await repo.findInvoiceForUpdate(id, client);
      if (!existing) {
        throw new NotFoundError('Invoice not found.', 'INVOICE_NOT_FOUND');
      }
      if (String(existing.status) !== 'DRAFT') {
        throw new BadRequestError(
          'Only DRAFT invoices can be edited. Finalized invoices are immutable.',
          'INVOICE_NOT_EDITABLE',
        );
      }

      if (input.dueDate) {
        assertDueDateNotBeforeInvoiceDate(
          new Date(input.dueDate),
          new Date(existing.invoice_date as string | Date),
        );
      }

      const currentItems = await repo.listItems(id, client);
      // The stored discount is line discounts plus the invoice-level discount.
      // Keep the invoice-level part when the caller does not send a new one.
      const currentLineDiscount = currentItems.reduce((sum, it) => sum + it.discountAmount, 0);
      const currentInvoiceDiscount = roundMoney(
        Math.max(0, toNumber(existing.discount_amount) - currentLineDiscount),
      );
      const nextItemsRaw =
        input.items ??
        currentItems.map((it) => ({
          name: it.name,
          description: it.description ?? '',
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          discountAmount: it.discountAmount,
          taxRate: it.taxRate,
        }));

      const nextTaxType = (input.taxType ?? String(existing.tax_type)) as 'CGST_SGST' | 'IGST' | 'NONE';
      const totals = calculateInvoiceTotals(
        nextItemsRaw,
        nextTaxType,
        input.invoiceDiscountAmount ?? currentInvoiceDiscount,
      );

      await client.query(
        `
        UPDATE invoices SET
          due_date = COALESCE($1, due_date),
          billing_period_start = COALESCE($2, billing_period_start),
          billing_period_end = COALESCE($3, billing_period_end),
          tax_type = $4,
          subtotal = $5,
          discount_amount = $6,
          taxable_amount = $7,
          tax_amount = $8,
          cgst_amount = $9,
          sgst_amount = $10,
          igst_amount = $11,
          total_amount = $12,
          balance_due = $12,
          notes = CASE WHEN $13::boolean THEN $14 ELSE notes END,
          terms_and_conditions = CASE WHEN $15::boolean THEN $16 ELSE terms_and_conditions END,
          updated_at = NOW()
        WHERE id = $17
        `,
        [
          input.dueDate ? new Date(input.dueDate) : null,
          input.billingPeriodStart ? new Date(input.billingPeriodStart) : null,
          input.billingPeriodEnd ? new Date(input.billingPeriodEnd) : null,
          totals.taxType,
          totals.subtotal,
          totals.discountAmount,
          totals.taxableAmount,
          totals.taxAmount,
          totals.cgstAmount,
          totals.sgstAmount,
          totals.igstAmount,
          totals.totalAmount,
          input.notes !== undefined,
          input.notes ?? null,
          input.termsAndConditions !== undefined,
          input.termsAndConditions ?? null,
          id,
        ],
      );

      if (input.items) {
        await client.query('DELETE FROM invoice_items WHERE invoice_id = $1', [id]);
        for (const item of totals.items) {
          await client.query(
            `
            INSERT INTO invoice_items (
              id, invoice_id, name, description,
              quantity, unit_price, discount_amount,
              tax_rate, tax_amount, total_amount, sort_order, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
            `,
            [
              crypto.randomUUID(),
              id,
              item.name,
              item.description,
              item.quantity,
              item.unitPrice,
              item.discountAmount,
              item.taxRate,
              item.taxAmount,
              item.totalAmount,
              item.sortOrder,
            ],
          );
        }
      }

      await repo.insertHistory(
        {
          invoiceId: id,
          eventType: 'UPDATED',
          description: `Updated draft invoice ${String(existing.invoice_number)}.`,
          previousValue: { totalAmount: toNumber(existing.total_amount) },
          newValue: { totalAmount: totals.totalAmount },
          performedBy: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );
    });

    return getInvoiceDetails(id);
  }

  async function deleteDraftInvoice(id: string, actor: AuthenticatedContext): Promise<void> {
    await repo.withTransaction(async (client) => {
      const existing = await repo.findInvoiceForUpdate(id, client);
      if (!existing) {
        throw new NotFoundError('Invoice not found.', 'INVOICE_NOT_FOUND');
      }
      if (String(existing.status) !== 'DRAFT') {
        throw new BadRequestError(
          'Only DRAFT invoices can be deleted. Issued invoices must be cancelled instead.',
          'ONLY_DRAFT_DELETABLE',
        );
      }

      await client.query('DELETE FROM invoices WHERE id = $1', [id]);
      await repo.insertAuditLog(
        {
          actorUserId: actor.userId,
          actorEmail: actor.email,
          entityId: id,
          action: 'INVOICE_DRAFT_DELETED',
          description: `Deleted draft invoice ${String(existing.invoice_number)}.`,
        },
        client,
      );
    });
  }

  async function issueInvoice(id: string, actor: AuthenticatedContext): Promise<InvoiceDetailsDto> {
    await repo.withTransaction(async (client) => {
      const existing = await repo.findInvoiceForUpdate(id, client);
      if (!existing) {
        throw new NotFoundError('Invoice not found.', 'INVOICE_NOT_FOUND');
      }
      if (String(existing.status) !== 'DRAFT') {
        throw new ConflictError('Only DRAFT invoices can be issued.', 'INVOICE_ALREADY_ISSUED');
      }

      const business = await repo.findBusinessSnapshot(String(existing.business_id), client);
      if (!business) {
        throw new NotFoundError('Associated business not found.', 'BUSINESS_NOT_FOUND');
      }
      const settings = await repo.getSettings(client);
      const snapshot = await repo.buildSnapshot(settings, business);

      await client.query(
        `
        UPDATE invoices SET
          status = 'UNPAID',
          issued_at = NOW(),
          snapshot = $1::jsonb,
          terms_and_conditions = COALESCE(terms_and_conditions, $2),
          updated_at = NOW()
        WHERE id = $3
        `,
        [JSON.stringify(snapshot), settings.termsAndConditions, id],
      );

      await repo.insertHistory(
        {
          invoiceId: id,
          eventType: 'ISSUED',
          description: `Issued invoice ${String(existing.invoice_number)} and locked immutable billing snapshot.`,
          previousValue: { status: 'DRAFT' },
          newValue: { status: 'UNPAID' },
          performedBy: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );

      await repo.insertAuditLog(
        {
          actorUserId: actor.userId,
          actorEmail: actor.email,
          entityId: id,
          action: 'INVOICE_ISSUED',
          description: `Issued invoice ${String(existing.invoice_number)}.`,
        },
        client,
      );
    });

    const issued = await getInvoiceDetails(id);
    announceIssuedInvoice(issued);
    return issued;
  }

  async function cancelInvoice(
    id: string,
    input: CancelInvoiceInput,
    actor: AuthenticatedContext,
  ): Promise<InvoiceDetailsDto> {
    await repo.withTransaction(async (client) => {
      const existing = await repo.findInvoiceForUpdate(id, client);
      if (!existing) {
        throw new NotFoundError('Invoice not found.', 'INVOICE_NOT_FOUND');
      }
      const prevStatus = String(existing.status) as InvoiceStatus;
      if (prevStatus === 'CANCELLED') {
        throw new ConflictError('Invoice is already cancelled.', 'INVOICE_ALREADY_CANCELLED');
      }
      if (prevStatus === 'PAID') {
        throw new BadRequestError(
          'Paid invoices cannot be cancelled. Create a Credit Note instead.',
          'PAID_INVOICE_CANNOT_CANCEL',
        );
      }

      await client.query(
        `
        UPDATE invoices SET
          status = 'CANCELLED',
          balance_due = 0,
          cancelled_at = NOW(),
          cancellation_reason = $1,
          cancelled_by = $2,
          cancelled_by_email = $3,
          updated_at = NOW()
        WHERE id = $4
        `,
        [input.reason, actor.userId, actor.email, id],
      );

      await repo.insertHistory(
        {
          invoiceId: id,
          eventType: 'CANCELLED',
          description: `Cancelled invoice ${String(existing.invoice_number)}. Reason: ${input.reason}`,
          previousValue: { status: prevStatus },
          newValue: { status: 'CANCELLED', reason: input.reason },
          performedBy: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );

      await repo.insertAuditLog(
        {
          actorUserId: actor.userId,
          actorEmail: actor.email,
          entityId: id,
          action: 'INVOICE_CANCELLED',
          description: `Cancelled invoice ${String(existing.invoice_number)}.`,
          reason: input.reason,
        },
        client,
      );
    });

    void syncInvoiceReminders(id, { pool });
    return getInvoiceDetails(id);
  }

  async function generatePdf(id: string, actor: AuthenticatedContext) {
    const details = await getInvoiceDetails(id);
    const { pdfUrl, buffer } = await generateAndStoreInvoicePdf(details);
    const pg = repo.assertPool();

    await pg.query(
      `UPDATE invoices SET pdf_url = $1, pdf_generated_at = NOW(), updated_at = NOW() WHERE id = $2`,
      [pdfUrl, id],
    );

    await repo.insertHistory(
      {
        invoiceId: id,
        eventType: 'PDF_GENERATED',
        description: `Generated PDF for invoice ${details.invoice.invoiceNumber}.`,
        newValue: { pdfUrl, sizeBytes: buffer.length },
        performedBy: actor.userId,
        performedByEmail: actor.email,
      },
      pg,
    );

    return {
      pdfUrl,
      filename: `${details.invoice.invoiceNumber}.pdf`,
      sizeBytes: buffer.length,
      buffer,
    };
  }

  async function sendInvoiceEmail(
    id: string,
    input: SendInvoiceEmailInput,
    actor: AuthenticatedContext,
    isResend = false,
  ) {
    const details = await getInvoiceDetails(id);
    if (details.invoice.status === 'DRAFT' || details.invoice.status === 'CANCELLED') {
      throw new BadRequestError(
        `A ${details.invoice.status.toLowerCase()} invoice cannot be emailed.`,
        'INVOICE_EMAIL_NOT_ALLOWED',
      );
    }
    const recipientEmail = input.recipientEmail || details.business.email;
    const { buffer } = await generateAndStoreInvoicePdf(details);

    const subject =
      input.subject ||
      `${isResend ? 'Reminder: ' : ''}Invoice ${details.invoice.invoiceNumber} from BillSphere`;
    const htmlContent = buildInvoiceEmailHtml({
      businessName: details.business.name,
      invoiceNumber: details.invoice.invoiceNumber,
      totalAmountFormatted: formatCurrency(details.invoice.balanceDue, details.invoice.currency),
      dueDateFormatted: formatShortDate(details.invoice.dueDate),
      message: input.message,
    });

    const result = await sendInvoiceEmailViaBrevo({
      toEmail: recipientEmail,
      toName: details.business.name,
      subject,
      htmlContent,
      notificationType: 'INVOICE_EMAIL',
      invoiceId: id,
      invoiceNumber: details.invoice.invoiceNumber,
      metadata: {
        invoiceId: id,
        invoiceNumber: details.invoice.invoiceNumber,
        isResend,
        balanceDue: details.invoice.balanceDue,
        currency: details.invoice.currency,
      },
      attachment: {
        filename: `${details.invoice.invoiceNumber}.pdf`,
        contentBase64: buffer.toString('base64'),
        contentType: 'application/pdf',
      },
    });

    const pg = repo.assertPool();
    // Count only emails that were sent or queued for sending.
    if (result.status === 'SENT' || result.status === 'QUEUED') {
      await pg.query(
        `UPDATE invoices SET last_emailed_at = NOW(), email_sent_count = email_sent_count + 1, updated_at = NOW() WHERE id = $1`,
        [id],
      );
    }

    await repo.insertHistory(
      {
        invoiceId: id,
        eventType: isResend ? 'RESENT' : 'EMAILED',
        description: `${isResend ? 'Resent' : 'Emailed'} invoice ${details.invoice.invoiceNumber} to ${recipientEmail} (${result.status}).`,
        newValue: {
          recipientEmail,
          deliveryStatus: result.status,
          ...(result.notificationId ? { notificationId: result.notificationId } : {}),
          ...(result.jobId ? { bullmqJobId: result.jobId } : {}),
        },
        performedBy: actor.userId,
        performedByEmail: actor.email,
      },
      pg,
    );

    return {
      recipientEmail,
      subject,
      deliveryStatus: result.status,
      delivered: result.delivered,
      ...(result.notificationId ? { notificationId: result.notificationId } : {}),
      ...(result.jobId ? { jobId: result.jobId } : {}),
    };
  }

  async function sendReminder(
    id: string,
    input: SendReminderInput,
    actor: AuthenticatedContext,
  ): Promise<InvoiceReminderDto> {
    const details = await getInvoiceDetails(id);
    if (['DRAFT', 'PAID', 'CANCELLED'].includes(details.invoice.status)) {
      throw new BadRequestError(
        `Cannot send a payment reminder for a ${details.invoice.status.toLowerCase()} invoice.`,
        'REMINDER_NOT_ALLOWED',
      );
    }

    const recipientEmail = input.recipientEmail || details.business.email;
    const reminderId = crypto.randomUUID();
    const pg = repo.assertPool();
    const amountText = formatCurrency(details.invoice.balanceDue, details.invoice.currency);
    const initialSubject =
      input.subject ||
      `Payment Reminder: Invoice ${details.invoice.invoiceNumber} (${amountText} due)`;

    // Create the reminder row first so the BullMQ worker can sync its status (QUEUED → SENT / FAILED)
    await pg.query(
      `
      INSERT INTO invoice_reminders (
        id, invoice_id, recipient_email, subject, message,
        delivery_status, sent_by, sent_by_email, sent_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      `,
      [
        reminderId,
        id,
        recipientEmail,
        initialSubject,
        input.message ?? null,
        'QUEUED',
        actor.userId,
        actor.email,
      ],
    );

    const dispatch = await dispatchPaymentReminderEmail({
      invoice: details.invoice,
      recipientEmail,
      reminderId,
      subject: initialSubject,
      message: input.message,
    });

    if (dispatch.deliveryStatus !== 'QUEUED') {
      await pg.query(
        `UPDATE invoice_reminders SET delivery_status = $2 WHERE id = $1`,
        [reminderId, dispatch.deliveryStatus],
      );
    }

    await pg.query(
      `UPDATE invoices SET reminder_count = reminder_count + 1, last_reminder_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [id],
    );

    await repo.insertHistory(
      {
        invoiceId: id,
        eventType: 'REMINDER_SENT',
        description: `Sent payment reminder to ${recipientEmail} (${dispatch.deliveryStatus}).`,
        newValue: {
          recipientEmail,
          deliveryStatus: dispatch.deliveryStatus,
          ...(dispatch.notificationId ? { notificationId: dispatch.notificationId } : {}),
          ...(dispatch.jobId ? { bullmqJobId: dispatch.jobId } : {}),
        },
        performedBy: actor.userId,
        performedByEmail: actor.email,
      },
      pg,
    );

    return {
      id: reminderId,
      invoiceId: id,
      invoiceNumber: details.invoice.invoiceNumber,
      businessName: details.business.name,
      recipientEmail,
      subject: dispatch.subject,
      message: input.message ?? null,
      deliveryStatus: dispatch.deliveryStatus,
      sentByEmail: actor.email,
      sentAt: new Date().toISOString(),
    };
  }

  async function recordVerifiedPaymentLink(
    id: string,
    input: RecordPaymentLinkInput,
    actor: AuthenticatedContext,
  ): Promise<InvoiceDetailsDto> {
    await repo.withTransaction(async (client) => {
      const inv = await repo.findInvoiceForUpdate(id, client);
      if (!inv) {
        throw new NotFoundError('Invoice not found.', 'INVOICE_NOT_FOUND');
      }
      if (String(inv.status) === 'DRAFT' || String(inv.status) === 'CANCELLED') {
        throw new BadRequestError(
          'Payments can only be linked to issued, unpaid, or partially paid invoices.',
          'INVOICE_PAYMENT_NOT_ALLOWED',
        );
      }

      // Locked so two invoices cannot claim the same money at once.
      const payRes = await client.query(`SELECT * FROM payments WHERE id = $1 FOR UPDATE`, [input.paymentId]);
      const payment = payRes.rows[0];
      if (!payment) {
        throw new NotFoundError('Payment record not found in Payments module.', 'PAYMENT_NOT_FOUND');
      }
      if (String(payment.business_id) !== String(inv.business_id)) {
        throw new BadRequestError(
          'Payment belongs to a different business than this invoice.',
          'PAYMENT_BUSINESS_MISMATCH',
        );
      }
      if (String(payment.status) !== 'SUCCESS') {
        throw new BadRequestError(
          `Payment status is ${String(payment.status)}. Only verified SUCCESS payments can be allocated.`,
          'PAYMENT_NOT_VERIFIED',
        );
      }

      const existingLink = await client.query(
        `SELECT id FROM invoice_payments WHERE invoice_id = $1 AND payment_id = $2 LIMIT 1`,
        [id, input.paymentId],
      );
      if (existingLink.rows[0]) {
        throw new ConflictError('This payment is already linked to this invoice.', 'DUPLICATE_PAYMENT_LINK');
      }

      if (String(payment.currency) !== String(inv.currency)) {
        throw new BadRequestError(
          `Payment currency (${String(payment.currency)}) does not match invoice currency (${String(inv.currency)}).`,
          'PAYMENT_CURRENCY_MISMATCH',
        );
      }

      const usedRes = await client.query(
        `SELECT COALESCE(SUM(allocated_amount), 0) AS used FROM invoice_payments WHERE payment_id = $1`,
        [input.paymentId],
      );
      const available = roundMoney(
        toNumber(payment.amount) - toNumber(payment.refunded_amount) - toNumber(usedRes.rows[0]?.used),
      );
      if (available <= 0) {
        throw new ConflictError('This payment is already fully allocated.', 'PAYMENT_FULLY_ALLOCATED');
      }

      const balanceDue = toNumber(inv.balance_due);
      const allocated = roundMoney(input.allocatedAmount ?? Math.min(available, balanceDue));
      if (allocated > available) {
        throw new BadRequestError(
          `Allocated amount exceeds the unallocated part of this payment (${available}).`,
          'INVALID_ALLOCATION_AMOUNT',
        );
      }
      if (allocated <= 0 || allocated > balanceDue) {
        throw new BadRequestError(
          `Allocated amount must be between 0.01 and the remaining balance (${balanceDue}).`,
          'INVALID_ALLOCATION_AMOUNT',
        );
      }

      await client.query(
        `
        INSERT INTO invoice_payments (
          id, invoice_id, payment_id, allocated_amount, payment_method,
          reference, recorded_by, recorded_by_email, notes, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
        `,
        [
          crypto.randomUUID(),
          id,
          input.paymentId,
          allocated,
          input.paymentMethod ?? 'VERIFIED_PAYMENT',
          String(payment.transaction_id),
          actor.userId,
          actor.email,
          input.notes ?? null,
        ],
      );

      const recalc = await repo.recalculateInvoiceBalances(id, client);

      await repo.insertHistory(
        {
          invoiceId: id,
          eventType: recalc.nextStatus === 'PAID' ? 'FULLY_PAID' : 'PARTIALLY_PAID',
          description: `Linked verified payment ${String(payment.transaction_id)} for ${formatCurrency(allocated, String(inv.currency))}.`,
          newValue: {
            paymentId: input.paymentId,
            allocatedAmount: allocated,
            balanceDue: recalc.balanceDue,
            status: recalc.nextStatus,
          },
          performedBy: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );
    });

    void syncInvoiceReminders(id, { pool });
    const updated = await getInvoiceDetails(id);
    if (updated.invoice.status === 'PAID') {
      void notifyPaymentSuccess({
        paymentId: input.paymentId,
        transactionId: updated.payments.find((p) => p.paymentId === input.paymentId)?.reference ?? input.paymentId,
        businessName: updated.business.name,
        businessEmail: updated.business.email,
        planName: `Invoice ${updated.invoice.invoiceNumber}`,
        amount: updated.invoice.paidAmount,
        currency: updated.invoice.currency,
      });
    }
    return updated;
  }

  async function getPaymentSummary(id: string): Promise<InvoicePaymentSummaryDto> {
    const details = await getInvoiceDetails(id);
    const { invoice, payments } = details;
    const netPayable = roundMoney(Math.max(0, invoice.totalAmount - invoice.creditedAmount));
    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      currency: invoice.currency,
      totalAmount: invoice.totalAmount,
      creditedAmount: invoice.creditedAmount,
      netPayable,
      paidAmount: invoice.paidAmount,
      balanceDue: invoice.balanceDue,
      paymentCount: payments.length,
      status: invoice.effectiveStatus,
      lastPaymentAt: payments[0]?.paidAt ?? payments[0]?.createdAt ?? null,
    };
  }

  async function createCreditNote(
    input: CreateCreditNoteInput,
    actor: AuthenticatedContext,
  ): Promise<CreditNoteDto> {
    const cnId = crypto.randomUUID();

    await repo.withTransaction(async (client) => {
      const inv = await repo.findInvoiceForUpdate(input.invoiceId, client);
      if (!inv) {
        throw new NotFoundError('Original invoice not found.', 'INVOICE_NOT_FOUND');
      }
      if (String(inv.status) === 'DRAFT' || String(inv.status) === 'CANCELLED') {
        throw new BadRequestError(
          'Credit notes can only be created against issued or paid invoices.',
          'CREDIT_NOTE_NOT_ALLOWED',
        );
      }

      const totals = calculateCreditNoteTotals(input.items);
      const maxCreditable = roundMoney(Math.max(0, toNumber(inv.total_amount) - toNumber(inv.credited_amount)));
      if (totals.totalAmount > maxCreditable) {
        throw new BadRequestError(
          `Credit note amount (${totals.totalAmount}) exceeds remaining creditable invoice amount (${maxCreditable}).`,
          'CREDIT_AMOUNT_EXCEEDS_INVOICE',
        );
      }

      const cnNumber = await allocateCreditNoteNumber(client);
      const status = input.issueImmediately ? 'ISSUED' : 'DRAFT';

      await client.query(
        `
        INSERT INTO credit_notes (
          id, credit_note_number, invoice_id, business_id, reason,
          subtotal, tax_amount, total_amount, currency, status,
          issued_at, created_by, created_by_email, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
        `,
        [
          cnId,
          cnNumber,
          input.invoiceId,
          String(inv.business_id),
          input.reason,
          totals.subtotal,
          totals.taxAmount,
          totals.totalAmount,
          String(inv.currency ?? 'INR'),
          status,
          input.issueImmediately ? new Date() : null,
          actor.userId,
          actor.email,
        ],
      );

      for (const item of totals.items) {
        await client.query(
          `
          INSERT INTO credit_note_items (
            id, credit_note_id, description, quantity, unit_price, tax_rate, tax_amount, total_amount, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
          `,
          [
            crypto.randomUUID(),
            cnId,
            item.description,
            item.quantity,
            item.unitPrice,
            item.taxRate,
            item.taxAmount,
            item.totalAmount,
          ],
        );
      }

      if (input.issueImmediately) {
        await repo.recalculateInvoiceBalances(input.invoiceId, client);
      }

      await repo.insertHistory(
        {
          invoiceId: input.invoiceId,
          eventType: input.issueImmediately ? 'CREDIT_NOTE_ISSUED' : 'CREDIT_NOTE_CREATED',
          description: `${input.issueImmediately ? 'Issued' : 'Created'} credit note ${cnNumber} (${formatCurrency(totals.totalAmount, String(inv.currency))}). Reason: ${input.reason}`,
          newValue: { creditNoteNumber: cnNumber, totalAmount: totals.totalAmount, status },
          performedBy: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );
    });

    const created = await repo.findCreditNoteById(cnId);
    if (!created) {
      throw new NotFoundError('Created credit note could not be loaded.', 'CREDIT_NOTE_NOT_FOUND');
    }
    return created;
  }

  async function issueCreditNote(id: string, actor: AuthenticatedContext): Promise<CreditNoteDto> {
    await repo.withTransaction(async (client) => {
      const res = await client.query(`SELECT * FROM credit_notes WHERE id = $1 FOR UPDATE`, [id]);
      const cn = res.rows[0];
      if (!cn) {
        throw new NotFoundError('Credit note not found.', 'CREDIT_NOTE_NOT_FOUND');
      }
      if (String(cn.status) !== 'DRAFT') {
        throw new ConflictError('Only DRAFT credit notes can be issued.', 'CREDIT_NOTE_ALREADY_ISSUED');
      }

      const inv = await repo.findInvoiceForUpdate(String(cn.invoice_id), client);
      if (!inv || String(inv.status) === 'DRAFT' || String(inv.status) === 'CANCELLED') {
        throw new BadRequestError(
          'Credit notes can only be issued against issued or paid invoices.',
          'CREDIT_NOTE_NOT_ALLOWED',
        );
      }
      const maxCreditable = roundMoney(Math.max(0, toNumber(inv.total_amount) - toNumber(inv.credited_amount)));
      if (toNumber(cn.total_amount) > maxCreditable) {
        throw new BadRequestError(
          `Credit note amount (${toNumber(cn.total_amount)}) exceeds remaining creditable invoice amount (${maxCreditable}).`,
          'CREDIT_AMOUNT_EXCEEDS_INVOICE',
        );
      }

      await client.query(
        `UPDATE credit_notes SET status = 'ISSUED', issued_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [id],
      );

      await repo.recalculateInvoiceBalances(String(cn.invoice_id), client);

      await repo.insertHistory(
        {
          invoiceId: String(cn.invoice_id),
          eventType: 'CREDIT_NOTE_ISSUED',
          description: `Issued credit note ${String(cn.credit_note_number)}.`,
          newValue: { creditNoteNumber: String(cn.credit_note_number), status: 'ISSUED' },
          performedBy: actor.userId,
          performedByEmail: actor.email,
        },
        client,
      );
    });

    const updated = await repo.findCreditNoteById(id);
    if (!updated) throw new NotFoundError('Credit note not found.', 'CREDIT_NOTE_NOT_FOUND');
    void syncInvoiceReminders(updated.invoiceId, { pool });
    return updated;
  }

  async function updateSettings(
    input: UpdateInvoiceSettingsInput,
    actor: AuthenticatedContext,
  ): Promise<InvoiceSettingsDto> {
    const current = await repo.getSettings();
    const pg = repo.assertPool();

    await pg.query(
      `
      UPDATE invoice_settings SET
        platform_business_name = $1,
        company_address = $2,
        company_email = $3,
        company_phone = $4,
        company_gstin = $5,
        company_state = $6,
        company_logo_url = $7,
        invoice_prefix = $8,
        credit_note_prefix = $9,
        next_invoice_sequence = $10,
        next_credit_note_sequence = $11,
        default_currency = $12,
        default_payment_terms_days = $13,
        default_tax_rate = $14,
        bank_details = $15,
        payment_instructions = $16,
        invoice_footer = $17,
        terms_and_conditions = $18,
        authorized_signatory = $19,
        template_accent_color = $20,
        updated_by = $21,
        updated_at = NOW()
      WHERE id = 'default'
      `,
      [
        input.platformBusinessName ?? current.platformBusinessName,
        input.companyAddress ?? current.companyAddress,
        input.companyEmail ?? current.companyEmail,
        input.companyPhone ?? current.companyPhone,
        input.companyGstin !== undefined ? input.companyGstin : current.companyGstin,
        input.companyState ?? current.companyState,
        input.companyLogoUrl !== undefined ? input.companyLogoUrl : current.companyLogoUrl,
        input.invoicePrefix ?? current.invoicePrefix,
        input.creditNotePrefix ?? current.creditNotePrefix,
        input.nextInvoiceSequence ?? current.nextInvoiceSequence,
        input.nextCreditNoteSequence ?? current.nextCreditNoteSequence,
        input.defaultCurrency ?? current.defaultCurrency,
        input.defaultPaymentTermsDays ?? current.defaultPaymentTermsDays,
        input.defaultTaxRate ?? current.defaultTaxRate,
        input.bankDetails !== undefined ? input.bankDetails : current.bankDetails,
        input.paymentInstructions !== undefined
          ? input.paymentInstructions
          : current.paymentInstructions,
        input.invoiceFooter ?? current.invoiceFooter,
        input.termsAndConditions ?? current.termsAndConditions,
        input.authorizedSignatory ?? current.authorizedSignatory,
        input.templateAccentColor ?? current.templateAccentColor,
        actor.userId,
      ],
    );

    return repo.getSettings();
  }

  return {
    getDashboardStats,
    getDashboardRevenue,
    getDashboardRecent,
    listInvoices,
    getInvoiceDetails,
    createInvoice,
    updateDraftInvoice,
    deleteDraftInvoice,
    issueInvoice,
    cancelInvoice,
    generatePdf,
    sendInvoiceEmail,
    sendReminder,
    recordVerifiedPaymentLink,
    getPayments: async (id: string): Promise<InvoicePaymentDto[]> => {
      await getInvoiceDetails(id);
      return repo.listPayments(id);
    },
    getPaymentSummary,
    getHistory: async (id: string): Promise<InvoiceHistoryDto[]> => {
      await getInvoiceDetails(id);
      return repo.listHistory(id);
    },
    listGlobalHistory: async (query: ListHistoryQuery): Promise<InvoiceHistoryListResponseDto> => {
      const { history, total } = await repo.listGlobalHistory(query);
      return { history, pagination: buildPagination(query.page, query.limit, total) };
    },
    listReminders: async (query: ListRemindersQuery): Promise<InvoiceReminderListResponseDto> => {
      const { reminders, total } = await repo.listGlobalReminders(query);
      return { reminders, pagination: buildPagination(query.page, query.limit, total) };
    },
    listCreditNotes: async (query: ListCreditNotesQuery): Promise<CreditNoteListResponseDto> => {
      const { creditNotes, total } = await repo.listCreditNotes(query);
      return { creditNotes, pagination: buildPagination(query.page, query.limit, total) };
    },
    getCreditNoteById: async (id: string): Promise<CreditNoteDto> => {
      const cn = await repo.findCreditNoteById(id);
      if (!cn) throw new NotFoundError('Credit note not found.', 'CREDIT_NOTE_NOT_FOUND');
      return cn;
    },
    createCreditNote,
    issueCreditNote,
    getSettings: () => repo.getSettings(),
    updateSettings,
    listSubscriptionOptions: async (businessId?: string) => {
      const pg = repo.assertPool();
      const params: unknown[] = [];
      let where = '';
      if (businessId) {
        params.push(businessId);
        where = 'WHERE s.business_id = $1';
      }
      const res = await pg.query(
        `
        SELECT s.id, s.subscription_number, s.business_id, s.amount, s.currency, s.billing_cycle,
               s.status, COALESCE(p.display_name, p.name) AS plan_name
        FROM subscriptions s
        JOIN plans p ON p.id = s.plan_id
        ${where}
        ORDER BY s.created_at DESC
        LIMIT 100
        `,
        params,
      );
      return res.rows.map((r) => ({
        id: String(r.id),
        subscriptionNumber: String(r.subscription_number ?? r.id.slice(0, 8)),
        businessId: String(r.business_id),
        planName: String(r.plan_name),
        amount: toNumber(r.amount),
        currency: String(r.currency ?? 'INR'),
        billingCycle: String(r.billing_cycle),
        status: String(r.status),
      }));
    },
  };
}

export type InvoiceService = ReturnType<typeof createInvoiceService>;
