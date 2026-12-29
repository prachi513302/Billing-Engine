import { Router } from 'express';
import { asyncHandler } from '../../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../../auth/middlewares/auth.middleware';
import type { TokenService } from '../../auth/services/token.service';
import { createRefundController } from '../controllers/refund.controller';
import type { RefundService } from '../services/refund.service';

export function createRefundRouter(
  service: RefundService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createRefundController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  // Static routes MUST be registered before /:id
  router.get('/options/plans', asyncHandler(controller.planOptions));
  router.get('/stats', asyncHandler(controller.getStats));
  router.get('/', asyncHandler(controller.listRefunds));
  router.get('/:id', asyncHandler(controller.getRefundById));
  router.put('/:id/approve', asyncHandler(controller.approveRefund));
  router.put('/:id/reject', asyncHandler(controller.rejectRefund));
  router.post('/:id/process', asyncHandler(controller.processRefund));

  return router;
}
