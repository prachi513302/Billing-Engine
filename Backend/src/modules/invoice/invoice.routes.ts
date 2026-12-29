import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../auth/middlewares/auth.middleware';
import type { TokenService } from '../auth/services/token.service';
import { createInvoiceController } from './invoice.controller';
import type { InvoiceService } from './invoice.service';

export function createInvoiceRouter(
  service: InvoiceService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createInvoiceController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  // Dashboard & static paths MUST be registered before /:id
  router.get('/dashboard/stats', asyncHandler(controller.dashboardStats));
  router.get('/dashboard/revenue', asyncHandler(controller.dashboardRevenue));
  router.get('/dashboard/recent', asyncHandler(controller.dashboardRecent));

  router.get('/drafts', asyncHandler(controller.listDrafts));
  router.get('/issued', asyncHandler(controller.listIssued));
  router.get('/paid', asyncHandler(controller.listPaid));
  router.get('/unpaid', asyncHandler(controller.listUnpaid));
  router.get('/partially-paid', asyncHandler(controller.listPartiallyPaid));
  router.get('/overdue', asyncHandler(controller.listOverdue));
  router.get('/cancelled', asyncHandler(controller.listCancelled));

  router.get('/reminders', asyncHandler(controller.reminders));
  router.get('/history', asyncHandler(controller.globalHistory));
  router.get('/settings', asyncHandler(controller.getSettings));
  router.patch('/settings', asyncHandler(controller.updateSettings));
  router.get('/options/subscriptions', asyncHandler(controller.subscriptionOptions));

  // Core CRUD
  router.get('/', asyncHandler(controller.list));
  router.post('/', asyncHandler(controller.create));
  router.get('/:id', asyncHandler(controller.details));
  router.patch('/:id', asyncHandler(controller.update));
  router.delete('/:id', asyncHandler(controller.remove));

  // Lifecycle
  router.post('/:id/issue', asyncHandler(controller.issue));
  router.post('/:id/cancel', asyncHandler(controller.cancel));
  router.get('/:id/history', asyncHandler(controller.history));

  // PDFKit Generation & Streaming
  router.get('/:id/pdf', asyncHandler(controller.downloadPdf));
  router.post('/:id/generate-pdf', asyncHandler(controller.generatePdf));

  // Email & Reminders
  router.post('/:id/send-email', asyncHandler(controller.sendEmail));
  router.post('/:id/resend-email', asyncHandler(controller.resendEmail));
  router.post('/:id/send-reminder', asyncHandler(controller.sendReminder));

  // Verified Payments
  router.get('/:id/payments', asyncHandler(controller.payments));
  router.post('/:id/payments', asyncHandler(controller.recordPayment));
  router.get('/:id/payment-summary', asyncHandler(controller.paymentSummary));

  return router;
}

export function createCreditNotesRouter(
  service: InvoiceService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createInvoiceController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  router.get('/', asyncHandler(controller.listCreditNotes));
  router.post('/', asyncHandler(controller.createCreditNote));
  router.get('/:id', asyncHandler(controller.getCreditNote));
  router.post('/:id/issue', asyncHandler(controller.issueCreditNote));

  return router;
}
