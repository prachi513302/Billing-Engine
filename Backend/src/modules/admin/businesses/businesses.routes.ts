import { Router } from 'express';
import { asyncHandler } from '../../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../../auth/middlewares/auth.middleware';
import type { TokenService } from '../../auth/services/token.service';
import { createAdminBusinessesController } from './businesses.controller';
import type { AdminBusinessesService } from './businesses.service';

export function createAdminBusinessesRouter(
  service: AdminBusinessesService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createAdminBusinessesController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  router.get('/', asyncHandler(controller.list));
  router.get('/:businessId', asyncHandler(controller.details));
  router.get('/:businessId/subscription', asyncHandler(controller.subscription));
  router.get('/:businessId/activity', asyncHandler(controller.activity));
  router.get('/:businessId/history', asyncHandler(controller.history));
  router.patch('/:businessId/status', asyncHandler(controller.updateStatus));

  return router;
}
