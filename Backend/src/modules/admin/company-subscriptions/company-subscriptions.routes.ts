import { Router } from 'express';
import { asyncHandler } from '../../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../../auth/middlewares/auth.middleware';
import type { TokenService } from '../../auth/services/token.service';
import { createAdminCompanySubscriptionsController } from './company-subscriptions.controller';
import type { AdminCompanySubscriptionsService } from './company-subscriptions.service';

export function createAdminCompanySubscriptionsRouter(
  service: AdminCompanySubscriptionsService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createAdminCompanySubscriptionsController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  router.get('/', asyncHandler(controller.list));
  router.get('/:businessId', asyncHandler(controller.details));

  return router;
}
