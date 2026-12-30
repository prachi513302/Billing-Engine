import { Request, Response } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../../utils/api-response';
import { UnauthorizedError } from '../../utils/app-error';
import type { InvoiceService } from './invoice.service';
import {
  cancelInvoiceSchema,
  createCreditNoteSchema,
  createInvoiceSchema,
  creditNoteIdParamsSchema,
  invoiceIdParamsSchema,
  listCreditNotesQuerySchema,
  listHistoryQuerySchema,
  listInvoicesQuerySchema,
  listRemindersQuerySchema,
  recordPaymentLinkSchema,
  revenueQuerySchema,
  sendInvoiceEmailSchema,
  sendReminderSchema,
  updateInvoiceSchema,
  updateInvoiceSettingsSchema,
} from './invoice.validation';

function requireAuth(req: Request) {
  if (!req.auth) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }
  return req.auth;
}

export function createInvoiceController(service: InvoiceService) {
  const listByFilter = (
    filter: 'DRAFT' | 'ISSUED' | 'PAID' | 'UNPAID' | 'PARTIALLY_PAID' | 'OVERDUE' | 'CANCELLED',
    label: string,
  ) =>
    async (req: Request, res: Response): Promise<void> => {
      const query = listInvoicesQuerySchema.parse(req.query);
      const data = await service.listInvoices(query, filter);
      sendSuccess(res, 200, `${label} invoices retrieved successfully.`, data);
    };

  return {
    dashboardStats: async (_req: Request, res: Response): Promise<void> => {
      const stats = await service.getDashboardStats();
      sendSuccess(res, 200, 'Invoice dashboard statistics retrieved successfully.', stats);
    },

    dashboardRevenue: async (req: Request, res: Response): Promise<void> => {
      const { months } = revenueQuerySchema.parse(req.query);
      const revenue = await service.getDashboardRevenue(months);
      sendSuccess(res, 200, 'Invoice revenue series retrieved successfully.', { revenue });
    },

    dashboardRecent: async (_req: Request, res: Response): Promise<void> => {
      const data = await service.getDashboardRecent();
      sendSuccess(res, 200, 'Recent invoice data retrieved successfully.', data);
    },

    list: async (req: Request, res: Response): Promise<void> => {
      const query = listInvoicesQuerySchema.parse(req.query);
      const data = await service.listInvoices(query);
      sendSuccess(res, 200, 'Invoices retrieved successfully.', data);
    },

    listDrafts: listByFilter('DRAFT', 'Draft'),
    listIssued: listByFilter('ISSUED', 'Issued'),
    listPaid: listByFilter('PAID', 'Paid'),
    listUnpaid: listByFilter('UNPAID', 'Unpaid'),
    listPartiallyPaid: listByFilter('PARTIALLY_PAID', 'Partially paid'),
    listOverdue: listByFilter('OVERDUE', 'Overdue'),
    listCancelled: listByFilter('CANCELLED', 'Cancelled'),

    details: async (req: Request, res: Response): Promise<void> => {
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const data = await service.getInvoiceDetails(id);
      sendSuccess(res, 200, 'Invoice details retrieved successfully.', data);
    },

    create: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const input = createInvoiceSchema.parse(req.body);
      const data = await service.createInvoice(input, actor);
      sendSuccess(res, 201, 'Invoice created successfully.', data);
    },

    update: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const input = updateInvoiceSchema.parse(req.body);
      const data = await service.updateDraftInvoice(id, input, actor);
      sendSuccess(res, 200, 'Draft invoice updated successfully.', data);
    },

    remove: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      await service.deleteDraftInvoice(id, actor);
      sendSuccess(res, 200, 'Draft invoice deleted successfully.', { deleted: true });
    },

    issue: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const data = await service.issueInvoice(id, actor);
      sendSuccess(res, 200, 'Invoice issued successfully.', data);
    },

    cancel: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const input = cancelInvoiceSchema.parse(req.body);
      const data = await service.cancelInvoice(id, input, actor);
      sendSuccess(res, 200, 'Invoice cancelled successfully.', data);
    },

    history: async (req: Request, res: Response): Promise<void> => {
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const history = await service.getHistory(id);
      sendSuccess(res, 200, 'Invoice history retrieved successfully.', { history });
    },

    globalHistory: async (req: Request, res: Response): Promise<void> => {
      const query = listHistoryQuerySchema.parse(req.query);
      const data = await service.listGlobalHistory(query);
      sendSuccess(res, 200, 'Invoice activity history retrieved successfully.', data);
    },

    downloadPdf: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const { buffer, filename } = await service.generatePdf(id, actor);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.status(200).send(buffer);
    },

    generatePdf: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const { pdfUrl, filename, sizeBytes } = await service.generatePdf(id, actor);
      sendSuccess(res, 200, 'Invoice PDF generated successfully.', { pdfUrl, filename, sizeBytes });
    },

    sendEmail: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const input = sendInvoiceEmailSchema.parse(req.body ?? {});
      const data = await service.sendInvoiceEmail(id, input, actor, false);
      sendSuccess(
        res,
        200,
        data.delivered
          ? `Invoice emailed to ${data.recipientEmail}.`
          : data.deliveryStatus === 'QUEUED'
            ? `Invoice email queued for delivery to ${data.recipientEmail}.`
            : `Email logged for ${data.recipientEmail} (status: ${data.deliveryStatus}).`,
        data,
      );
    },

    resendEmail: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const input = sendInvoiceEmailSchema.parse(req.body ?? {});
      const data = await service.sendInvoiceEmail(id, input, actor, true);
      sendSuccess(
        res,
        200,
        data.delivered
          ? `Invoice resent to ${data.recipientEmail}.`
          : data.deliveryStatus === 'QUEUED'
            ? `Invoice resend queued for delivery to ${data.recipientEmail}.`
            : `Resend logged for ${data.recipientEmail} (status: ${data.deliveryStatus}).`,
        data,
      );
    },

    payments: async (req: Request, res: Response): Promise<void> => {
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const payments = await service.getPayments(id);
      sendSuccess(res, 200, 'Invoice payments retrieved successfully.', { payments });
    },

    recordPayment: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const input = recordPaymentLinkSchema.parse(req.body);
      const data = await service.recordVerifiedPaymentLink(id, input, actor);
      sendSuccess(res, 200, 'Verified payment linked to invoice successfully.', data);
    },

    paymentSummary: async (req: Request, res: Response): Promise<void> => {
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const summary = await service.getPaymentSummary(id);
      sendSuccess(res, 200, 'Invoice payment summary retrieved successfully.', summary);
    },

    sendReminder: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = invoiceIdParamsSchema.parse(req.params);
      const input = sendReminderSchema.parse(req.body ?? {});
      const reminder = await service.sendReminder(id, input, actor);
      sendSuccess(res, 200, 'Payment reminder processed successfully.', { reminder });
    },

    reminders: async (req: Request, res: Response): Promise<void> => {
      const query = listRemindersQuerySchema.parse(req.query);
      const data = await service.listReminders(query);
      sendSuccess(res, 200, 'Invoice reminders retrieved successfully.', data);
    },

    listCreditNotes: async (req: Request, res: Response): Promise<void> => {
      const query = listCreditNotesQuerySchema.parse(req.query);
      const data = await service.listCreditNotes(query);
      sendSuccess(res, 200, 'Credit notes retrieved successfully.', data);
    },

    getCreditNote: async (req: Request, res: Response): Promise<void> => {
      const { id } = creditNoteIdParamsSchema.parse(req.params);
      const creditNote = await service.getCreditNoteById(id);
      sendSuccess(res, 200, 'Credit note details retrieved successfully.', { creditNote });
    },

    createCreditNote: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const input = createCreditNoteSchema.parse(req.body);
      const creditNote = await service.createCreditNote(input, actor);
      sendSuccess(res, 201, 'Credit note created successfully.', { creditNote });
    },

    issueCreditNote: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = creditNoteIdParamsSchema.parse(req.params);
      const creditNote = await service.issueCreditNote(id, actor);
      sendSuccess(res, 200, 'Credit note issued successfully.', { creditNote });
    },

    getSettings: async (_req: Request, res: Response): Promise<void> => {
      const settings = await service.getSettings();
      sendSuccess(res, 200, 'Invoice settings retrieved successfully.', { settings });
    },

    updateSettings: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const input = updateInvoiceSettingsSchema.parse(req.body);
      const settings = await service.updateSettings(input, actor);
      sendSuccess(res, 200, 'Invoice settings updated successfully.', { settings });
    },

    subscriptionOptions: async (req: Request, res: Response): Promise<void> => {
      const businessId = z.string().uuid().optional().parse(req.query.businessId || undefined);
      const subscriptions = await service.listSubscriptionOptions(businessId);
      sendSuccess(res, 200, 'Subscription options retrieved successfully.', { subscriptions });
    },
  };
}
