import { Router } from 'express';
import { asyncHandler } from '../../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../../auth/middlewares/auth.middleware';
import type { TokenService } from '../../auth/services/token.service';
import { createPaymentController } from '../controllers/payment.controller';
import type { PaymentService } from '../services/payment.service';

export function createPaymentRouter(
  service: PaymentService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createPaymentController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  // Static routes MUST be registered before /:id
  router.get('/options/plans', asyncHandler(controller.planOptions));
  router.get('/transactions/stats', asyncHandler(controller.getStats));
  router.get('/transactions/export', asyncHandler(controller.exportTransactions));
  router.get('/transactions', asyncHandler(controller.listTransactions));
  router.get('/transactions/:id', asyncHandler(controller.getTransactionById));

  return router;
}
