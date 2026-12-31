import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../auth/middlewares/auth.middleware';
import { loginRateLimiter } from '../auth/middlewares/rate-limit.middleware';
import type { TokenService } from '../auth/services/token.service';
import { createCustomerPortalController } from './customer-portal.controller';
import type { CustomerPortalService } from './customer-portal.service';

export function createCustomerPortalRouter(
  service: CustomerPortalService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createCustomerPortalController(service);

  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('CUSTOMER'),
    authorizeRoles('CUSTOMER'),
  );

  router.get('/dashboard', asyncHandler(controller.getDashboard));
  router.get('/payments', asyncHandler(controller.listPayments));
  router.get('/subscriptions', asyncHandler(controller.listSubscriptions));
  router.get('/invoices', asyncHandler(controller.listInvoices));
  router.get('/settings', asyncHandler(controller.getSettings));
  router.patch('/settings', asyncHandler(controller.updateSettings));
  router.patch('/settings/change-password', loginRateLimiter, asyncHandler(controller.changePassword));

  return router;
}
