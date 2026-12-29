import { Router } from 'express';
import { asyncHandler } from '../../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../../auth/middlewares/auth.middleware';
import type { TokenService } from '../../auth/services/token.service';
import { createReportController } from '../controllers/report.controller';
import type { ReportService } from '../services/report.service';

export function createReportRouter(
  service: ReportService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createReportController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only (matching existing admin modules)
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  router.get('/options/businesses', asyncHandler(controller.businessOptions));

  router.get('/sales', asyncHandler(controller.sales));
  router.get('/sales/export', asyncHandler(controller.exportSales));

  router.get('/revenue', asyncHandler(controller.revenue));
  router.get('/revenue/export', asyncHandler(controller.exportRevenue));

  router.get('/invoices', asyncHandler(controller.invoices));
  router.get('/invoices/export', asyncHandler(controller.exportInvoices));

  router.get('/payments', asyncHandler(controller.payments));
  router.get('/payments/export', asyncHandler(controller.exportPayments));

  router.get('/subscriptions', asyncHandler(controller.subscriptions));
  router.get('/subscriptions/export', asyncHandler(controller.exportSubscriptions));

  return router;
}
